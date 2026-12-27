"""
FastAPI Router: Historical Data Access
GET /api/historical/symbols               – List available downloaded symbols
GET /api/historical/{symbol}              – Fetch OHLCV records for a symbol
GET /api/historical/{symbol}/metadata     – Fetch metadata for a symbol
"""

import os
import json
import re
import pandas as pd
from fastapi import APIRouter, HTTPException, Query
from typing import Optional

from scripts.download_historical_data import RAW_DATA_DIR, METADATA_DIR

router = APIRouter()
VALID_INTERVALS = {"1d", "1wk", "1mo"}
SAFE_SYMBOL_PATTERN = re.compile(r"^[A-Z0-9.\-_]{1,15}$")


def _validate_symbol(symbol: str) -> str:
    s = symbol.strip().upper()
    if not SAFE_SYMBOL_PATTERN.match(s):
        raise HTTPException(status_code=400, detail="Invalid stock symbol.")
    return s


def _validate_interval(interval: str) -> str:
    if interval not in VALID_INTERVALS:
        raise HTTPException(status_code=400, detail=f"Invalid interval. Allowed: {sorted(VALID_INTERVALS)}")
    return interval


@router.get("/symbols")
async def list_symbols():
    """
    Returns list of symbols for which a CSV file has been downloaded.
    Does not trigger any new downloads.
    """
    symbols = set()
    if os.path.isdir(RAW_DATA_DIR):
        for fname in os.listdir(RAW_DATA_DIR):
            if fname.endswith(".csv"):
                parts = fname.replace(".csv", "").split("_")
                if len(parts) >= 2:
                    symbols.add(parts[0])

    meta_list = []
    for symbol in sorted(symbols):
        for interval in ["1d", "1wk", "1mo"]:
            meta_path = os.path.join(METADATA_DIR, f"{symbol}_{interval}_metadata.json")
            if os.path.exists(meta_path):
                try:
                    with open(meta_path, "r", encoding="utf-8") as f:
                        meta = json.load(f)
                    meta_list.append({
                        "symbol": symbol,
                        "interval": interval,
                        "records": meta.get("number_of_records"),
                        "first_date": meta.get("actual_first_date"),
                        "last_date": meta.get("actual_last_date"),
                        "status": meta.get("status"),
                    })
                except Exception:
                    pass

    return {"success": True, "count": len(meta_list), "datasets": meta_list}


@router.get("/{symbol}/metadata")
async def get_metadata(symbol: str, interval: str = Query("1d")):
    """
    Returns saved metadata for a downloaded dataset.
    Does NOT trigger download – only reads existing metadata file.
    """
    symbol = _validate_symbol(symbol)
    interval = _validate_interval(interval)

    meta_path = os.path.join(METADATA_DIR, f"{symbol}_{interval}_metadata.json")
    if not os.path.exists(meta_path):
        for alt in ["1d", "1wk"]:
            alt_path = os.path.join(METADATA_DIR, f"{symbol}_{alt}_metadata.json")
            if os.path.exists(alt_path):
                meta_path = alt_path
                break
        else:
            raise HTTPException(
                status_code=404,
                detail=f"No metadata found for {symbol}/{interval}. Historical data may not have been downloaded yet."
            )

    with open(meta_path, "r", encoding="utf-8") as f:
        metadata = json.load(f)

    return {"success": True, "metadata": metadata}


@router.get("/{symbol}")
async def get_historical_data(
    symbol: str,
    interval: str = Query("1d"),
    start: Optional[str] = Query(None, description="Start date YYYY-MM-DD"),
    end: Optional[str] = Query(None, description="End date YYYY-MM-DD"),
):
    """
    Returns OHLCV records from a saved CSV file.
    Supports optional start/end date filtering.
    NEVER triggers a download – only reads existing CSV.
    """
    symbol = _validate_symbol(symbol)
    interval = _validate_interval(interval)

    csv_path = os.path.join(RAW_DATA_DIR, f"{symbol}_{interval}.csv")
    if not os.path.exists(csv_path):
        for alt in ["1d", "1wk"]:
            alt_path = os.path.join(RAW_DATA_DIR, f"{symbol}_{alt}.csv")
            if os.path.exists(alt_path):
                csv_path = alt_path
                break
        else:
            raise HTTPException(
                status_code=404,
                detail=f"No historical data found for {symbol}/{interval}. Use the Analyze Stock button to download it first."
            )

    try:
        df = pd.read_csv(csv_path)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error reading CSV: {str(e)}")

    if "Date" not in df.columns:
        raise HTTPException(status_code=500, detail="CSV file is missing the Date column. Re-download may be required.")

    # Apply date filters
    if start:
        try:
            pd.to_datetime(start)
            df = df[df["Date"] >= start]
        except Exception:
            raise HTTPException(status_code=400, detail=f"Invalid start date format: {start}. Use YYYY-MM-DD.")

    if end:
        try:
            pd.to_datetime(end)
            df = df[df["Date"] <= end]
        except Exception:
            raise HTTPException(status_code=400, detail=f"Invalid end date format: {end}. Use YYYY-MM-DD.")

    records = df.to_dict(orient="records")

    return {
        "success": True,
        "symbol": symbol,
        "interval": interval,
        "count": len(records),
        "source": "Yahoo Finance",
        "price_notes": "Prices are auto-adjusted (auto_adjust=True).",
        "data": records,
    }


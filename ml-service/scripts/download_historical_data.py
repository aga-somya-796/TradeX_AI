
"""
TradeX AI - Historical Daily Market Data Downloader & Validator

Downloads up to 10 years of DAILY OHLCV data using Yahoo Finance.
Handles MultiIndex columns, validates records, generates metadata,
and stores CSV files.
"""

import os
import sys
import json
import argparse
from datetime import datetime, timezone

import pandas as pd
import yfinance as yf


# --------------------------------------------------
# PATHS
# --------------------------------------------------

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

RAW_DATA_DIR = os.path.join(BASE_DIR, "data", "raw", "yfinance")
METADATA_DIR = os.path.join(BASE_DIR, "data", "metadata")

os.makedirs(RAW_DATA_DIR, exist_ok=True)
os.makedirs(METADATA_DIR, exist_ok=True)


# --------------------------------------------------
# DOWNLOAD AND VALIDATE
# --------------------------------------------------

def download_and_validate(
    symbol: str,
    years: int = 10,
    interval: str = "1d",
    auto_adjust: bool = True
):
    """
    Downloads historical OHLCV data (default: DAILY 1d), validates it,
    and saves CSV + metadata.

    Returns:
        tuple: (success, status, message, metadata, csv_path)
    """

    clean_symbol = symbol.strip().upper()

    # Normalize interval: default to '1d' daily data
    target_interval = (interval or "1d").strip().lower()
    if target_interval not in ["1d", "1wk"]:
        target_interval = "1d"

    if years < 1 or years > 10:
        return (
            False, "failed",
            "Years must be between 1 and 10.",
            {}, ""
        )

    period_str = f"{years}y"
    now_utc = datetime.now(timezone.utc).isoformat()

    warnings = []

    try:
        df = yf.download(
            clean_symbol,
            period=period_str,
            interval=target_interval,
            auto_adjust=auto_adjust,
            progress=False,
            threads=False
        )

    except Exception as e:
        return (
            False, "failed",
            f"Yahoo Finance download error: {str(e)}",
            {}, ""
        )

    if df is None or df.empty:
        return (
            False, "failed",
            f"No historical data returned for {clean_symbol}.",
            {}, ""
        )

    # --------------------------------------------------
    # HANDLE MULTIINDEX COLUMNS
    # --------------------------------------------------

    if isinstance(df.columns, pd.MultiIndex):
        df.columns = df.columns.get_level_values(0)

    # --------------------------------------------------
    # RESET INDEX
    # --------------------------------------------------

    df = df.reset_index()

    # Standardize column names
    col_mapping = {}

    for col in df.columns:
        c_lower = str(col).lower()

        if "date" in c_lower or "time" in c_lower:
            col_mapping[col] = "Date"
        elif "open" in c_lower:
            col_mapping[col] = "Open"
        elif "high" in c_lower:
            col_mapping[col] = "High"
        elif "low" in c_lower:
            col_mapping[col] = "Low"
        elif "close" in c_lower:
            col_mapping[col] = "Close"
        elif "vol" in c_lower:
            col_mapping[col] = "Volume"

    df = df.rename(columns=col_mapping)

    required_cols = [
        "Date", "Open", "High", "Low", "Close", "Volume"
    ]

    missing_cols = [
        col for col in required_cols if col not in df.columns
    ]

    if missing_cols:
        return (
            False, "failed",
            f"Missing essential columns: {missing_cols}",
            {}, ""
        )

    df = df[required_cols].copy()

    # --------------------------------------------------
    # DATE NORMALIZATION
    # --------------------------------------------------

    df["Date"] = pd.to_datetime(
        df["Date"], errors="coerce", utc=True
    ).dt.strftime("%Y-%m-%d")

    invalid_dates = df["Date"].isna().sum()

    if invalid_dates:
        warnings.append(f"Removed {invalid_dates} rows with invalid dates.")
        df = df.dropna(subset=["Date"])

    # Remove duplicate dates
    initial_len = len(df)

    df = df.drop_duplicates(
        subset=["Date"], keep="last"
    )

    if len(df) < initial_len:
        warnings.append(
            f"Removed {initial_len - len(df)} duplicate date rows."
        )

    # Sort oldest to newest
    df = df.sort_values("Date").reset_index(drop=True)

    # --------------------------------------------------
    # NUMERIC VALIDATION
    # --------------------------------------------------

    for col in ["Open", "High", "Low", "Close", "Volume"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")

    # Drop missing price rows
    null_price_rows = df[
        df[["Open", "High", "Low", "Close"]].isna().any(axis=1)
    ]

    if not null_price_rows.empty:
        warnings.append(
            f"Dropped {len(null_price_rows)} rows with missing prices."
        )

        df = df.dropna(
            subset=["Open", "High", "Low", "Close"]
        )

    # Positive prices only
    invalid_price_rows = df[
        (df["Open"] <= 0) |
        (df["High"] <= 0) |
        (df["Low"] <= 0) |
        (df["Close"] <= 0)
    ]

    if not invalid_price_rows.empty:
        warnings.append(
            f"Dropped {len(invalid_price_rows)} rows with non-positive prices."
        )

        df = df[
            (df["Open"] > 0) &
            (df["High"] > 0) &
            (df["Low"] > 0) &
            (df["Close"] > 0)
        ]

    # Validate OHLC relationship
    invalid_ohlc = df[
        (df["High"] < df[["Open", "Close", "Low"]].max(axis=1)) |
        (df["Low"] > df[["Open", "Close", "High"]].min(axis=1))
    ]

    if not invalid_ohlc.empty:
        warnings.append(
            f"Dropped {len(invalid_ohlc)} rows with inconsistent OHLC values."
        )

        df = df.drop(index=invalid_ohlc.index)

    # Volume validation
    negative_volume = df["Volume"] < 0

    if negative_volume.any():
        warnings.append(
            f"Dropped {int(negative_volume.sum())} rows with negative volume."
        )
        df = df[~negative_volume]

    missing_volume = df["Volume"].isna().sum()

    if missing_volume:
        warnings.append(
            f"Dropped {missing_volume} rows with missing volume."
        )
        df = df.dropna(subset=["Volume"])

    df["Volume"] = df["Volume"].astype("int64")

    df = df.reset_index(drop=True)

    if df.empty:
        return (
            False, "failed",
            "Dataset became empty after validation.",
            {}, ""
        )

    # --------------------------------------------------
    # DATA COVERAGE
    # --------------------------------------------------

    actual_first_date = str(df["Date"].iloc[0])
    actual_last_date = str(df["Date"].iloc[-1])

    start_dt = datetime.strptime(
        actual_first_date, "%Y-%m-%d"
    )

    end_dt = datetime.strptime(
        actual_last_date, "%Y-%m-%d"
    )

    covered_days = (end_dt - start_dt).days
    covered_years = round(covered_days / 365.25, 2)

    if covered_years < years * 0.7:
        status = "partial"
        validation_status = "PARTIAL_COVERAGE"

        warnings.append(
            f"Requested {years} years but received {covered_years} years."
        )
    else:
        status = "ready"
        validation_status = "VALID"

    # --------------------------------------------------
    # SAVE FILES
    # --------------------------------------------------

    csv_filename = f"{clean_symbol}_{target_interval}.csv"

    meta_filename = f"{clean_symbol}_{target_interval}_metadata.json"

    csv_path = os.path.join(
        RAW_DATA_DIR, csv_filename
    )

    meta_raw_path = os.path.join(
        RAW_DATA_DIR, meta_filename
    )

    meta_path = os.path.join(
        METADATA_DIR, meta_filename
    )

    df.to_csv(csv_path, index=False)

    # --------------------------------------------------
    # METADATA
    # --------------------------------------------------

    metadata = {
        "symbol": clean_symbol,
        "source": "Yahoo Finance",
        "requested_years": years,
        "requested_period": period_str,
        "interval": target_interval,
        "data_frequency": "DAILY" if target_interval == "1d" else "WEEKLY",
        "auto_adjust": auto_adjust,
        "price_adjustment_notes": (
            "OHLC prices are adjusted prices when auto_adjust=True."
        ),
        "actual_first_date": actual_first_date,
        "actual_last_date": actual_last_date,
        "actual_coverage_years": covered_years,
        "number_of_records": len(df),
        "columns": list(df.columns),
        "validation_status": validation_status,
        "status": status,
        "warnings": warnings,
        "download_timestamp": now_utc,
        "csv_file": csv_filename
    }

    with open(meta_raw_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    return (
        True,
        status,
        f"Daily historical data downloaded ({len(df)} records).",
        metadata,
        csv_path
    )


# --------------------------------------------------
# COMMAND LINE
# --------------------------------------------------

def main():

    parser = argparse.ArgumentParser(
        description="TradeX AI Daily Historical Data Downloader"
    )

    parser.add_argument(
        "--symbol",
        type=str,
        required=True,
        help="Stock symbol, e.g. AAPL"
    )

    parser.add_argument(
        "--years",
        type=int,
        default=10,
        help="Historical years (default: 10)"
    )

    args = parser.parse_args()

    print(
        f"[*] Downloading DAILY data for {args.symbol}, "
        f"past {args.years} years..."
    )

    success, status, msg, meta, path = download_and_validate(
        args.symbol,
        args.years,
        interval="1d"
    )

    if success:

        print(f"[+] Status: {status}")
        print(f"[+] Output CSV: {path}")
        print(f"[+] Records: {meta['number_of_records']}")
        print(
            f"[+] Date Range: "
            f"{meta['actual_first_date']} to {meta['actual_last_date']}"
        )

        print("[+] Frequency: DAILY")

        if meta["warnings"]:
            print(f"[!] Warnings: {meta['warnings']}")

    else:
        print(f"[-] Failed: {msg}")
        sys.exit(1)


if __name__ == "__main__":
    main()

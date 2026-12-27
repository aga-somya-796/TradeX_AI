"""
TradeX AI - Data Leakage Validation
Part 6: Preprocessing - Verification
"""

import pandas as pd
import logging

logger = logging.getLogger(__name__)


def verify_no_lookahead(
    train_df: pd.DataFrame,
    val_df: pd.DataFrame,
    test_df: pd.DataFrame,
) -> dict:
    """
    Verify strict chronological ordering and no date overlap between splits.
    Returns a report dict.
    """
    report = {"leakage_detected": False, "issues": []}

    if "Date" not in train_df.columns:
        report["issues"].append("No 'Date' column to verify chronological ordering.")
        return report

    train_max = train_df["Date"].max()
    val_min = val_df["Date"].min() if len(val_df) > 0 else None
    val_max = val_df["Date"].max() if len(val_df) > 0 else None
    test_min = test_df["Date"].min() if len(test_df) > 0 else None

    if val_min is not None and train_max >= val_min:
        report["leakage_detected"] = True
        report["issues"].append(
            f"LEAKAGE: train_max={train_max} >= val_min={val_min}"
        )
    if val_max is not None and test_min is not None and val_max >= test_min:
        report["leakage_detected"] = True
        report["issues"].append(
            f"LEAKAGE: val_max={val_max} >= test_min={test_min}"
        )

    if not report["leakage_detected"]:
        report["message"] = "No lookahead leakage detected. Splits are strictly chronological."
        logger.info("[validation] No data leakage detected.")
    else:
        logger.error(f"[validation] DATA LEAKAGE DETECTED: {report['issues']}")

    return report

"""
TradeX AI Part 8 - Automated Verification Script (ASCII-safe for Windows cp1252)
Verifies all 10 requirements from Task 6 Critical Bug Fixes.

Usage:
    python -X utf8 tests/run_part8_verification.py
or:
    set PYTHONIOENCODING=utf-8
    python tests/run_part8_verification.py
"""

import os
import sys
import json
import traceback
from pathlib import Path
from datetime import date, timedelta

# Force UTF-8 on Windows stdout
if sys.platform == "win32":
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))

PASS_LABEL = "[PASS]"
FAIL_LABEL = "[FAIL]"

results = []

def run_test(name, fn):
    try:
        fn()
        results.append((name, True, None))
        print(f"  {PASS_LABEL} {name}")
    except Exception as e:
        results.append((name, False, str(e)))
        print(f"  {FAIL_LABEL} {name}")
        print(f"         {e}")
        traceback.print_exc()

# ── Load predictions once ─────────────────────────────────────────────────────
print("\n[Loading predictions for AAPL and AMZN...]")

from xgboost_module.predict import generate_prediction_for_symbol, _next_trading_day
from lstm_module.predict import generate_lstm_prediction
from ensemble.hybrid_ensemble import (
    generate_hybrid_prediction,
    load_ensemble_metadata,
    compute_optimal_weights_on_validation,
)
from lstm_module.model_manager import check_lstm_models_exist
import numpy as np

aapl_xgb  = generate_prediction_for_symbol("AAPL")
amzn_xgb  = generate_prediction_for_symbol("AMZN")
aapl_lstm = generate_lstm_prediction("AAPL", "1d")
amzn_lstm = generate_lstm_prediction("AMZN", "1d")
aapl_hyb  = generate_hybrid_prediction("AAPL", "1d")
amzn_hyb  = generate_hybrid_prediction("AMZN", "1d")
aapl_meta = load_ensemble_metadata("AAPL", "1d")
amzn_meta = load_ensemble_metadata("AMZN", "1d")

print("[All predictions loaded OK]\n")
print("=" * 68)

# ── TEST 1: Return-based close formula ───────────────────────────────────────
print("\n[TEST 1] Return-based close formula unit tests")

def t1a():
    ref, ret = 344.63, -0.0689
    result = round(ref * (1 + ret / 100), 2)
    assert abs(result - 344.39) < 0.1, f"Got {result}"

def t1b():
    ref, ret = 240.35, 0.2121
    result = round(ref * (1 + ret / 100), 2)
    assert abs(result - 240.86) < 0.1, f"Got {result}"

def t1c():
    ref, ret = 100.0, 0.0
    assert ref * (1 + ret / 100) == 100.0

run_test("Formula: ref=344.63, ret=-0.0689% => ~344.39", t1a)
run_test("Formula: ref=240.35, ret=+0.2121% => ~240.86", t1b)
run_test("Formula: zero return preserves price", t1c)

# ── TEST 2: AAPL XGBoost ──────────────────────────────────────────────────────
print("\n[TEST 2] AAPL XGBoost return-based close consistency")

def t2a():
    assert aapl_xgb["status"] == "success"
    ref = aapl_xgb["reference_close"]
    ret = aapl_xgb["predicted_return_pct"]
    expected = round(ref * (1 + ret / 100), 2)
    actual   = aapl_xgb["return_based_close_prediction"]
    assert abs(actual - expected) < 0.02, f"expected={expected}, actual={actual}"

def t2b():
    required = [
        "reference_close", "latest_actual_close", "direct_close_prediction",
        "return_based_close_prediction", "predicted_return_pct",
        "target_candle_date", "last_historical_candle_date", "data_as_of_date",
        "predicted_direction", "forecast_horizon",
    ]
    missing = [f for f in required if f not in aapl_xgb]
    assert not missing, f"Missing: {missing}"

def t2c():
    # reference_close and latest_actual_close must match
    assert abs(aapl_xgb["reference_close"] - aapl_xgb["latest_actual_close"]) < 0.01

run_test("AAPL XGBoost: return_based_close matches formula", t2a)
run_test("AAPL XGBoost: all required response fields present", t2b)
run_test("AAPL XGBoost: reference_close == latest_actual_close", t2c)

# ── TEST 3: AAPL LSTM ────────────────────────────────────────────────────────
print("\n[TEST 3] AAPL LSTM return-based close consistency")

def t3a():
    ref = aapl_lstm["reference_close"]
    ret = aapl_lstm["predicted_return_pct"]
    expected = round(ref * (1 + ret / 100), 2)
    actual   = aapl_lstm["return_based_close_prediction"]
    assert abs(actual - expected) < 0.02, f"expected={expected}, actual={actual}"

def t3b():
    ref = aapl_lstm["reference_close"]
    # Must be actual current market price, not the ~$193 training ceiling
    assert ref > 250, f"reference_close={ref} looks like training ceiling price, not 2026 market price"

def t3c():
    required = [
        "reference_close", "latest_actual_close", "direct_close_prediction",
        "return_based_close_prediction", "predicted_return_pct", "target_candle_date",
    ]
    missing = [f for f in required if f not in aapl_lstm]
    assert not missing, f"Missing: {missing}"

run_test("AAPL LSTM: return_based_close matches formula", t3a)
run_test("AAPL LSTM: reference_close is 2026 market price (not training ceiling)", t3b)
run_test("AAPL LSTM: all required response fields present", t3c)

# ── TEST 4: Hybrid return calculation with saved weights ──────────────────────
print("\n[TEST 4] Hybrid return calculation with saved weights")

def t4a():
    w_xgb = aapl_hyb["weights"]["xgboost"]
    w_lstm = aapl_hyb["weights"]["lstm"]
    r_xgb  = aapl_hyb["individual_predictions"]["xgboost"]["predicted_return_pct"]
    r_lstm = aapl_hyb["individual_predictions"]["lstm"]["predicted_return_pct"]
    expected = round(w_xgb * r_xgb + w_lstm * r_lstm, 4)
    actual   = aapl_hyb["predicted_return_pct"]
    assert abs(actual - expected) < 0.001, f"expected={expected}, actual={actual}"

def t4b():
    ref  = aapl_hyb["reference_close"]
    ret  = aapl_hyb["predicted_return_pct"]
    expected = round(ref * (1 + ret / 100), 2)
    actual   = aapl_hyb["return_based_close_prediction"]
    assert abs(actual - expected) < 0.02, f"expected={expected}, actual={actual}"

def t4c():
    w_xgb = aapl_hyb["weights"]["xgboost"]
    w_lstm = aapl_hyb["weights"]["lstm"]
    assert abs(w_xgb + w_lstm - 1.0) < 1e-4, f"Sum={w_xgb + w_lstm}"

def t4d():
    # hybrid reference_close must NOT be the xgb direct close (~$183)
    ref = aapl_hyb["reference_close"]
    assert ref > 250, f"Hybrid reference_close={ref} appears to be the direct regression output, not market price"

run_test("AAPL Hybrid: return = w_xgb*r_xgb + w_lstm*r_lstm (formula correct)", t4a)
run_test("AAPL Hybrid: return_based_close uses actual ref close", t4b)
run_test("AAPL Hybrid: weights sum to 1.0", t4c)
run_test("AAPL Hybrid: reference_close is actual market price (not ~$183)", t4d)

# ── TEST 5: Hybrid loads saved validation weights ─────────────────────────────
print("\n[TEST 5] Hybrid loads saved validation-derived weights")

def t5a():
    assert aapl_meta is not None, "AAPL ensemble_metadata.json not found"
    assert "weights" in aapl_meta, "No weights key in AAPL metadata"

def t5b():
    assert amzn_meta is not None, "AMZN ensemble_metadata.json not found"
    assert "weights" in amzn_meta, "No weights key in AMZN metadata"

def t5c():
    for sym, meta in [("AAPL", aapl_meta), ("AMZN", amzn_meta)]:
        w = meta["weights"]
        assert 0.05 <= w["xgboost"] <= 0.95, f"{sym} xgb={w['xgboost']} out of [0.05, 0.95]"
        assert 0.05 <= w["lstm"]    <= 0.95, f"{sym} lstm={w['lstm']} out of [0.05, 0.95]"

def t5d():
    saved_xgb = aapl_meta["weights"]["xgboost"]
    pred_xgb  = aapl_hyb["weights"]["xgboost"]
    assert abs(pred_xgb - saved_xgb) < 1e-4, f"pred weight {pred_xgb} != saved {saved_xgb}"

run_test("AAPL ensemble_metadata.json exists and has weights", t5a)
run_test("AMZN ensemble_metadata.json exists and has weights", t5b)
run_test("Both symbols: weights in [0.05, 0.95]", t5c)
run_test("AAPL hybrid prediction uses saved weights (not random or 50/50)", t5d)

# ── TEST 6: No silent 50/50 fallback ─────────────────────────────────────────
print("\n[TEST 6] No silent 50/50 weight fallback")

def t6a():
    xgb_r  = np.zeros(50, dtype=np.float64)
    lstm_r = np.random.default_rng(42).normal(0.01, 0.05, 50)
    true_r = np.zeros(50, dtype=np.float64)
    w_xgb, w_lstm, _ = compute_optimal_weights_on_validation(xgb_r, lstm_r, true_r)
    assert w_xgb > 0.5, f"Expected w_xgb > 0.5 for perfect XGB, got {w_xgb}"
    assert abs(w_xgb + w_lstm - 1.0) < 1e-4

def t6b():
    for sym, meta in [("AAPL", aapl_meta), ("AMZN", amzn_meta)]:
        w_xgb = meta["weights"]["xgboost"]
        if abs(w_xgb - 0.5) < 1e-3:
            has_doc = "optimization_metric" in meta or "optimization_note" in meta
            assert has_doc, f"{sym} has unexplained 50/50 weights (possible silent fallback)"

run_test("compute_optimal_weights: perfect XGB earns w_xgb > 0.5", t6a)
run_test("No undocumented 50/50 fallback for AAPL or AMZN", t6b)

# ── TEST 7: Frequency isolation ───────────────────────────────────────────────
print("\n[TEST 7] Daily/weekly model isolation")

def t7a():
    assert check_lstm_models_exist("AAPL", "1d"), "AAPL 1d LSTM model not found"

def t7b():
    assert not check_lstm_models_exist("AAPL", "1wk"), "AAPL 1wk LSTM must NOT exist"

def t7c():
    assert not check_lstm_models_exist("AMZN", "1wk"), "AMZN 1wk LSTM must NOT exist"

def t7d():
    try:
        generate_lstm_prediction("AAPL", "1wk")
        raise AssertionError("Should have raised FileNotFoundError for 1wk")
    except FileNotFoundError:
        pass  # Expected - correctly blocked

run_test("AAPL 1d LSTM model exists on disk", t7a)
run_test("AAPL 1wk LSTM NOT trained (correctly absent)", t7b)
run_test("AMZN 1wk LSTM NOT trained (correctly absent)", t7c)
run_test("Requesting 1wk prediction raises FileNotFoundError (correct)", t7d)

# ── TEST 8: Forecast target dates skip weekends ───────────────────────────────
print("\n[TEST 8] Forecast target date weekend skipping")

def t8a():
    r = _next_trading_day("2026-10-30")  # Friday
    assert r == "2026-11-02", f"Friday->Monday: expected 2026-11-02, got {r}"

def t8b():
    r = _next_trading_day("2026-10-29")  # Thursday
    assert r == "2026-10-30", f"Thursday->Friday: got {r}"

def t8c():
    r = _next_trading_day("2026-10-31")  # Saturday
    assert r == "2026-11-02", f"Saturday->Monday: got {r}"

def t8d():
    r = _next_trading_day("2026-11-01")  # Sunday
    assert r == "2026-11-02", f"Sunday->Monday: got {r}"

run_test("Friday 2026-10-30 -> Monday 2026-11-02", t8a)
run_test("Thursday 2026-10-29 -> Friday 2026-10-30", t8b)
run_test("Saturday 2026-10-31 -> Monday 2026-11-02", t8c)
run_test("Sunday 2026-11-01 -> Monday 2026-11-02", t8d)

# ── TEST 9: All models share same reference candle and target date ─────────────
print("\n[TEST 9] Model prediction alignment (same reference and target)")

def t9a():
    xc = aapl_xgb["last_historical_candle_date"]
    lc = aapl_lstm["last_historical_candle_date"]
    assert xc == lc, f"XGB={xc}, LSTM={lc}"

def t9b():
    xt = aapl_xgb["target_candle_date"]
    lt = aapl_lstm["target_candle_date"]
    ht = aapl_hyb["target_candle_date"]
    assert xt == lt == ht, f"XGB={xt}, LSTM={lt}, Hybrid={ht}"

def t9c():
    xr = aapl_xgb["reference_close"]
    lr = aapl_lstm["reference_close"]
    hr = aapl_hyb["reference_close"]
    assert abs(xr - lr) < 0.01, f"XGB ref={xr}, LSTM ref={lr}"
    assert abs(hr - xr) < 0.01, f"Hybrid ref={hr}, XGB ref={xr}"

def t9d():
    # Same checks for AMZN
    xc = amzn_xgb["last_historical_candle_date"]
    lc = amzn_lstm["last_historical_candle_date"]
    xt = amzn_xgb["target_candle_date"]
    lt = amzn_lstm["target_candle_date"]
    assert xc == lc, f"AMZN candle mismatch: XGB={xc}, LSTM={lc}"
    assert xt == lt, f"AMZN target mismatch: XGB={xt}, LSTM={lt}"

run_test("AAPL: XGBoost and LSTM share last_historical_candle_date", t9a)
run_test("AAPL: XGBoost, LSTM, Hybrid share target_candle_date", t9b)
run_test("AAPL: All models use same reference_close", t9c)
run_test("AMZN: XGBoost and LSTM share candle and target dates", t9d)

# ── TEST 10: PredictionHistory schema and deduplication ──────────────────────
print("\n[TEST 10] PredictionHistory schema and deduplication logic")

def t10a():
    schema_path = ROOT.parent / "backend" / "models" / "PredictionHistory.js"
    assert schema_path.exists(), f"Not found: {schema_path}"
    content = schema_path.read_text(encoding="utf-8")
    for field in ["modelName", "referenceClose", "directClose", "returnBasedClose", "ensembleWeights"]:
        assert field in content, f"Missing field: {field}"

def t10b():
    ctrl = ROOT.parent / "backend" / "controllers" / "predictionController.js"
    content = ctrl.read_text(encoding="utf-8")
    assert "findOne" in content, "Missing findOne deduplication"
    assert "targetCandleDate" in content

def t10c():
    svc = ROOT.parent / "frontend" / "src" / "services" / "predictionService.js"
    content = svc.read_text(encoding="utf-8")
    assert "recordPrediction" in content
    assert "extra" in content

run_test("PredictionHistory.js has 5 new Part-8 fields", t10a)
run_test("predictionController.js has deduplication (findOne + targetCandleDate)", t10b)
run_test("predictionService.js accepts extra options param", t10c)

# ── Summary ───────────────────────────────────────────────────────────────────
print("\n" + "=" * 68)
print("TEST RESULTS SUMMARY")
print("=" * 68)

passed = [r for r in results if r[1]]
failed = [r for r in results if not r[1]]

print(f"\n  Total : {len(results)}")
print(f"  Passed: {len(passed)}")
print(f"  Failed: {len(failed)}")

if failed:
    print("\nFailed tests:")
    for name, _, err in failed:
        print(f"  [FAIL] {name}")
        print(f"         {err}")

# ── Live prediction values ────────────────────────────────────────────────────
print("\n" + "=" * 68)
print("LIVE PREDICTION VALUES")
print("=" * 68)

print(f"\nAAPL | Ref date: {aapl_xgb['last_historical_candle_date']} | Target: {aapl_xgb['target_candle_date']} | Generated: {aapl_xgb['analysis_generated_at'][:19]}Z")
print(f"  Reference Close    : ${aapl_xgb['reference_close']:.2f}")
print(f"  XGBoost  | Return : {aapl_xgb['predicted_return_pct']:+.4f}% | Ret-Based Close: ${aapl_xgb['return_based_close_prediction']:.2f} | Direct Head: ${aapl_xgb['direct_close_prediction']:.2f} | Dir: {aapl_xgb['predicted_direction']}")
print(f"  LSTM     | Return : {aapl_lstm['predicted_return_pct']:+.4f}% | Ret-Based Close: ${aapl_lstm['return_based_close_prediction']:.2f} | Direct Head: ${aapl_lstm['direct_close_prediction']:.2f} | Dir: {aapl_lstm['predicted_direction']}")
print(f"  Hybrid   | Return : {aapl_hyb['predicted_return_pct']:+.4f}% | Ret-Based Close: ${aapl_hyb['return_based_close_prediction']:.2f} | Direct Head: ${aapl_hyb['direct_close_prediction']:.2f} | Dir: {aapl_hyb['predicted_direction']}")
print(f"  Weights  : XGB={aapl_hyb['weights']['xgboost']:.4f}, LSTM={aapl_hyb['weights']['lstm']:.4f}")
print(f"  Agreement: {aapl_hyb['agreement_status']}")

print(f"\nAMZN | Ref date: {amzn_xgb['last_historical_candle_date']} | Target: {amzn_xgb['target_candle_date']} | Generated: {amzn_xgb['analysis_generated_at'][:19]}Z")
print(f"  Reference Close    : ${amzn_xgb['reference_close']:.2f}")
print(f"  XGBoost  | Return : {amzn_xgb['predicted_return_pct']:+.4f}% | Ret-Based Close: ${amzn_xgb['return_based_close_prediction']:.2f} | Direct Head: ${amzn_xgb['direct_close_prediction']:.2f} | Dir: {amzn_xgb['predicted_direction']}")
print(f"  LSTM     | Return : {amzn_lstm['predicted_return_pct']:+.4f}% | Ret-Based Close: ${amzn_lstm['return_based_close_prediction']:.2f} | Direct Head: ${amzn_lstm['direct_close_prediction']:.2f} | Dir: {amzn_lstm['predicted_direction']}")
print(f"  Hybrid   | Return : {amzn_hyb['predicted_return_pct']:+.4f}% | Ret-Based Close: ${amzn_hyb['return_based_close_prediction']:.2f} | Direct Head: ${amzn_hyb['direct_close_prediction']:.2f} | Dir: {amzn_hyb['predicted_direction']}")
print(f"  Weights  : XGB={amzn_hyb['weights']['xgboost']:.4f}, LSTM={amzn_hyb['weights']['lstm']:.4f}")
print(f"  Agreement: {amzn_hyb['agreement_status']}")

print(f"\nSaved ensemble weights (from ensemble_metadata.json):")
print(f"  AAPL/1d: XGB={aapl_meta['weights']['xgboost']}, LSTM={aapl_meta['weights']['lstm']} | Calculated: {aapl_meta.get('calculated_at','?')[:19]}Z")
print(f"  AMZN/1d: XGB={amzn_meta['weights']['xgboost']}, LSTM={amzn_meta['weights']['lstm']} | Calculated: {amzn_meta.get('calculated_at','?')[:19]}Z")

print("\n" + "=" * 68)
sys.exit(0 if not failed else 1)

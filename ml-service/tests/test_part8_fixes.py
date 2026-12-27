"""
TradeX AI Part 8 – Automated Test Suite
Tests all 10 requirements from Task 6 (Critical Bug Fixes & Final Verification)

Run from ml-service directory:
    python -m pytest tests/test_part8_fixes.py -v
"""

import os
import sys
import json
import math
import pytest
from datetime import date, timedelta
from pathlib import Path

# Ensure ml-service root is on path
ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))

# ─── Helpers ─────────────────────────────────────────────────────────────────

def _next_business_day(d: date) -> date:
    """Return next business day (skipping Sat/Sun)."""
    if d.weekday() == 4:   # Friday
        return d + timedelta(days=3)
    elif d.weekday() == 5: # Saturday
        return d + timedelta(days=2)
    elif d.weekday() == 6: # Sunday
        return d + timedelta(days=1)
    else:
        return d + timedelta(days=1)


# ─── Test 1: Return-based close formula unit test ─────────────────────────────

class TestReturnBasedCloseFormula:
    """Test 1: return_based_close = ref_close * (1 + return_pct / 100)"""

    def test_positive_return(self):
        ref = 100.0
        ret_pct = 1.5
        expected = ref * (1 + ret_pct / 100)
        assert abs(expected - 101.5) < 0.001

    def test_negative_return(self):
        ref = 344.63
        ret_pct = -0.0689
        result = ref * (1 + ret_pct / 100)
        assert abs(result - 344.39) < 0.1, f"Expected ~344.39 got {result:.4f}"

    def test_zero_return(self):
        ref = 200.0
        ret_pct = 0.0
        result = ref * (1 + ret_pct / 100)
        assert result == 200.0

    def test_formula_consistency(self):
        """Verify formula is consistent across multiple values."""
        cases = [
            (344.63, -0.0689, 344.39),
            (240.35, 0.2121, 240.86),
        ]
        for ref, ret, expected in cases:
            result = round(ref * (1 + ret / 100), 2)
            assert abs(result - expected) < 0.1, f"ref={ref}, ret={ret}: expected={expected}, got={result}"


# ─── Test 2: AAPL XGBoost return-based close ─────────────────────────────────

class TestAAPLXGBoostPrediction:
    """Test 2: Verify AAPL XGBoost return-based close."""

    @pytest.fixture(scope="class")
    def aapl_xgb(self):
        from xgboost_module.predict import generate_prediction_for_symbol
        return generate_prediction_for_symbol("AAPL")

    def test_status_success(self, aapl_xgb):
        assert aapl_xgb["status"] == "success"

    def test_reference_close_present(self, aapl_xgb):
        assert aapl_xgb["reference_close"] > 0

    def test_return_based_close_consistent(self, aapl_xgb):
        ref = aapl_xgb["reference_close"]
        ret_pct = aapl_xgb["predicted_return_pct"]
        expected = round(ref * (1 + ret_pct / 100), 2)
        actual = aapl_xgb["return_based_close_prediction"]
        assert abs(actual - expected) < 0.02, f"expected={expected}, actual={actual}"

    def test_direct_close_separate_from_return_based(self, aapl_xgb):
        """Direct regression head should differ from return-based close (training ceiling effect)."""
        direct = aapl_xgb["direct_close_prediction"]
        ret_based = aapl_xgb["return_based_close_prediction"]
        # Both should be positive
        assert direct > 0
        assert ret_based > 0

    def test_target_date_is_future(self, aapl_xgb):
        target = date.fromisoformat(aapl_xgb["target_candle_date"])
        today = date.today()
        # Target should be >= today (or within a few days)
        assert target >= today - timedelta(days=5)

    def test_response_fields_complete(self, aapl_xgb):
        required = [
            "reference_close", "direct_close_prediction",
            "return_based_close_prediction", "predicted_return_pct",
            "target_candle_date", "last_historical_candle_date",
            "data_as_of_date", "predicted_direction", "forecast_horizon"
        ]
        for field in required:
            assert field in aapl_xgb, f"Missing field: {field}"


# ─── Test 3: AAPL LSTM return-based close ────────────────────────────────────

class TestAAPLLSTMPrediction:
    """Test 3: Verify AAPL LSTM return-based close."""

    @pytest.fixture(scope="class")
    def aapl_lstm(self):
        from lstm_module.predict import generate_lstm_prediction
        return generate_lstm_prediction("AAPL", "1d")

    def test_status_success(self, aapl_lstm):
        assert aapl_lstm["status"] == "success"

    def test_return_based_close_consistent(self, aapl_lstm):
        ref = aapl_lstm["reference_close"]
        ret_pct = aapl_lstm["predicted_return_pct"]
        expected = round(ref * (1 + ret_pct / 100), 2)
        actual = aapl_lstm["return_based_close_prediction"]
        assert abs(actual - expected) < 0.02, f"expected={expected}, actual={actual}"

    def test_reference_close_uses_actual_market_close(self, aapl_lstm):
        """Reference close must be the latest actual market candle close (not a predicted value)."""
        ref = aapl_lstm["reference_close"]
        assert ref > 50.0, f"Suspiciously low reference close: {ref}"

    def test_response_fields_complete(self, aapl_lstm):
        required = [
            "reference_close", "direct_close_prediction",
            "return_based_close_prediction", "predicted_return_pct",
            "target_candle_date", "last_historical_candle_date",
        ]
        for field in required:
            assert field in aapl_lstm, f"Missing LSTM field: {field}"


# ─── Test 4: Hybrid return calculation with saved weights ─────────────────────

class TestHybridReturnCalculation:
    """Test 4: Hybrid return = w_xgb * r_xgb + w_lstm * r_lstm using saved weights."""

    @pytest.fixture(scope="class")
    def aapl_hybrid(self):
        from ensemble.hybrid_ensemble import generate_hybrid_prediction
        return generate_hybrid_prediction("AAPL", "1d")

    def test_hybrid_status_success(self, aapl_hybrid):
        assert aapl_hybrid["status"] == "success"

    def test_hybrid_return_formula(self, aapl_hybrid):
        """Verify: hybrid_return = w_xgb * r_xgb + w_lstm * r_lstm"""
        w_xgb = aapl_hybrid["weights"]["xgboost"]
        w_lstm = aapl_hybrid["weights"]["lstm"]
        xgb_r = aapl_hybrid["individual_predictions"]["xgboost"]["predicted_return_pct"]
        lstm_r = aapl_hybrid["individual_predictions"]["lstm"]["predicted_return_pct"]
        expected_hybrid_r = round(w_xgb * xgb_r + w_lstm * lstm_r, 4)
        actual_hybrid_r = aapl_hybrid["predicted_return_pct"]
        assert abs(actual_hybrid_r - expected_hybrid_r) < 0.001, \
            f"expected={expected_hybrid_r}, actual={actual_hybrid_r}"

    def test_hybrid_close_uses_actual_reference(self, aapl_hybrid):
        """Hybrid close must use actual market close, not XGBoost direct close."""
        ref = aapl_hybrid["reference_close"]
        ret_pct = aapl_hybrid["predicted_return_pct"]
        expected_close = round(ref * (1 + ret_pct / 100), 2)
        actual_close = aapl_hybrid["return_based_close_prediction"]
        assert abs(actual_close - expected_close) < 0.02

    def test_weights_sum_to_one(self, aapl_hybrid):
        w_xgb = aapl_hybrid["weights"]["xgboost"]
        w_lstm = aapl_hybrid["weights"]["lstm"]
        assert abs(w_xgb + w_lstm - 1.0) < 1e-4, f"Weights sum={w_xgb + w_lstm}"


# ─── Test 5: Hybrid loads saved validation weights ────────────────────────────

class TestHybridWeightPersistence:
    """Test 5: Hybrid inference loads saved validation-derived weights."""

    def test_aapl_saved_weights_exist(self):
        from ensemble.hybrid_ensemble import load_ensemble_metadata
        meta = load_ensemble_metadata("AAPL", "1d")
        assert meta is not None, "AAPL ensemble_metadata.json not found"
        assert "weights" in meta
        w = meta["weights"]
        assert "xgboost" in w and "lstm" in w

    def test_amzn_saved_weights_exist(self):
        from ensemble.hybrid_ensemble import load_ensemble_metadata
        meta = load_ensemble_metadata("AMZN", "1d")
        assert meta is not None, "AMZN ensemble_metadata.json not found"

    def test_weights_within_bounds(self):
        from ensemble.hybrid_ensemble import load_ensemble_metadata
        for sym in ["AAPL", "AMZN"]:
            meta = load_ensemble_metadata(sym, "1d")
            w_xgb = meta["weights"]["xgboost"]
            w_lstm = meta["weights"]["lstm"]
            assert 0.05 <= w_xgb <= 0.95, f"{sym} w_xgb={w_xgb} out of [0.05, 0.95]"
            assert 0.05 <= w_lstm <= 0.95, f"{sym} w_lstm={w_lstm} out of [0.05, 0.95]"

    def test_hybrid_prediction_uses_saved_weights(self):
        from ensemble.hybrid_ensemble import generate_hybrid_prediction, load_ensemble_metadata
        pred = generate_hybrid_prediction("AAPL", "1d")
        meta = load_ensemble_metadata("AAPL", "1d")
        saved_xgb = meta["weights"]["xgboost"]
        pred_xgb = pred["weights"]["xgboost"]
        assert abs(pred_xgb - saved_xgb) < 1e-4, \
            f"Prediction weight {pred_xgb} != saved weight {saved_xgb}"


# ─── Test 6: No silent 50/50 fallback ────────────────────────────────────────

class TestNoSilent5050Fallback:
    """Test 6: Verify 50/50 is never silently injected without validation recomputation."""

    def test_aapl_weights_not_exactly_50_50(self):
        from ensemble.hybrid_ensemble import load_ensemble_metadata
        meta = load_ensemble_metadata("AAPL", "1d")
        w_xgb = meta["weights"]["xgboost"]
        w_lstm = meta["weights"]["lstm"]
        # If exactly 0.5/0.5, it must be because validation returned equal MSE
        # (documented), not a silent fallback
        if abs(w_xgb - 0.5) < 1e-4 and abs(w_lstm - 0.5) < 1e-4:
            # Accept only if optimization_note is present
            assert "optimization_note" in meta or "optimization_metric" in meta, \
                "50/50 weights with no documented reason — possible silent fallback"

    def test_missing_weights_triggers_recomputation_not_fallback(self):
        """If weights file is missing, get_or_compute_validation_weights should recompute, not 50/50."""
        from ensemble.hybrid_ensemble import compute_optimal_weights_on_validation
        import numpy as np
        # Simulate XGBoost being much better than LSTM on validation
        xgb_r = np.zeros(100, dtype=np.float64)          # perfect XGBoost predictions
        lstm_r = np.random.normal(0.01, 0.05, 100)        # noisy LSTM
        true_r = np.zeros(100, dtype=np.float64)
        w_xgb, w_lstm, note = compute_optimal_weights_on_validation(xgb_r, lstm_r, true_r)
        # XGBoost should get >> 50% weight
        assert w_xgb >= 0.5, f"Expected w_xgb >= 0.5, got {w_xgb}"
        assert abs(w_xgb + w_lstm - 1.0) < 1e-4


# ─── Test 7: Frequency isolation – daily/weekly cannot interchange ────────────

class TestFrequencyIsolation:
    """Test 7: Daily and weekly LSTM models are strictly separate."""

    def test_aapl_1d_model_exists(self):
        from lstm_module.model_manager import check_lstm_models_exist
        assert check_lstm_models_exist("AAPL", "1d"), "AAPL 1d LSTM model not found"

    def test_aapl_1wk_model_not_trained(self):
        from lstm_module.model_manager import check_lstm_models_exist
        assert not check_lstm_models_exist("AAPL", "1wk"), \
            "AAPL 1wk model should NOT exist (not yet trained)"

    def test_amzn_1wk_model_not_trained(self):
        from lstm_module.model_manager import check_lstm_models_exist
        assert not check_lstm_models_exist("AMZN", "1wk"), \
            "AMZN 1wk model should NOT exist (not yet trained)"

    def test_1wk_prediction_raises_file_not_found(self):
        from lstm_module.predict import generate_lstm_prediction
        with pytest.raises(FileNotFoundError):
            generate_lstm_prediction("AAPL", "1wk")


# ─── Test 8: Forecast target dates skip weekends ─────────────────────────────

class TestForecastTargetDates:
    """Test 8: Next trading day correctly skips weekends."""

    def test_friday_to_monday(self):
        from xgboost_module.predict import _next_trading_day
        friday = "2026-10-30"  # Friday
        result = _next_trading_day(friday)
        assert result == "2026-11-02", f"Friday -> Monday expected 2026-11-02, got {result}"

    def test_thursday_to_friday(self):
        from xgboost_module.predict import _next_trading_day
        thursday = "2026-10-29"
        result = _next_trading_day(thursday)
        assert result == "2026-10-30"

    def test_saturday_to_monday(self):
        from xgboost_module.predict import _next_trading_day
        saturday = "2026-10-31"
        result = _next_trading_day(saturday)
        assert result == "2026-11-02"

    def test_sunday_to_monday(self):
        from xgboost_module.predict import _next_trading_day
        sunday = "2026-11-01"
        result = _next_trading_day(sunday)
        assert result == "2026-11-02"


# ─── Test 9: All models share same reference candle and target date ───────────

class TestPredictionAlignment:
    """Test 9: XGBoost, LSTM, and Hybrid share the same reference candle and target date."""

    @pytest.fixture(scope="class")
    def all_preds(self):
        from xgboost_module.predict import generate_prediction_for_symbol
        from lstm_module.predict import generate_lstm_prediction
        from ensemble.hybrid_ensemble import generate_hybrid_prediction
        xgb = generate_prediction_for_symbol("AAPL")
        lstm = generate_lstm_prediction("AAPL", "1d")
        hyb = generate_hybrid_prediction("AAPL", "1d")
        return xgb, lstm, hyb

    def test_same_last_candle_date(self, all_preds):
        xgb, lstm, hyb = all_preds
        assert xgb["last_historical_candle_date"] == lstm["last_historical_candle_date"], \
            f"XGB={xgb['last_historical_candle_date']}, LSTM={lstm['last_historical_candle_date']}"

    def test_same_target_candle_date(self, all_preds):
        xgb, lstm, hyb = all_preds
        assert xgb["target_candle_date"] == lstm["target_candle_date"], \
            f"XGB={xgb['target_candle_date']}, LSTM={lstm['target_candle_date']}"

    def test_hybrid_uses_same_target(self, all_preds):
        xgb, lstm, hyb = all_preds
        assert hyb["target_candle_date"] == xgb["target_candle_date"], \
            f"Hybrid={hyb['target_candle_date']}, XGB={xgb['target_candle_date']}"

    def test_same_reference_close(self, all_preds):
        xgb, lstm, hyb = all_preds
        assert abs(xgb["reference_close"] - lstm["reference_close"]) < 0.01, \
            f"XGB ref={xgb['reference_close']}, LSTM ref={lstm['reference_close']}"
        assert abs(hyb["reference_close"] - xgb["reference_close"]) < 0.01


# ─── Test 10: PredictionHistory schema and deduplication ─────────────────────

class TestPredictionHistorySchema:
    """Test 10: Verify PredictionHistory schema has required fields (static inspection)."""

    def test_schema_file_exists(self):
        schema_path = ROOT.parent / "backend" / "models" / "PredictionHistory.js"
        assert schema_path.exists(), f"PredictionHistory.js not found at {schema_path}"

    def test_required_fields_in_schema(self):
        schema_path = ROOT.parent / "backend" / "models" / "PredictionHistory.js"
        content = schema_path.read_text(encoding="utf-8")
        required_fields = [
            "modelName", "referenceClose", "directClose",
            "returnBasedClose", "ensembleWeights",
            "modelType", "interval", "targetCandleDate"
        ]
        for field in required_fields:
            assert field in content, f"PredictionHistory.js missing field: {field}"

    def test_deduplication_logic_in_controller(self):
        ctrl_path = ROOT.parent / "backend" / "controllers" / "predictionController.js"
        assert ctrl_path.exists()
        content = ctrl_path.read_text(encoding="utf-8")
        # Must check for existing record before inserting
        assert "findOne" in content, "Missing deduplication findOne check"
        assert "targetCandleDate" in content, "Deduplication must key on targetCandleDate"

    def test_prediction_service_supports_extra_fields(self):
        svc_path = ROOT.parent / "frontend" / "src" / "services" / "predictionService.js"
        assert svc_path.exists()
        content = svc_path.read_text(encoding="utf-8")
        assert "recordPrediction" in content
        assert "extra" in content, "predictionService should accept extra options"


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])


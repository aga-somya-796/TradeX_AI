"""
Quick prediction test for AAPL and AMZN - Part 8 verification
"""
import json
from xgboost_module.predict import generate_prediction_for_symbol
from lstm_module.predict import generate_lstm_prediction
from ensemble.hybrid_ensemble import generate_hybrid_prediction, load_ensemble_metadata

for sym in ['AAPL', 'AMZN']:
    print(f'\n========== {sym} ==========')
    xgb_ref = None
    xgb_target = None

    try:
        xgb = generate_prediction_for_symbol(sym)
        xgb_ref = xgb['reference_close']
        xgb_target = xgb['target_candle_date']
        print(f"XGBoost | ref_close={xgb['reference_close']} | return={xgb['predicted_return_pct']}% | ret_based_close={xgb['return_based_close_prediction']} | direct_close={xgb['direct_close_prediction']} | target={xgb['target_candle_date']} | direction={xgb['predicted_direction']}")
    except Exception as e:
        print(f'XGBoost ERROR: {e}')

    try:
        lstm = generate_lstm_prediction(sym, '1d')
        lstm_ref = lstm['reference_close']
        lstm_target = lstm['target_candle_date']
        print(f"LSTM    | ref_close={lstm['reference_close']} | return={lstm['predicted_return_pct']}% | ret_based_close={lstm['return_based_close_prediction']} | direct_close={lstm['direct_close_prediction']} | target={lstm['target_candle_date']} | direction={lstm['predicted_direction']}")
        if xgb_ref is not None:
            print(f"  Reference match: {xgb_ref == lstm_ref}, Target match: {xgb_target == lstm_target}")
    except Exception as e:
        print(f'LSTM ERROR: {e}')

    try:
        hyb = generate_hybrid_prediction(sym, '1d')
        print(f"Hybrid  | ref_close={hyb['reference_close']} | return={hyb['predicted_return_pct']}% | ret_based_close={hyb['return_based_close_prediction']} | direct_close={hyb['direct_close_prediction']} | target={hyb['target_candle_date']} | direction={hyb['predicted_direction']}")
        print(f"  Weights: xgb={hyb['weights']['xgboost']} lstm={hyb['weights']['lstm']}")
        print(f"  Agreement: {hyb['agreement_status']}")
        print(f"  Ensemble mode: {hyb['ensemble_mode']}")
    except Exception as e:
        print(f'Hybrid ERROR: {e}')

    meta = load_ensemble_metadata(sym, '1d')
    if meta:
        print(f"  Saved weights: xgb={meta['weights']['xgboost']} lstm={meta['weights']['lstm']}")
        print(f"  Calculated at: {meta.get('calculated_at')}")
    else:
        print('  Saved weights: NOT FOUND')


"""
TradeX AI - PyTorch Sequence Builder & Leakage Prevention
Part 8: Chronological sequence window construction with zero future-data leakage
"""

import numpy as np
import pandas as pd
import torch
from torch.utils.data import Dataset, DataLoader
from typing import Tuple, List, Optional
from lstm_module.config import DEFAULT_SEQUENCE_LENGTH, TARGET_CLOSE, TARGET_RETURN


class StockSequenceDataset(Dataset):
    """
    PyTorch Dataset for multi-feature financial time-series sequences.
    Holds input sequences (N, seq_len, n_features) and dual targets (close, return).
    """

    def __init__(self, sequences: np.ndarray, targets_close: np.ndarray, targets_return: np.ndarray):
        self.sequences = torch.tensor(sequences, dtype=torch.float32)
        self.targets_close = torch.tensor(targets_close, dtype=torch.float32).unsqueeze(1)
        self.targets_return = torch.tensor(targets_return, dtype=torch.float32).unsqueeze(1)

    def __len__(self) -> int:
        return len(self.sequences)

    def __getitem__(self, idx: int) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
        return self.sequences[idx], self.targets_close[idx], self.targets_return[idx]


def build_sequences_for_split(
    df: pd.DataFrame,
    feature_cols: List[str],
    seq_length: int = DEFAULT_SEQUENCE_LENGTH,
    context_df: Optional[pd.DataFrame] = None,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, List[str]]:
    """
    Constructs chronological sequences of length `seq_length` for a specific split.

    Strict Leakage-Free Design:
    - If context_df is provided (e.g. the tail of the preceding chronological split),
      its rows are used EXCLUSIVELY as historical feature lookback for the earliest
      targets of df. No target is ever drawn from context_df.
    - Each sequence X[i] contains feature rows from t - seq_length + 1 to t.
    - Target y[i] is taken from row t (which contains Next_Period_Close and Next_Period_Return,
      i.e. the true observation at t + 1).
    - Future targets are NEVER included in feature inputs.
    - Sequences never cross from future splits into past splits.

    Returns:
        sequences: np.ndarray of shape (N, seq_length, num_features)
        y_close:   np.ndarray of shape (N,)
        y_return:  np.ndarray of shape (N,)
        dates:     list of target reference dates
    """
    if df.empty or len(df) == 0:
        raise ValueError("Cannot build sequences from an empty DataFrame.")

    # If context_df provided, prepend context rows (only features needed)
    if context_df is not None and len(context_df) > 0:
        needed_context = min(len(context_df), seq_length - 1)
        tail_context = context_df.iloc[-needed_context:].copy()
        combined_df = pd.concat([tail_context, df], ignore_index=True)
        # Target evaluation starts exactly at index needed_context in combined_df
        start_idx = needed_context
    else:
        combined_df = df.copy()
        start_idx = seq_length - 1

    feature_data = combined_df[feature_cols].values
    close_targets = combined_df[TARGET_CLOSE].values
    return_targets = combined_df[TARGET_RETURN].values
    date_series = combined_df["Date"].tolist() if "Date" in combined_df.columns else ["N/A"] * len(combined_df)

    sequences = []
    y_close_list = []
    y_return_list = []
    target_dates = []

    # Iterate through all valid window endpoints in the intended split
    total_len = len(combined_df)
    for end_idx in range(start_idx, total_len):
        start_pos = end_idx - seq_length + 1
        if start_pos < 0:
            continue

        seq_window = feature_data[start_pos : end_idx + 1]
        if len(seq_window) == seq_length:
            sequences.append(seq_window)
            y_close_list.append(close_targets[end_idx])
            y_return_list.append(return_targets[end_idx])
            target_dates.append(str(date_series[end_idx]))

    if not sequences:
        raise ValueError(
            f"Not enough observations ({len(df)}) to construct sequences of length {seq_length}."
        )

    return (
        np.array(sequences, dtype=np.float32),
        np.array(y_close_list, dtype=np.float32),
        np.array(y_return_list, dtype=np.float32),
        target_dates,
    )


def build_inference_sequence(
    history_df: pd.DataFrame,
    inference_row: pd.DataFrame,
    feature_cols: List[str],
    seq_length: int = DEFAULT_SEQUENCE_LENGTH,
) -> Tuple[torch.Tensor, str]:
    """
    Builds the single latest sequence of length `seq_length` to forecast the next unseen period.
    Concatenates history tail and inference observation.
    Returns tensor of shape (1, seq_length, num_features) and the as_of_date.
    """
    combined = pd.concat([history_df, inference_row], ignore_index=True)
    if len(combined) < seq_length:
        raise ValueError(
            f"Combined history ({len(combined)}) is shorter than sequence length ({seq_length})."
        )

    latest_window = combined[feature_cols].iloc[-seq_length:].values
    as_of_date = str(combined["Date"].iloc[-1]) if "Date" in combined.columns else "latest"
    tensor = torch.tensor(latest_window, dtype=torch.float32).unsqueeze(0)
    return tensor, as_of_date


def create_dataloader(
    sequences: np.ndarray,
    targets_close: np.ndarray,
    targets_return: np.ndarray,
    batch_size: int = 32,
    shuffle: bool = False,
) -> DataLoader:
    """Factory helper to construct PyTorch DataLoader."""
    dataset = StockSequenceDataset(sequences, targets_close, targets_return)
    return DataLoader(dataset, batch_size=batch_size, shuffle=shuffle)


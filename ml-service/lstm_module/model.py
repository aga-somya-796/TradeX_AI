"""
TradeX AI - PyTorch Multi-Target LSTM Neural Network Architecture
Part 8: Dual-head LSTM for simultaneous Close Price and Return forecasting
"""

import torch
import torch.nn as nn
from typing import Tuple, Dict, Any
from lstm_module.config import (
    DEFAULT_HIDDEN_DIM_1,
    DEFAULT_HIDDEN_DIM_2,
    DEFAULT_FC_DIM,
    DEFAULT_DROPOUT,
)


class StockDualLSTM(nn.Module):
    """
    Two-layer LSTM with Dropout and Dual Output Heads:
    - Head 1: Next_Period_Close (regression)
    - Head 2: Next_Period_Return (regression)

    Architecture:
        Input Tensor [B, L, D]
           │
        LSTM Layer 1 (hidden_dim_1=64)
           │
        Dropout (0.2)
           │
        LSTM Layer 2 (hidden_dim_2=32)
           │
        Last Time-Step Slice [B, hidden_dim_2]
           │
        Fully-Connected Dense [hidden_dim_2 -> fc_dim=32] + ReLU + Dropout
           ├──> Head 1 (Close):  Linear(fc_dim -> 1)
           └──> Head 2 (Return): Linear(fc_dim -> 1)
    """

    def __init__(
        self,
        input_dim: int,
        hidden_dim_1: int = DEFAULT_HIDDEN_DIM_1,
        hidden_dim_2: int = DEFAULT_HIDDEN_DIM_2,
        fc_dim: int = DEFAULT_FC_DIM,
        dropout: float = DEFAULT_DROPOUT,
    ):
        super(StockDualLSTM, self).__init__()

        self.input_dim = input_dim
        self.hidden_dim_1 = hidden_dim_1
        self.hidden_dim_2 = hidden_dim_2
        self.fc_dim = fc_dim
        self.dropout_rate = dropout

        # LSTM Layer 1
        self.lstm1 = nn.LSTM(
            input_size=input_dim,
            hidden_size=hidden_dim_1,
            num_layers=1,
            batch_first=True,
        )
        self.dropout1 = nn.Dropout(dropout)

        # LSTM Layer 2
        self.lstm2 = nn.LSTM(
            input_size=hidden_dim_1,
            hidden_size=hidden_dim_2,
            num_layers=1,
            batch_first=True,
        )
        self.dropout2 = nn.Dropout(dropout)

        # Shared representation dense layer
        self.fc_shared = nn.Linear(hidden_dim_2, fc_dim)
        self.relu = nn.ReLU()
        self.dropout_shared = nn.Dropout(dropout)

        # Head 1: Predicts Next_Period_Close
        self.head_close = nn.Linear(fc_dim, 1)

        # Head 2: Predicts Next_Period_Return
        self.head_return = nn.Linear(fc_dim, 1)

    def forward(self, x: torch.Tensor) -> Tuple[torch.Tensor, torch.Tensor]:
        """
        Forward pass.
        Args:
            x: Tensor of shape (batch_size, seq_len, input_dim)
        Returns:
            pred_close:  Tensor of shape (batch_size, 1)
            pred_return: Tensor of shape (batch_size, 1)
        """
        # Pass through LSTM 1
        out1, _ = self.lstm1(x)
        out1 = self.dropout1(out1)

        # Pass through LSTM 2
        out2, _ = self.lstm2(out1)
        out2 = self.dropout2(out2)

        # Extract last time step: shape (batch_size, hidden_dim_2)
        last_hidden = out2[:, -1, :]

        # Shared representation
        shared = self.relu(self.fc_shared(last_hidden))
        shared = self.dropout_shared(shared)

        # Dual outputs
        pred_close = self.head_close(shared)
        pred_return = self.head_return(shared)

        return pred_close, pred_return

    def get_config(self) -> Dict[str, Any]:
        """Returns model hyperparameters dictionary."""
        return {
            "model_type": "StockDualLSTM",
            "input_dim": self.input_dim,
            "hidden_dim_1": self.hidden_dim_1,
            "hidden_dim_2": self.hidden_dim_2,
            "fc_dim": self.fc_dim,
            "dropout": self.dropout_rate,
        }


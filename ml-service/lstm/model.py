"""
TradeX AI - PyTorch LSTM Neural Network Architecture
Clean PyTorch nn.Module architecture for multi-layer LSTM stock price regression.
"""

try:
    import torch
    import torch.nn as nn
except ImportError:
    torch = None
    nn = None


class StockLSTM(nn.Module if nn else object):
    """
    Multi-layer LSTM model with Dropout and fully connected projection head.
    Architecture:
        Input -> LSTM(layers, hidden_dim, dropout) -> Linear(hidden_dim -> 1)
    """

    def __init__(self, input_dim=5, hidden_dim=64, num_layers=2, output_dim=1, dropout=0.2):
        if nn is None:
            raise ImportError("PyTorch is required to initialize StockLSTM.")
        super(StockLSTM, self).__init__()

        self.hidden_dim = hidden_dim
        self.num_layers = num_layers

        self.lstm = nn.LSTM(
            input_size=input_dim,
            hidden_size=hidden_dim,
            num_layers=num_layers,
            batch_first=True,
            dropout=dropout if num_layers > 1 else 0.0
        )
        self.fc = nn.Linear(hidden_dim, output_dim)

    def forward(self, x):
        """
        Forward pass.
        Args:
            x (Tensor): [batch_size, seq_len, input_dim]
        Returns:
            Tensor: [batch_size, output_dim]
        """
        out, _ = self.lstm(x)
        last_step_out = out[:, -1, :]
        prediction = self.fc(last_step_out)
        return prediction


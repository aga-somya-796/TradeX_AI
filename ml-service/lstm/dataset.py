"""
TradeX AI - PyTorch LSTM Dataset & DataLoader Foundation
Strictly PyTorch-based sequence dataset for stock price time-series modeling.
(TensorFlow and Keras are strictly forbidden).
"""

try:
    import torch
    from torch.utils.data import Dataset, DataLoader
except ImportError:
    torch = None
    Dataset = object
    DataLoader = None


class StockSequenceDataset(Dataset):
    """
    PyTorch Dataset for financial time-series window sequences.
    To be populated during Part 8: PyTorch LSTM Model Development.
    """

    def __init__(self, sequences, targets):
        """
        Args:
            sequences (np.ndarray or torch.Tensor): (N, sequence_length, num_features)
            targets (np.ndarray or torch.Tensor): (N, 1) or (N,)
        """
        if torch is not None:
            if not isinstance(sequences, torch.Tensor):
                self.sequences = torch.tensor(sequences, dtype=torch.float32)
            else:
                self.sequences = sequences.float()

            if not isinstance(targets, torch.Tensor):
                self.targets = torch.tensor(targets, dtype=torch.float32)
            else:
                self.targets = targets.float()
        else:
            self.sequences = sequences
            self.targets = targets

    def __len__(self):
        return len(self.sequences)

    def __getitem__(self, idx):
        return self.sequences[idx], self.targets[idx]


def create_dataloader(sequences, targets, batch_size=32, shuffle=False):
    """
    Factory function to construct PyTorch DataLoader for stock sequences.
    """
    if torch is None:
        raise ImportError("PyTorch is required for StockSequenceDataset")
    dataset = StockSequenceDataset(sequences, targets)
    return DataLoader(dataset, batch_size=batch_size, shuffle=shuffle)


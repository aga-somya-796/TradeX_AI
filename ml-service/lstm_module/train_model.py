"""
TradeX AI - PyTorch LSTM Training Engine
Part 8: Dual-target training loop with normalized combined loss,
early stopping, validation checkpointing, and GPU/CPU device management.
"""

import time
import copy
import logging
import numpy as np
import torch
import torch.nn as nn
from typing import Dict, Any, Callable, Optional
from lstm_module.config import (
    DEFAULT_EPOCHS,
    DEFAULT_BATCH_SIZE,
    DEFAULT_LEARNING_RATE,
    DEFAULT_PATIENCE,
    RANDOM_SEED,
)
from lstm_module.model import StockDualLSTM
from lstm_module.sequence_builder import create_dataloader

logger = logging.getLogger(__name__)


def train_lstm_network(
    model: StockDualLSTM,
    train_sequences: np.ndarray,
    train_close: np.ndarray,
    train_return: np.ndarray,
    val_sequences: np.ndarray,
    val_close: np.ndarray,
    val_return: np.ndarray,
    device: torch.device,
    hyperparams: Optional[Dict[str, Any]] = None,
    progress_callback: Optional[Callable[[Dict[str, Any]], None]] = None,
) -> Dict[str, Any]:
    """
    Executes PyTorch LSTM training loop.

    Key Implementation Details:
    1. Fixed random seed for reproducibility.
    2. Normalized target loss weighting: Close target is normalized by training standard deviation
       so that Close price regression does not overpower Return regression.
    3. Adam optimizer with learning rate scheduler.
    4. Early stopping with patience monitoring validation loss.
    5. Checkpoint saving: returns model weights corresponding strictly to best validation loss.
    """
    params = hyperparams or {}
    epochs = int(params.get("epochs", DEFAULT_EPOCHS))
    batch_size = int(params.get("batch_size", DEFAULT_BATCH_SIZE))
    lr = float(params.get("learning_rate", DEFAULT_LEARNING_RATE))
    patience = int(params.get("patience", DEFAULT_PATIENCE))

    # Set random seeds
    torch.manual_seed(RANDOM_SEED)
    np.random.seed(RANDOM_SEED)
    if device.type == "cuda":
        torch.cuda.manual_seed_all(RANDOM_SEED)

    # Scale factor for close target loss normalization
    close_std = float(np.std(train_close))
    if close_std < 1e-4:
        close_std = 1.0

    # Build DataLoaders
    train_loader = create_dataloader(train_sequences, train_close, train_return, batch_size=batch_size, shuffle=True)
    val_loader = create_dataloader(val_sequences, val_close, val_return, batch_size=batch_size, shuffle=False)

    # Move model to device
    model = model.to(device)

    # Loss and optimizer
    criterion = nn.MSELoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=lr, weight_decay=1e-5)
    scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(optimizer, mode="min", factor=0.5, patience=5)

    history = {
        "epochs": [],
        "train_loss": [],
        "val_loss": [],
        "learning_rates": [],
        "epoch_durations": [],
    }

    best_val_loss = float("inf")
    best_weights = copy.deepcopy(model.state_dict())
    best_epoch = 0
    patience_counter = 0

    start_training_time = time.time()
    logger.info(f"[LSTMTrainer] Starting training on {device.type.upper()} for {epochs} epochs (batch={batch_size}, lr={lr})...")

    for epoch in range(1, epochs + 1):
        epoch_start = time.time()

        # ─── Training Pass ────────────────────────────────────────────────
        model.train()
        train_loss_accum = 0.0
        train_steps = 0

        for seqs, targets_c, targets_r in train_loader:
            seqs = seqs.to(device)
            targets_c = targets_c.to(device)
            targets_r = targets_r.to(device)

            optimizer.zero_grad()

            pred_c, pred_r = model(seqs)

            # Normalized combined loss
            loss_c = criterion(pred_c / close_std, targets_c / close_std)
            loss_r = criterion(pred_r, targets_r)
            loss = loss_c + loss_r

            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
            optimizer.step()

            train_loss_accum += loss.item()
            train_steps += 1

        avg_train_loss = train_loss_accum / max(1, train_steps)

        # ─── Validation Pass ──────────────────────────────────────────────
        model.eval()
        val_loss_accum = 0.0
        val_steps = 0

        with torch.no_grad():
            for seqs, targets_c, targets_r in val_loader:
                seqs = seqs.to(device)
                targets_c = targets_c.to(device)
                targets_r = targets_r.to(device)

                pred_c, pred_r = model(seqs)

                loss_c = criterion(pred_c / close_std, targets_c / close_std)
                loss_r = criterion(pred_r, targets_r)
                loss = loss_c + loss_r

                val_loss_accum += loss.item()
                val_steps += 1

        avg_val_loss = val_loss_accum / max(1, val_steps)
        scheduler.step(avg_val_loss)

        epoch_duration = round(time.time() - epoch_start, 3)
        current_lr = optimizer.param_groups[0]["lr"]

        history["epochs"].append(epoch)
        history["train_loss"].append(round(avg_train_loss, 6))
        history["val_loss"].append(round(avg_val_loss, 6))
        history["learning_rates"].append(current_lr)
        history["epoch_durations"].append(epoch_duration)

        # Check for improvement
        if avg_val_loss < best_val_loss:
            best_val_loss = avg_val_loss
            best_weights = copy.deepcopy(model.state_dict())
            best_epoch = epoch
            patience_counter = 0
        else:
            patience_counter += 1

        if epoch % 5 == 0 or epoch == 1:
            logger.info(
                f"[LSTMTrainer] Epoch {epoch:03d}/{epochs:03d} | "
                f"Train Loss: {avg_train_loss:.6f} | Val Loss: {avg_val_loss:.6f} | "
                f"LR: {current_lr:.6f} | Best Val: {best_val_loss:.6f} (Ep {best_epoch}) | {epoch_duration}s"
            )

        # Progress reporting
        if progress_callback:
            progress_callback({
                "epoch": epoch,
                "total_epochs": epochs,
                "train_loss": round(avg_train_loss, 6),
                "val_loss": round(avg_val_loss, 6),
                "best_val_loss": round(best_val_loss, 6),
                "best_epoch": best_epoch,
                "patience_counter": patience_counter,
            })

        # Early stopping trigger
        if patience_counter >= patience:
            logger.info(f"[LSTMTrainer] Early stopping triggered at epoch {epoch} (patience {patience}). Best epoch: {best_epoch}.")
            break

    total_training_duration = round(time.time() - start_training_time, 2)
    logger.info(f"[LSTMTrainer] Training finished in {total_training_duration}s. Restoring best weights from epoch {best_epoch}.")

    # Restore best weights
    model.load_state_dict(best_weights)
    model.eval()

    return {
        "model": model,
        "best_epoch": best_epoch,
        "best_val_loss": round(best_val_loss, 6),
        "total_epochs_trained": len(history["epochs"]),
        "training_duration": total_training_duration,
        "history": history,
        "device_used": device.type,
        "hyperparameters": {
            "epochs": epochs,
            "batch_size": batch_size,
            "learning_rate": lr,
            "patience": patience,
            "close_normalization_std": close_std,
        },
    }


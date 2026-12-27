const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    symbol: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    companyName: {
      type: String,
      trim: true,
      default: '',
    },
    type: {
      type: String,
      enum: ['BUY', 'SELL'],
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
    },
    price: {
      type: Number,
      required: true,
      min: [0.01, 'Price must be greater than zero'],
    },
    totalAmount: {
      type: Number,
      required: true,
      min: [0.01, 'Total amount must be greater than zero'],
    },
    realizedProfitLoss: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['EXECUTED', 'CANCELLED', 'REJECTED'],
      default: 'EXECUTED',
    },
    // Idempotency key to prevent double execution of the same order
    idempotencyKey: {
      type: String,
      sparse: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

transactionSchema.index({ userId: 1, createdAt: -1 });
// Unique idempotency key per user to prevent duplicate orders
transactionSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

const Transaction = mongoose.model('Transaction', transactionSchema);
module.exports = Transaction;

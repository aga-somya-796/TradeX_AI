/**
 * TradeX AI - Conversation Model
 * Stores persistent user chat sessions, messages, context snapshots, and active symbols.
 */

const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant', 'system'],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    contextUsed: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    cards: {
      stock: { type: mongoose.Schema.Types.Mixed, default: null },
      prediction: { type: mongoose.Schema.Types.Mixed, default: null },
      portfolio: { type: mongoose.Schema.Types.Mixed, default: null },
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const conversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      default: 'New Conversation',
      trim: true,
    },
    symbol: {
      type: String,
      default: null,
      trim: true,
      uppercase: true,
    },
    messages: [messageSchema],
  },
  {
    timestamps: true,
  }
);

conversationSchema.index({ userId: 1, updatedAt: -1 });

const Conversation = mongoose.model('Conversation', conversationSchema);

module.exports = Conversation;


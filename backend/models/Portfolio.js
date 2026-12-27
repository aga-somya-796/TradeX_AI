const mongoose = require('mongoose');

const holdingSchema = new mongoose.Schema(
  {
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
    quantity: {
      type: Number,
      required: true,
      min: [0, 'Quantity cannot be negative'],
    },
    averageBuyPrice: {
      type: Number,
      required: true,
      min: [0, 'Average price cannot be negative'],
    },
    totalInvested: {
      type: Number,
      required: true,
      min: [0, 'Total invested cannot be negative'],
    },
  },
  { _id: false }
);

const portfolioSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    virtualBalance: {
      type: Number,
      required: true,
      default: 100000, // ₹1,00,000 initial virtual cash
      min: [0, 'Virtual balance cannot be negative'],
    },
    holdings: [holdingSchema],
  },
  {
    timestamps: true,
  }
);

const Portfolio = mongoose.model('Portfolio', portfolioSchema);
module.exports = Portfolio;


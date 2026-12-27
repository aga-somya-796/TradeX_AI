const mongoose = require('mongoose');

const connectDB = async () => {
  const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/tradex_ai';

  try {
    const conn = await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[TradeX DB] MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`[TradeX DB] MongoDB Connection Error: ${error.message}`);
    // Do not crash the entire process; allow graceful operation or retry
    return null;
  }
};

module.exports = connectDB;

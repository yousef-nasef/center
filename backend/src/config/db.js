const mongoose = require('mongoose');

let cachedPromise = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!cachedPromise) {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/educational_center_db';
    cachedPromise = mongoose
      .connect(uri)
      .then((conn) => {
        console.log(`MongoDB connected: ${conn.connection.host}`);
        return conn.connection;
      })
      .catch((err) => {
        cachedPromise = null;
        console.error('MongoDB connection error:', err.message);
        if (!process.env.VERCEL) {
          process.exit(1);
        }
        throw err;
      });
  }

  return cachedPromise;
}

module.exports = connectDB;

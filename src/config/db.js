const mongoose = require('mongoose');

const connectDb = async (mongoUri) => {
  mongoose.set('strictQuery', true);
  await mongoose.connect(mongoUri);
  console.log('MongoDB connected');
};

module.exports = { connectDb };

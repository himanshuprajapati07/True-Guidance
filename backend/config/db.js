const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod = null;

const connectDB = async () => {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/true_guidance';

  try {
    // Attempt standard connection with 3 second timeout
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 3000,
    });
    console.log(`Connected to MongoDB at ${uri}`);
  } catch (err) {
    console.warn(`Standard MongoDB connection to ${uri} failed: ${err.message}`);
    console.log('Spinning up embedded MongoDB instance for seamless operation...');
    
    try {
      mongod = await MongoMemoryServer.create({
        instance: {
          dbName: 'true_guidance',
        },
      });
      const memoryUri = mongod.getUri();
      await mongoose.connect(memoryUri);
      console.log(`Connected to Embedded In-Memory MongoDB at ${memoryUri}`);
    } catch (memErr) {
      console.error('Failed to start embedded MongoDB:', memErr);
      process.exit(1);
    }
  }
};

const disconnectDB = async () => {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
};

module.exports = { connectDB, disconnectDB };

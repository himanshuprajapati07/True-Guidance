process.env.ADMIN_EMAIL ||= 'admin2005@gmail.com';
process.env.ADMIN_PASSWORD ||= 'ADMIN2005';
const mongoose = require('mongoose');

if (!process.env.MONGOMS_SYSTEM_BINARY) {
  process.env.MONGOMS_SYSTEM_BINARY = 'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe';
}

let mongoServer;

const connectTestDb = async () => {
  const localUri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/true_guidance_test';
  try {
    await mongoose.disconnect();
    await mongoose.connect(localUri, { serverSelectionTimeoutMS: 1500 });
  } catch (err) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongoServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'true_guidance_test',
      },
      binary: {
        systemBinary: 'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe',
      },
    });
    const mongoUri = mongoServer.getUri();
    await mongoose.disconnect();
    await mongoose.connect(mongoUri);
  }
};

const disconnectTestDb = async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
};

module.exports = { connectTestDb, disconnectTestDb };

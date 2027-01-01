const os = require("os");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  // Ensure tests never fall back to the real database configured in .env.
  process.env.MONGODB_URI = uri;
  process.env.JWT_SECRET = "test-jwt-secret";
  // Pass Node's os module explicitly so MongoDB driver v7 works in Jest's CJS VM.
  await mongoose.connect(uri, {
    runtimeAdapters: { os },
  });
}, 60000);

afterEach(async () => {
  if (mongoose.connection.readyState !== 1) {
    return;
  }
  const { collections } = mongoose.connection;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

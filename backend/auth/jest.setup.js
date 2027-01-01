const os = require("os");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

// Mock Redis in tests so Jest never connects to a real Redis server.
jest.mock("./src/db/redis", () => {
  const store = new Map();
  return {
    get: jest.fn(async (key) => (store.has(key) ? store.get(key) : null)),
    set: jest.fn(async (key, value) => {
      store.set(key, value);
      return "OK";
    }),
    del: jest.fn(async (key) => (store.delete(key) ? 1 : 0)),
    on: jest.fn(),
    __reset: () => store.clear(),
  };
});

const redis = require("./src/db/redis");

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
  redis.__reset();
  jest.clearAllMocks();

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

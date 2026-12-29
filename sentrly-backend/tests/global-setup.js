// Starts one in-memory MongoDB for the whole test run (no local MongoDB needed).
const { MongoMemoryServer } = require('mongodb-memory-server');

module.exports = async () => {
  const server = await MongoMemoryServer.create();
  process.env.MONGO_URI = server.getUri();
  global.__MONGOD__ = server;
};

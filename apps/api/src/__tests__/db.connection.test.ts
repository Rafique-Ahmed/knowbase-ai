import { afterAll, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { clearTestDb, connectTestDb, disconnectTestDb, getTestUri } from "./helpers/testDb.js";

describe("test database connection", () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("connects to mongod and disconnects cleanly", async () => {
    expect(mongoose.connection.readyState).toBe(1);
  });

  it("clearTestDb() removes documents from a throwaway collection", async () => {
    const throwaway = mongoose.connection.collection("throwaway_test_items");
    await throwaway.insertOne({ name: "temporary", value: 42 });

    const before = await throwaway.countDocuments({});
    expect(before).toBe(1);

    await clearTestDb();

    const after = await throwaway.countDocuments({});
    expect(after).toBe(0);
  });

  it("clearTestDb() refuses to run against a database whose name does not contain 'test'", async () => {
    const originalUri = getTestUri();
    const originalReadyState = mongoose.connection.readyState;

    try {
      // Point at a non-test database name and reconnect.
      process.env.MONGODB_URI_TEST = "mongodb://127.0.0.1:27017/knowbase_dev";
      await disconnectTestDb();
      await connectTestDb();

      expect(mongoose.connection.db?.databaseName).toBe("knowbase_dev");

      await expect(clearTestDb()).rejects.toThrow(
        'clearTestDb() refused: database name "knowbase_dev" does not contain "test"',
      );
    } finally {
      // Restore the original URI and connection state so later tests are unaffected.
      process.env.MONGODB_URI_TEST = originalUri;
      if (originalReadyState === 0) {
        await disconnectTestDb();
      } else {
        await disconnectTestDb();
        await connectTestDb();
      }
    }
  });
});
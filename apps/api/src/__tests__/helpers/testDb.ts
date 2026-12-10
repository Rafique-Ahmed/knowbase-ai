import mongoose from "mongoose";

/**
 * Test-only MongoDB helper.
 *
 * Reads MONGODB_URI_TEST from process.env. Never touches production
 * connection code in src/lib/db.ts. Safety check: the connected database
 * name must contain "test" — otherwise we refuse to drop anything.
 */

export function getTestUri(): string {
  const uri = process.env.MONGODB_URI_TEST;
  if (!uri) {
    throw new Error(
      "MONGODB_URI_TEST is not set. Point it at a local mongod test database (e.g. mongodb://127.0.0.1:27017/knowbase_test).",
    );
  }
  return uri;
}

export async function connectTestDb(): Promise<void> {
  const uri = getTestUri();
  await mongoose.connect(uri);
}

export async function disconnectTestDb(): Promise<void> {
  await mongoose.disconnect();
}

export async function clearTestDb(): Promise<void> {
  const dbName = mongoose.connection.db?.databaseName ?? "";
  if (!dbName.toLowerCase().includes("test")) {
    throw new Error(
      `clearTestDb() refused: database name "${dbName}" does not contain "test". Aborting to protect non-test data.`,
    );
  }

  // Use deleteMany instead of drop to preserve indexes (e.g. unique
  // compound indexes) across test isolation runs.
  const collections = Object.values(mongoose.connection.collections);
  const clears = collections.map(async (collection) => {
    await collection.deleteMany({});
  });
  await Promise.all(clears);
}
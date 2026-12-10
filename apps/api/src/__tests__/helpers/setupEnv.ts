// CI must set MONGODB_URI_TEST to a database whose name contains "test".
// The fallback below is local-dev-only and will fail on machines without a
// local mongod. If MONGODB_URI_TEST is set in the environment (e.g. CI), it
// takes precedence.
if (!process.env.MONGODB_URI_TEST) {
  process.env.MONGODB_URI_TEST = "mongodb://127.0.0.1:27017/knowbase_test";
}

// During tests, MONGODB_URI is redirected to MONGODB_URI_TEST because
// apps/api/src/lib/auth.ts runs connectDB() at module load using env.MONGODB_URI.
// Redirecting ensures auth uses the test database, not the dev database.
// MONGODB_URI_TEST MUST have a database name containing "test". The clearTestDb()
// safety check relies on this.
// Do not rely on this redirection outside tests. In production, MONGODB_URI
// and MONGODB_URI_TEST are independent.
process.env.MONGODB_URI = process.env.MONGODB_URI_TEST;
process.env.NODE_ENV = "test";

// Test-only placeholders for env vars that are required by env.ts but not
// needed for real during tests. Real values come from the environment in CI.
if (!process.env.FRONTEND_URL) {
  process.env.FRONTEND_URL = "http://localhost:3000";
}
if (!process.env.BETTER_AUTH_SECRET) {
  process.env.BETTER_AUTH_SECRET = "test-secret-minimum-32-chars-long";
}

export {};
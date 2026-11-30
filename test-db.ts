import { pool, testDatabaseConnection } from "./db";

async function main() {
  try {
    await testDatabaseConnection();
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
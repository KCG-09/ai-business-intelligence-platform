import "dotenv/config";
import { Pool } from "pg";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL error:", error);
});

export async function testDatabaseConnection() {
  const result = await pool.query(
    "SELECT current_database() AS database, current_user AS username"
  );

  console.log("PostgreSQL connected successfully:", result.rows[0]);
}
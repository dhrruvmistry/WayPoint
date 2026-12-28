import { migrate } from "drizzle-orm/postgres-js/migrator";
import { client, db } from "../src/db";

migrate(db, { migrationsFolder: "./drizzle", migrationsSchema: "travelai_migrations" })
  .then(() => console.log("Database is up to date."))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => client.end());

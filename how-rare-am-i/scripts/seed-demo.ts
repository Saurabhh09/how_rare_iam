/**
 * Seeds (or reseeds) the local synthetic demo dataset.
 *
 *   npm run seed:demo            # create the demo dataset if the DB is empty
 *   npm run seed:demo -- --reset # delete the local SQLite file first (destructive)
 *
 * Only touches the SQLite adapter. The Supabase adapter is seeded through
 * `database/migrations` plus `database/seed/demo.sql` on a project you control.
 * Every row written here is tagged `data_origin = 'demo'`, so it can never be
 * mixed into live community statistics (see docs/STATISTICAL_METHODS.md).
 */
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { generateDemoDataset } from "@/lib/store/demo-data";
import { getRuntimeConfig } from "@/lib/config";
import { getStore } from "@/lib/store";

const reset = process.argv.includes("--reset");

async function main() {
  const config = getRuntimeConfig();

  if (config.dataAdapter !== "sqlite") {
    console.error(
      `This script only seeds the SQLite adapter (DATA_ADAPTER=${config.dataAdapter}).`,
    );
    process.exitCode = 1;
    return;
  }

  if (reset) {
    const base = process.env.SQLITE_PATH ?? path.join(process.cwd(), ".data", "hrai.db");
    for (const suffix of ["", "-wal", "-shm"]) {
      const file = `${base}${suffix}`;
      if (existsSync(file)) {
        rmSync(file);
        console.log(`removed ${path.relative(process.cwd(), file)}`);
      }
    }
  }

  const store = getStore();
  const already = await store.countCompleted("core-2026.1", "demo");
  if (already > 0 && !reset) {
    console.log(
      `Demo dataset already present (${already} completed demo sessions). Nothing to do.`,
    );
    console.log("Pass --reset to rebuild it from scratch.");
    return;
  }

  const dataset = generateDemoDataset();
  await store.seedDemoData();
  const completed = await store.countCompleted("core-2026.1", "demo");

  console.log(
    `Seeded ${dataset.length} synthetic sessions (${completed} completed) — data_origin=demo.`,
  );
  console.log("Community figures on this build therefore describe a generated sample,");
  console.log("and the interface labels them as such everywhere they appear.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

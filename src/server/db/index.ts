import "server-only";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/**
 * Database access.
 * - DATABASE_URL set → PostgreSQL (Supabase in production) via postgres-js.
 * - Otherwise → embedded PGlite (local dev and preview). On serverless hosts
 *   PGlite lives in /tmp and is ephemeral: fine for previews, never for production.
 */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

type GlobalDb = {
  db?: Db;
  ready?: Promise<Db>;
  kind?: "postgres" | "pglite";
  client?: import("postgres").Sql;
};
const g = globalThis as unknown as { __auvira?: GlobalDb };
g.__auvira ??= {};

const MIGRATIONS = path.join(process.cwd(), "drizzle");

/**
 * One quick query instead of a full migration run on every cold start: when the
 * newest migration in the repo is already recorded, there is nothing to do.
 * Many servers starting at once then don't queue behind each other's DDL.
 */
async function upToDate(client: import("postgres").Sql): Promise<boolean> {
  try {
    const { readFileSync } = await import("node:fs");
    const journal = JSON.parse(
      readFileSync(path.join(MIGRATIONS, "meta", "_journal.json"), "utf8"),
    ) as {
      entries: { when: number }[];
    };
    const latest = Math.max(...journal.entries.map((e) => e.when));
    const [row] = await client<
      { m: string | null }[]
    >`select max(created_at)::text as m from drizzle.__drizzle_migrations`;
    return row?.m != null && Number(row.m) >= latest;
  } catch {
    return false; // No migrations table yet, or unreadable journal: run migrate.
  }
}

const QUERY_TIMEOUT_MS = 20_000;

/**
 * Serverless servers handle many requests at once over a small shared pool.
 * If one connection dies silently mid-query, every request waiting on the pool
 * hangs until the server is recycled. So: a query that hasn't answered in 20s
 * fails, the whole pool is closed, and the next request opens a fresh one.
 */
function watchdog(client: import("postgres").Sql) {
  const c = client as unknown as {
    unsafe: (...a: unknown[]) => PromiseLike<unknown> & Record<string, unknown>;
  };
  const unsafe = c.unsafe.bind(client);
  c.unsafe = (...args: unknown[]) => {
    const q = unsafe(...args);
    const then = q.then.bind(q) as PromiseLike<unknown>["then"];
    q.then = ((
      onOk?: (v: unknown) => unknown,
      onErr?: (e: unknown) => unknown,
    ) =>
      new Promise((resolve, reject) => {
        const t = setTimeout(() => {
          console.error(
            "Database query took over 20s; resetting the connection pool.",
          );
          reject(new Error("Database query timed out"));
          if (g.__auvira!.client === client) {
            g.__auvira!.ready = undefined;
            g.__auvira!.db = undefined;
            g.__auvira!.client = undefined;
          }
          // Close the pool's sockets within a second (a timeout of 0 means "wait forever").
          void client.end({ timeout: 1 }).catch(() => {});
        }, QUERY_TIMEOUT_MS);
        then(
          (v) => {
            clearTimeout(t);
            resolve(v);
          },
          (e) => {
            clearTimeout(t);
            reject(e);
          },
        );
      }).then(onOk, onErr)) as PromiseLike<unknown>["then"];
    return q;
  };
  g.__auvira!.client = client;
}

async function open(): Promise<Db> {
  if (process.env.DATABASE_URL) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    // Serverless: drop idle connections before the pooler or network does, so a
    // request never waits on a dead socket; fail fast if a connection can't open.
    const client = postgres(process.env.DATABASE_URL, {
      max: 5,
      prepare: false,
      idle_timeout: 20,
      connect_timeout: 10,
      max_lifetime: 60 * 30,
      keep_alive: 10,
      // Supabase's transaction pooler can lose replies to queries sent down one
      // connection without waiting (pipelining); pages that run several queries
      // at once then hang. One query at a time per connection.
      max_pipeline: 1,
    });
    watchdog(client);
    const db = drizzle(client, { schema });
    if (process.env.RUN_MIGRATIONS !== "false" && !(await upToDate(client))) {
      await migrate(db, { migrationsFolder: MIGRATIONS });
    }
    g.__auvira!.kind = "postgres";
    return db as unknown as Db;
  }
  if (process.env.APP_ENV === "production") {
    throw new Error(
      "DATABASE_URL is required in production. PGlite is for local and preview only.",
    );
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  // Build workers run in parallel, so they never share an on-disk PGlite.
  const building = process.env.NEXT_PHASE === "phase-production-build";
  const dataDir =
    process.env.PGLITE_DIR ??
    (building
      ? "memory"
      : process.env.VERCEL
        ? "/tmp/auvira-pglite"
        : path.join(process.cwd(), ".data", "pglite"));
  if (dataDir !== "memory")
    (await import("node:fs")).mkdirSync(dataDir, { recursive: true });
  const client = dataDir === "memory" ? new PGlite() : new PGlite(dataDir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  g.__auvira!.kind = "pglite";
  return db as unknown as Db;
}

function withTimeout<T>(p: Promise<T>, ms: number, msg: string): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    p,
    new Promise<never>((_, reject) => {
      t = setTimeout(() => reject(new Error(msg)), ms);
    }),
  ]).finally(() => clearTimeout(t));
}

/** Returns a ready database (migrated and, outside production, demo-seeded). */
export function getDb(): Promise<Db> {
  if (!g.__auvira!.ready) {
    g.__auvira!.ready = (async () => {
      // A stuck connection or migration must not freeze every request on this
      // server instance: give up after 15s, and the next request starts afresh.
      const db = await withTimeout(
        open(),
        15_000,
        "Database connection timed out",
      );
      if (
        process.env.APP_ENV !== "production" &&
        process.env.SEED_DEMO !== "false"
      ) {
        const { seedIfEmpty } = await import("./seed");
        await seedIfEmpty(db);
      }
      g.__auvira!.db = db;
      return db;
    })().catch((e) => {
      g.__auvira!.ready = undefined;
      throw e;
    });
  }
  return g.__auvira!.ready;
}

export function dbKind() {
  return g.__auvira!.kind ?? (process.env.DATABASE_URL ? "postgres" : "pglite");
}

export { schema };

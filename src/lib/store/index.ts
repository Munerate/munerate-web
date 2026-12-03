/**
 * The site's one persistence layer: collections of small JSON documents.
 *
 * Volumes here are tiny (form submissions, subscribers, research drafts), so
 * one table of JSONB rows is enough and keeps every feature on four calls.
 *
 *   DATABASE_URL set     → Postgres (Neon, over HTTP)
 *   unset, development   → a JSON file in .data/ (git-ignored)
 *   unset, production    → StoreUnavailable; callers fail closed
 *
 * Server only. Never import from a client component.
 */
import "server-only";
import { neon } from "@neondatabase/serverless";
import { promises as fs } from "node:fs";
import path from "node:path";

export interface Doc<T> {
  id: string;
  data: T;
  createdAt: number;
  updatedAt: number;
}

export class StoreUnavailable extends Error {
  constructor() {
    super("No database configured (DATABASE_URL).");
    this.name = "StoreUnavailable";
  }
}

interface Driver {
  get<T>(collection: string, id: string): Promise<Doc<T> | null>;
  put<T>(collection: string, id: string, data: T): Promise<Doc<T>>;
  list<T>(collection: string, limit: number): Promise<Doc<T>[]>;
  remove(collection: string, id: string): Promise<void>;
  /** Add numbers to a document's numeric fields in one step (creating it at zero). */
  add(collection: string, id: string, delta: Record<string, number>): Promise<void>;
}

// ------------------------------------------------------------- Postgres

interface Row {
  id: string;
  data: unknown;
  created_at: string | number;
  updated_at: string | number;
}

function postgres(url: string): Driver {
  const sql = neon(url);
  let ready: Promise<unknown> | null = null;
  const init = () =>
    (ready ??= sql.query(
      `CREATE TABLE IF NOT EXISTS docs (
         collection text NOT NULL,
         id text NOT NULL,
         data jsonb NOT NULL,
         created_at bigint NOT NULL,
         updated_at bigint NOT NULL,
         PRIMARY KEY (collection, id)
       )`,
    ));
  const doc = <T>(r: Row): Doc<T> => ({
    id: r.id,
    data: r.data as T,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  });
  return {
    async get<T>(collection: string, id: string) {
      await init();
      const rows = (await sql.query(
        "SELECT id, data, created_at, updated_at FROM docs WHERE collection = $1 AND id = $2",
        [collection, id],
      )) as Row[];
      return rows[0] ? doc<T>(rows[0]) : null;
    },
    async put<T>(collection: string, id: string, data: T) {
      await init();
      const now = Date.now();
      const rows = (await sql.query(
        `INSERT INTO docs (collection, id, data, created_at, updated_at) VALUES ($1, $2, $3::jsonb, $4, $4)
         ON CONFLICT (collection, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at
         RETURNING id, data, created_at, updated_at`,
        [collection, id, JSON.stringify(data), now],
      )) as Row[];
      return doc<T>(rows[0]!);
    },
    async list<T>(collection: string, limit: number) {
      await init();
      const rows = (await sql.query(
        "SELECT id, data, created_at, updated_at FROM docs WHERE collection = $1 ORDER BY created_at DESC LIMIT $2",
        [collection, limit],
      )) as Row[];
      return rows.map((r) => doc<T>(r));
    },
    async remove(collection: string, id: string) {
      await init();
      await sql.query("DELETE FROM docs WHERE collection = $1 AND id = $2", [collection, id]);
    },
    async add(collection: string, id: string, delta: Record<string, number>) {
      await init();
      // One statement, so concurrent requests cannot lose each other's increments.
      await sql.query(
        `INSERT INTO docs (collection, id, data, created_at, updated_at) VALUES ($1, $2, $3::jsonb, $4, $4)
         ON CONFLICT (collection, id) DO UPDATE SET updated_at = EXCLUDED.updated_at, data = docs.data || (
           SELECT COALESCE(jsonb_object_agg(e.key, COALESCE((docs.data ->> e.key)::numeric, 0) + (e.value)::numeric), '{}'::jsonb)
           FROM jsonb_each_text(EXCLUDED.data) AS e
         )`,
        [collection, id, JSON.stringify(delta), Date.now()],
      );
    },
  };
}

// ------------------------------------------------------- local dev file

type FileShape = Record<string, Record<string, Doc<unknown>>>;

function file(): Driver {
  const target = path.join(process.cwd(), ".data", "store.json");
  // One in-process queue so concurrent writes cannot interleave.
  let chain: Promise<unknown> = Promise.resolve();
  const read = async (): Promise<FileShape> => {
    try {
      return JSON.parse(await fs.readFile(target, "utf8")) as FileShape;
    } catch {
      return {};
    }
  };
  const mutate = <R>(fn: (db: FileShape) => R): Promise<R> => {
    const next = chain.then(async () => {
      const db = await read();
      const out = fn(db);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, JSON.stringify(db, null, 1));
      return out;
    });
    chain = next.catch(() => undefined);
    return next;
  };
  return {
    async get<T>(collection: string, id: string) {
      await chain;
      return ((await read())[collection]?.[id] as Doc<T> | undefined) ?? null;
    },
    put<T>(collection: string, id: string, data: T) {
      return mutate((db) => {
        const now = Date.now();
        const col = (db[collection] ??= {});
        const next: Doc<T> = { id, data, createdAt: col[id]?.createdAt ?? now, updatedAt: now };
        col[id] = next;
        return next;
      });
    },
    async list<T>(collection: string, limit: number) {
      await chain;
      const col = (await read())[collection] ?? {};
      return (Object.values(col) as Doc<T>[]).sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
    },
    async remove(collection: string, id: string) {
      await mutate((db) => {
        delete db[collection]?.[id];
      });
    },
    async add(collection: string, id: string, delta: Record<string, number>) {
      await mutate((db) => {
        const now = Date.now();
        const col = (db[collection] ??= {});
        const prev = (col[id]?.data ?? {}) as Record<string, number>;
        const next: Record<string, number> = { ...prev };
        for (const [k, v] of Object.entries(delta)) next[k] = (Number(prev[k]) || 0) + v;
        col[id] = { id, data: next, createdAt: col[id]?.createdAt ?? now, updatedAt: now };
      });
    },
  };
}

// ----------------------------------------------------------------- API

let driver: Driver | null = null;

function driverFor(): Driver {
  if (driver) return driver;
  const url = process.env.DATABASE_URL;
  if (url) return (driver = postgres(url));
  if (process.env.NODE_ENV !== "production") return (driver = file());
  throw new StoreUnavailable();
}

/** True when writes will persist (a database, or the dev file). */
export function storeAvailable(): boolean {
  return !!process.env.DATABASE_URL || process.env.NODE_ENV !== "production";
}

export const store = {
  get: <T>(collection: string, id: string) => driverFor().get<T>(collection, id),
  put: <T>(collection: string, id: string, data: T) => driverFor().put<T>(collection, id, data),
  /** Newest first. Collections are small; filter in the caller. */
  list: <T>(collection: string, limit = 1000) => driverFor().list<T>(collection, limit),
  remove: (collection: string, id: string) => driverFor().remove(collection, id),
  /** Atomic increment of numeric fields; creates the document if missing. */
  add: (collection: string, id: string, delta: Record<string, number>) => driverFor().add(collection, id, delta),
};

/** Collection names, in one place so features cannot collide. */
export const COLLECTIONS = {
  submissions: "submissions",
  subscribers: "subscribers",
  rateLimits: "rate_limits",
  researchDrafts: "research_drafts",
  researchPages: "research_pages",
  researchIssues: "research_issues",
  researchRuns: "research_runs",
  corrections: "corrections",
  counters: "counters",
} as const;

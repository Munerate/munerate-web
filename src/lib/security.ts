/**
 * Signing, spam friction and rate limits shared by every form and by the
 * admin sign-in. Zero dependencies: node:crypto and the store.
 *
 * Privacy: no IP address is ever stored. Limits count a SHA-256 of
 * (day, secret, IP), which cannot be reversed and rotates daily.
 */
import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { COLLECTIONS, store } from "@/lib/store";

/**
 * Development only: one secret per server process. Kept on globalThis because
 * the dev server loads this module once per route bundle, and a token signed
 * while rendering a page must verify inside the Server Action it posts to.
 */
const devStore = globalThis as typeof globalThis & { __munerateDevSecret?: string };

function secret(): string {
  const s = process.env.SITE_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production")
    throw new Error("SITE_SECRET must be set to at least 32 characters in production.");
  return (devStore.__munerateDevSecret ??= randomBytes(32).toString("hex"));
}

const b64 = (buf: Buffer) => buf.toString("base64url");
const mac = (body: string) => b64(createHmac("sha256", secret()).update(body).digest());

/** A tamper-proof token carrying `payload`, valid for `ttlMs`. */
export function sign(payload: Record<string, unknown>, ttlMs: number): string {
  const body = b64(Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + ttlMs })));
  return `${body}.${mac(body)}`;
}

/** The payload, or null if the token is forged, malformed or expired. */
export function verify<T extends Record<string, unknown>>(token: string | undefined | null): T | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = Buffer.from(mac(body));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { exp?: number };
    if (typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const randomId = (bytes = 12) => randomBytes(bytes).toString("hex");

export async function clientIp(): Promise<string> {
  const h = await headers();
  const xff = h.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]!.trim();
  return h.get("x-real-ip") ?? "";
}

/** An unlinkable stand-in for an IP: changes every UTC day. */
export function ipKey(ip: string): string {
  const day = new Date().toISOString().slice(0, 10);
  return sha256(`${day}|${secret()}|${ip || "unknown"}`).slice(0, 32);
}

/**
 * Fixed-window limit. True when the call is allowed. If the store is down the
 * call is allowed: a limit must not take the site offline.
 */
export async function rateLimit(scope: string, key: string, max: number, windowMs: number): Promise<boolean> {
  const id = `${scope}:${key}`;
  try {
    const now = Date.now();
    const hit = await store.get<{ start: number; n: number }>(COLLECTIONS.rateLimits, id);
    const fresh = !hit || now - hit.data.start > windowMs;
    const next = fresh ? { start: now, n: 1 } : { start: hit.data.start, n: hit.data.n + 1 };
    await store.put(COLLECTIONS.rateLimits, id, next);
    return next.n <= max;
  } catch {
    return true;
  }
}

// ----------------------------------------------------------- form guard

const FORM_MIN_MS = 2500; // nobody fills a form faster than this
const FORM_MAX_MS = 6 * 3_600_000;

/** Rendered into every form as a hidden field; proves when the form was served. */
export function formToken(form: string): string {
  return sign({ form, at: Date.now() }, FORM_MAX_MS);
}

async function turnstileOk(token: string, ip: string): Promise<boolean> {
  const key = process.env.TURNSTILE_SECRET_KEY;
  if (!key) return true; // not configured: honeypot, timing and limits still apply
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret: key, response: token });
    if (ip) body.set("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    return ((await res.json()) as { success?: boolean }).success === true;
  } catch {
    return false;
  }
}

export type GuardResult = { ok: true; ip: string } | { ok: false; silent: boolean; message: string };

/**
 * Every public form passes through this before anything is stored or sent.
 * `silent` means "pretend it worked": that is how bots are answered.
 */
export async function guardForm(form: string, data: FormData, perHour = 5): Promise<GuardResult> {
  // Honeypot: a field people never see. Bots fill it.
  if (String(data.get("company_url") ?? "").trim()) return { ok: false, silent: true, message: "" };

  const tok = verify<{ form: string; at: number }>(String(data.get("ft") ?? ""));
  if (!tok || tok.form !== form)
    return { ok: false, silent: false, message: "This form expired. Please reload the page and try again." };
  if (Date.now() - tok.at < FORM_MIN_MS) return { ok: false, silent: true, message: "" };

  const ip = await clientIp();
  if (!(await turnstileOk(String(data.get("cf-turnstile-response") ?? ""), ip)))
    return { ok: false, silent: false, message: "We could not confirm you are human. Please try again." };

  if (!(await rateLimit(`form:${form}`, ipKey(ip), perHour, 3_600_000)))
    return { ok: false, silent: false, message: "Too many submissions from this network. Please try again later." };

  return { ok: true, ip };
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Trim, collapse whitespace runs and cap length: for single-line fields. */
export const clean = (v: FormDataEntryValue | null, max = 200) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim()
    .slice(0, max);

/** Multi-line free text: keeps newlines, drops other control characters. */
export const cleanText = (v: FormDataEntryValue | null, max = 2000) =>
  String(v ?? "")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ")
    .trim()
    .slice(0, max);

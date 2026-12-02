/**
 * Single-owner admin sign-in.
 *
 * A magic link is emailed to ADMIN_EMAIL and nowhere else. The link opens a
 * page with a button; only pressing it (a POST) spends the token, so mail
 * scanners that prefetch links cannot burn it or sign anyone in.
 */
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { esc, sendEmail, shell } from "@/lib/mail";
import { abs } from "@/lib/research/urls";
import { randomId, sign, verify } from "@/lib/security";
import { store } from "@/lib/store";

const COOKIE = "mn_admin";
const LINK_MS = 15 * 60_000;
const SESSION_MS = 12 * 3_600_000;
const USED = "admin_tokens";

export const adminEmail = () => (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase() || null;

/** Sends the link if and only if `candidate` is the configured owner. Never says which. */
export async function sendMagicLink(candidate: string): Promise<void> {
  const owner = adminEmail();
  if (!owner || candidate.trim().toLowerCase() !== owner) return;
  const token = sign({ k: "admin-link", j: randomId() }, LINK_MS);
  const link = abs(`/admin/verify?t=${encodeURIComponent(token)}`);
  await sendEmail({
    to: owner,
    subject: "munerate admin sign-in",
    text: `Open this link and press Sign in. It works once and expires in 15 minutes.\n\n${link}\n\nIf you did not ask for this, ignore it.`,
    html: shell(
      `<p style="font-size:15px;line-height:1.55">Open this link and press <strong>Sign in</strong>. It works once and expires in 15 minutes.</p>
       <p style="margin:24px 0"><a href="${esc(link)}" style="display:inline-block;padding:12px 20px;background:#0A1B2E;color:#F7F3E9;text-decoration:none;font-size:13px;letter-spacing:.14em;text-transform:uppercase">Open sign-in</a></p>
       <p style="font-size:13px;color:#4a5564">If you did not ask for this, ignore it.</p>`,
    ),
  });
}

/** Spend a link token and start a session. False if forged, expired or already used. */
export async function completeSignIn(token: string): Promise<boolean> {
  const t = verify<{ k: string; j: string }>(token);
  if (!t || t.k !== "admin-link" || !t.j) return false;
  if (await store.get(USED, t.j)) return false;
  await store.put(USED, t.j, { at: Date.now() });
  (await cookies()).set(COOKIE, sign({ k: "admin", sid: randomId() }, SESSION_MS), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
  return true;
}

export async function isAdmin(): Promise<boolean> {
  const s = verify<{ k: string }>((await cookies()).get(COOKIE)?.value);
  return !!s && s.k === "admin";
}

/** Call at the top of every admin page and every admin Server Action. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}

export async function signOut(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

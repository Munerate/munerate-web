/**
 * Compute Credit Watch subscribers. Double opt-in; one-click unsubscribe.
 *
 * A row holds an email address, a status and timestamps. Nothing else: no
 * name, no IP, no source page, no open or click tracking.
 */
import "server-only";
import { esc, sendEmail, shell } from "@/lib/mail";
import { abs } from "@/lib/research/urls";
import { sha256, sign, verify } from "@/lib/security";
import { COLLECTIONS, store } from "@/lib/store";

export interface Subscriber {
  email: string;
  status: "pending" | "confirmed" | "unsubscribed";
  createdAt: number;
  confirmedAt?: number;
  unsubscribedAt?: number;
}

const DAY = 86_400_000;
export const subscriberId = (email: string) => sha256(email.trim().toLowerCase()).slice(0, 40);

const confirmToken = (id: string) => sign({ k: "sub-confirm", s: id }, 7 * DAY);
/** Long-lived on purpose: an unsubscribe link in an old email must still work. */
export const unsubscribeToken = (id: string) => sign({ k: "sub-out", s: id }, 5 * 365 * DAY);

export const unsubscribeUrls = (id: string) => {
  const t = encodeURIComponent(unsubscribeToken(id));
  return { page: abs(`/research/unsubscribe?t=${t}`), oneClick: abs(`/api/unsubscribe?t=${t}`) };
};

/**
 * Start a subscription. Always resolves the same way for the caller, so the
 * form cannot be used to find out whether an address is already subscribed.
 */
export async function requestSubscription(emailRaw: string): Promise<{ ok: boolean }> {
  const email = emailRaw.trim().toLowerCase();
  const id = subscriberId(email);
  const existing = await store.get<Subscriber>(COLLECTIONS.subscribers, id);
  if (existing?.data.status === "confirmed") return { ok: true };

  await store.put<Subscriber>(COLLECTIONS.subscribers, id, {
    email,
    status: "pending",
    createdAt: existing?.data.createdAt ?? Date.now(),
  });

  const link = abs(`/research/subscribe/confirm?t=${encodeURIComponent(confirmToken(id))}`);
  const sent = await sendEmail({
    to: email,
    subject: "Confirm your subscription to Compute Credit Watch",
    text: `Someone asked to subscribe this address to Compute Credit Watch, Munerate's report on how listed AI infrastructure companies finance their buildout.

To confirm, open this link and press Confirm:
${link}

If this wasn't you, ignore this email. You will not be subscribed and will hear nothing further.

Compute Credit Watch is opinion based on public information. It is not investment, legal or tax advice, and not an offer or solicitation.`,
    html: shell(
      `<p style="font-size:15px;line-height:1.55">Someone asked to subscribe this address to <strong>Compute Credit Watch</strong>, Munerate's report on how listed AI infrastructure companies finance their buildout.</p>
       <p style="margin:24px 0"><a href="${esc(link)}" style="display:inline-block;padding:12px 20px;background:#0A1B2E;color:#F7F3E9;text-decoration:none;font-size:13px;letter-spacing:.14em;text-transform:uppercase">Confirm subscription</a></p>
       <p style="font-size:13px;line-height:1.55;color:#4a5564">If this wasn't you, ignore this email. You will not be subscribed and will hear nothing further.</p>
       <p style="font-size:12px;line-height:1.55;color:#4a5564">Compute Credit Watch is opinion based on public information. It is not investment, legal or tax advice, and not an offer or solicitation.</p>`,
    ),
  });
  return { ok: sent.ok };
}

const idFrom = (token: string | null | undefined, kind: string) => {
  const t = verify<{ k: string; s: string }>(token);
  return t && t.k === kind ? t.s : null;
};

export const confirmTokenValid = (token: string | null | undefined) => !!idFrom(token, "sub-confirm");
export const unsubscribeTokenValid = (token: string | null | undefined) => !!idFrom(token, "sub-out");

export async function confirmSubscription(token: string): Promise<boolean> {
  const id = idFrom(token, "sub-confirm");
  if (!id) return false;
  const row = await store.get<Subscriber>(COLLECTIONS.subscribers, id);
  if (!row) return false;
  if (row.data.status !== "confirmed")
    await store.put<Subscriber>(COLLECTIONS.subscribers, id, {
      email: row.data.email,
      status: "confirmed",
      createdAt: row.data.createdAt,
      confirmedAt: Date.now(),
    });
  return true;
}

/** Idempotent. True for any valid token, whether or not the row still exists. */
export async function unsubscribe(token: string): Promise<boolean> {
  const id = idFrom(token, "sub-out");
  if (!id) return false;
  const row = await store.get<Subscriber>(COLLECTIONS.subscribers, id);
  if (row && row.data.status !== "unsubscribed")
    await store.put<Subscriber>(COLLECTIONS.subscribers, id, {
      email: row.data.email,
      status: "unsubscribed",
      createdAt: row.data.createdAt,
      confirmedAt: row.data.confirmedAt,
      unsubscribedAt: Date.now(),
    });
  return true;
}

export async function listSubscribers() {
  return (await store.list<Subscriber>(COLLECTIONS.subscribers, 100_000)).map((d) => ({ id: d.id, ...d.data }));
}

/** Only these ever receive an issue. */
export async function confirmedSubscribers() {
  return (await listSubscribers()).filter((s) => s.status === "confirmed");
}

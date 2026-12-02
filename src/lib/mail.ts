/**
 * Email, via Resend's REST API with plain fetch (no SDK: it is one POST).
 *
 * No address lives in code. The inbox that receives enquiries comes from
 * NOTIFY_EMAIL and the sender from MAIL_FROM. If either is missing in
 * production, sending fails closed rather than falling back to a default.
 *
 * Without RESEND_API_KEY in development, messages are logged, not sent.
 */
import "server-only";

const RESEND_URL = "https://api.resend.com/emails";

export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

export type SendResult = { ok: true } | { ok: false; error: string };

/** Where enquiries are delivered. Null when not configured. */
export function notifyAddress(): string | null {
  return process.env.NOTIFY_EMAIL || process.env.TELE_NOTIFY_EMAIL || null;
}

function fromAddress(): string | null {
  return process.env.MAIL_FROM || process.env.TELE_FROM_EMAIL || null;
}

export async function sendEmail(mail: Email): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  const from = fromAddress();
  const dev = process.env.NODE_ENV !== "production";

  if (!key || !from) {
    if (dev) {
      console.log(`[mail] not configured — would send "${mail.subject}"\n${mail.text}`);
      return { ok: true };
    }
    console.error("[mail] RESEND_API_KEY and MAIL_FROM must both be set.");
    return { ok: false, error: "mail not configured" };
  }

  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [mail.to],
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
        ...(mail.headers ? { headers: mail.headers } : {}),
      }),
    });
    if (!res.ok) {
      console.error(`[mail] Resend ${res.status}: ${await res.text()}`);
      return { ok: false, error: `Resend ${res.status}` };
    }
    return { ok: true };
  } catch (e) {
    console.error("[mail] request failed:", e);
    return { ok: false, error: "network" };
  }
}

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Branded shell: navy on cream, type only, no images, no tracking. */
export function shell(bodyHtml: string, footerHtml = ""): string {
  return `<div style="background:#F7F3E9;padding:32px 16px;font-family:'Space Grotesk',ui-sans-serif,system-ui,sans-serif;color:#0A1B2E">
  <div style="max-width:600px;margin:0 auto">
    <p style="font-weight:700;font-size:22px;letter-spacing:-0.045em;margin:0 0 24px">munerate</p>
    ${bodyHtml}
    <p style="font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#5b6675;margin-top:32px">munerate — finance for intelligence</p>
    ${footerHtml}
  </div>
</div>`;
}

/** A two-column table of labelled values, for notification emails. */
export function table(rows: Array<[string, string]>): string {
  return `<table style="border-collapse:collapse;width:100%;font-size:14px">${rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#5b6675;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;white-space:pre-wrap">${esc(v || "—")}</td></tr>`,
    )
    .join("")}</table>`;
}

"use server";

import { notifyAddress, sendEmail, shell, table } from "@/lib/mail";
import { EMAIL_RE, clean, cleanText, guardForm, randomId } from "@/lib/security";
import { COLLECTIONS, store } from "@/lib/store";
import type { FormResult } from "@/lib/subscribers/actions";
import type { Correction } from "./types";

/** A correction is stored first, then emailed. It is never lost to a mail failure. */
export async function submitCorrection(_prev: FormResult, data: FormData): Promise<FormResult> {
  const done: FormResult = {
    status: "success",
    message: "Thank you. We review every correction against the cited sources and update the page if it is wrong.",
  };
  const guard = await guardForm("corrections", data);
  if (!guard.ok) return guard.silent ? done : { status: "error", message: guard.message };

  const page = clean(data.get("page"), 300);
  const detail = cleanText(data.get("detail"), 3000);
  const source = clean(data.get("source"), 500);
  const email = clean(data.get("email"), 254).toLowerCase();

  if (detail.length < 15) return { status: "error", message: "Please describe what is wrong and what it should say." };
  if (email && !EMAIL_RE.test(email)) return { status: "error", message: "That email address does not look right." };

  const row: Correction = { page, detail, source, email, at: Date.now(), emailed: false };
  const id = `${row.at}-${randomId(4)}`;
  try {
    await store.put(COLLECTIONS.corrections, id, row);
  } catch (e) {
    console.error("[corrections] store failed:", e);
    return { status: "error", message: "We could not record this right now. Please try again later." };
  }

  const to = notifyAddress();
  if (to) {
    const rows: Array<[string, string]> = [
      ["Page", page],
      ["What is wrong", detail],
      ["Source offered", source],
      ["Reply to", email],
    ];
    const sent = await sendEmail({
      to,
      subject: "Compute Credit Watch: correction received",
      text: rows.map(([k, v]) => `${k}: ${v || "—"}`).join("\n"),
      html: shell(`<h1 style="font-size:16px;letter-spacing:.18em;text-transform:uppercase;font-weight:500">Correction received</h1>${table(rows)}`),
      ...(email ? { replyTo: email } : {}),
    });
    if (sent.ok) await store.put(COLLECTIONS.corrections, id, { ...row, emailed: true }).catch(() => undefined);
  }
  return done;
}

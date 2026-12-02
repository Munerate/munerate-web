"use server";

import { ASSET_TYPES, TIMELINES, audienceBySlug, type Audience } from "@/content/site";
import type { FormState } from "@/components/forms/formState";
import { esc, notifyAddress, sendEmail, shell, table, type Email } from "@/lib/mail";
import { EMAIL_RE, clean, cleanText, guardForm, randomId } from "@/lib/security";
import { COLLECTIONS, store } from "@/lib/store";
import type { Submission } from "@/lib/submissions";

const UNAVAILABLE =
  "We could not take your request just now. Nothing was sent. Please try again in a few minutes.";

/**
 * One action for every audience form. Order matters: guard, validate, store,
 * then email (the inbox first, then a receipt to the sender). A request counts as received only once it is stored, so a mail
 * outage never loses an enquiry and a store outage never pretends success.
 */
export async function submitAccess(_prev: FormState, data: FormData): Promise<FormState> {
  const audience = audienceBySlug(clean(data.get("kind"), 40));
  if (!audience) return { status: "error", message: "Unknown form. Please reload the page." };

  const guard = await guardForm(`access:${audience.slug}`, data);
  if (!guard.ok) {
    if (guard.silent) return { status: "success", bookingUrl: null };
    return { status: "error", message: guard.message };
  }

  const sub: Submission = {
    kind: audience.slug,
    name: clean(data.get("name"), 120),
    email: clean(data.get("email"), 200).toLowerCase(),
    firm: clean(data.get("firm"), 160),
    title: clean(data.get("title"), 120),
    assetType: clean(data.get("assetType"), 80),
    size: clean(data.get("size"), 80),
    timeline: clean(data.get("timeline"), 80),
    notes: cleanText(data.get("notes"), 2000),
    at: Date.now(),
    emailed: false,
  };

  const fieldErrors: Record<string, string> = {};
  if (!sub.name) fieldErrors.name = "Your name is required.";
  if (!EMAIL_RE.test(sub.email)) fieldErrors.email = "A valid work email is required.";
  if (!sub.firm) fieldErrors.firm = `${audience.firmLabel} is required.`;
  if (!sub.title) fieldErrors.title = "Your role is required.";
  if (!(ASSET_TYPES as readonly string[]).includes(sub.assetType)) fieldErrors.assetType = "Choose the closest option.";
  if (!audience.sizeOptions.includes(sub.size)) fieldErrors.size = "Choose the closest option.";
  if (!(TIMELINES as readonly string[]).includes(sub.timeline)) fieldErrors.timeline = "Choose the closest option.";
  if (data.get("consent") !== "on") fieldErrors.consent = "Please confirm so we can reply to you.";
  if (Object.keys(fieldErrors).length > 0)
    return { status: "error", message: "Please check the highlighted fields.", fieldErrors };

  const id = `${sub.at}-${randomId(6)}`;
  try {
    await store.put(COLLECTIONS.submissions, id, sub);
  } catch (e) {
    console.error("[access] could not store submission:", e instanceof Error ? e.message : e);
    return { status: "error", message: UNAVAILABLE };
  }

  // The inbox comes from the environment. With none configured the request
  // is still stored and shows in the admin area.
  const to = notifyAddress();
  if (to) {
    const rows: Array<[string, string]> = [
      ["Audience", audience.who],
      ["Request", audience.cta],
      ["Name", sub.name],
      ["Role", sub.title],
      [audience.firmLabel, sub.firm],
      ["Email", sub.email],
      [audience.assetLabel, sub.assetType],
      [audience.sizeLabel, sub.size],
      ["Timeline", sub.timeline],
      ["Notes", sub.notes],
      ["Received", new Date(sub.at).toISOString()],
    ];
    const sent = await sendEmail({
      to,
      replyTo: sub.email,
      subject: `[${audience.slug}] ${audience.cta} — ${sub.firm} · ${sub.size} · ${sub.timeline}`,
      text: rows.map(([k, v]) => `${k}: ${v || "—"}`).join("\n"),
      html: shell(
        `<h1 style="font-size:15px;letter-spacing:.18em;text-transform:uppercase;font-weight:500;margin:0 0 16px">${esc(audience.cta)}</h1>${table(rows)}`,
      ),
    });
    if (sent.ok) await store.put(COLLECTIONS.submissions, id, { ...sub, emailed: true }).catch(() => undefined);
  } else {
    console.error("[access] NOTIFY_EMAIL is not set: the request is stored but nobody was emailed.");
  }

  const bookingUrl = process.env.BOOKING_URL || null;

  // Acknowledge to the sender. Best-effort: the request is already stored.
  const ack = await sendEmail(acknowledgement(sub.email, audience, bookingUrl));
  if (!ack.ok) console.error(`[access] acknowledgement not sent for submission ${id}: ${ack.error}`);

  return { status: "success", bookingUrl };
}

/**
 * The receipt sent to whoever filled in a form. It repeats nothing they
 * typed (name, firm, notes), so the form cannot be used to deliver someone
 * else's words to a third party's inbox under our name.
 */
function acknowledgement(to: string, audience: Audience, bookingUrl: string | null): Email {
  const request = audience.cta.toLowerCase();
  const p = 'style="font-size:15px;line-height:1.55"';
  return {
    to,
    subject: "munerate: we received your request",
    text: [
      "Hello,",
      `We received your request (${request}).`,
      `${audience.next} We will write to you at this address.`,
      ...(bookingUrl ? [`If you would like to pick a time to talk now, you can book one here:\n${bookingUrl}`] : []),
      "If you did not send this request, ignore this email and you will hear nothing further.",
      "munerate\nFinance for intelligence",
    ].join("\n\n"),
    html: shell(
      `<p ${p}>Hello,</p>
       <p ${p}>We received your request (${esc(request)}).</p>
       <p ${p}>${esc(audience.next)} We will write to you at this address.</p>
       ${
         bookingUrl
           ? `<p ${p}>If you would like to pick a time to talk now, you can book one here.</p>
       <p style="margin:24px 0"><a href="${esc(bookingUrl)}" style="display:inline-block;padding:12px 20px;background:#0A1B2E;color:#F7F3E9;text-decoration:none;font-size:13px;letter-spacing:.14em;text-transform:uppercase">Book a time</a></p>`
           : ""
       }
       <p style="font-size:13px;line-height:1.55;color:#4a5564">If you did not send this request, ignore this email and you will hear nothing further.</p>`,
    ),
  };
}

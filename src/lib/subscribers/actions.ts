"use server";

import { EMAIL_RE, clean, formToken, guardForm } from "@/lib/security";
import { StoreUnavailable } from "@/lib/store";
import { confirmSubscription, requestSubscription, unsubscribe } from "./index";

export interface FormResult {
  status: "idle" | "success" | "error";
  message?: string;
}

/** Issued on mount by client forms, so pages that carry a form can stay static. */
export async function issueFormToken(form: "subscribe" | "corrections"): Promise<string> {
  return formToken(form);
}

export async function subscribeAction(_prev: FormResult, data: FormData): Promise<FormResult> {
  const sent: FormResult = {
    status: "success",
    message: "Check your inbox. We have sent a link to confirm your subscription; nothing is sent until you confirm.",
  };
  const guard = await guardForm("subscribe", data);
  if (!guard.ok) return guard.silent ? sent : { status: "error", message: guard.message };

  const email = clean(data.get("email"), 254).toLowerCase();
  if (!EMAIL_RE.test(email)) return { status: "error", message: "Please enter a valid email address." };

  try {
    const res = await requestSubscription(email);
    if (!res.ok) return { status: "error", message: "We could not send the confirmation email. Please try again later." };
    return sent;
  } catch (e) {
    if (!(e instanceof StoreUnavailable)) console.error("[subscribe] failed:", e);
    return { status: "error", message: "Subscriptions are not available right now. Please try again later." };
  }
}

export async function confirmAction(_prev: FormResult, data: FormData): Promise<FormResult> {
  try {
    const ok = await confirmSubscription(String(data.get("t") ?? ""));
    return ok
      ? { status: "success", message: "You are subscribed. The next issue will arrive at this address." }
      : { status: "error", message: "This confirmation link is invalid or has expired. Please subscribe again." };
  } catch {
    return { status: "error", message: "We could not confirm your subscription right now. Please try again later." };
  }
}

export async function unsubscribeAction(_prev: FormResult, data: FormData): Promise<FormResult> {
  try {
    const ok = await unsubscribe(String(data.get("t") ?? ""));
    return ok
      ? { status: "success", message: "You are unsubscribed. You will receive no further issues." }
      : { status: "error", message: "This unsubscribe link is invalid. Use the link in the most recent issue." };
  } catch {
    return { status: "error", message: "We could not process this right now. Please try again later." };
  }
}

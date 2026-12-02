"use server";

/**
 * Every admin mutation. Each one re-checks the session itself: a Server
 * Action is a public endpoint, whatever page rendered the form.
 *
 * The two actions that put anything in front of the public are here and
 * nowhere else: approveDraft (publishes a company page) and sendIssue
 * (emails confirmed subscribers). The pipeline cannot reach either.
 */
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { sendEmail } from "@/lib/mail";
import { getDraft, getIssue, getPage, listIssues, listPages, putDraft, putIssue, putPage } from "@/lib/research/data";
import { diffCompany } from "@/lib/research/diff";
import { renderIssue } from "@/lib/research/issue-email";
import { runPipeline } from "@/lib/research/pipeline/run";
import { RESEARCH_TAG } from "@/lib/research/public";
import { scoreCompany } from "@/lib/research/score";
import type { Issue, IssueItem } from "@/lib/research/types";
import { normalise, validate } from "@/lib/research/validate";
import { companyBySlug } from "@/lib/research/watchlist";
import { clean, cleanText, clientIp, ipKey, rateLimit } from "@/lib/security";
import { confirmedSubscribers, unsubscribeUrls } from "@/lib/subscribers";
import { completeSignIn, requireAdmin, sendMagicLink, signOut } from "./session";

const refresh = () => {
  revalidateTag(RESEARCH_TAG);
  revalidatePath("/research", "layout");
  revalidatePath("/");
};

// --------------------------------------------------------------- sign-in

export async function requestLinkAction(data: FormData): Promise<void> {
  const ip = ipKey(await clientIp());
  // Per network and overall, so the owner's inbox cannot be flooded.
  const allowed = (await rateLimit("admin-link", ip, 5, 3_600_000)) && (await rateLimit("admin-link", "all", 12, 3_600_000));
  if (allowed) {
    try {
      await sendMagicLink(clean(data.get("email"), 254));
    } catch (e) {
      console.error("[admin] link failed:", e);
    }
  }
  // The same answer whatever was typed.
  redirect("/admin/login?sent=1");
}

export async function signInAction(data: FormData): Promise<void> {
  let ok = false;
  try {
    ok = await completeSignIn(String(data.get("t") ?? ""));
  } catch (e) {
    console.error("[admin] sign-in failed:", e);
  }
  redirect(ok ? "/admin" : "/admin/login?expired=1");
}

export async function signOutAction(): Promise<void> {
  await signOut();
  redirect("/admin/login");
}

// ----------------------------------------------------------------- queue

export async function runNowAction(data: FormData): Promise<void> {
  await requireAdmin();
  const only = clean(data.get("slug"), 60);
  const run = await runPipeline({ trigger: "manual", only: only && companyBySlug(only) ? only : undefined });
  revalidatePath("/admin", "layout");
  redirect(`/admin?run=${encodeURIComponent(run.runId)}`);
}

/** Replace a pending draft's content with edited JSON. Re-validated and re-scored; never trusted. */
export async function saveDraftAction(data: FormData): Promise<void> {
  await requireAdmin();
  const id = clean(data.get("id"), 120);
  const draft = await getDraft(id);
  if (!draft || draft.status !== "pending") redirect("/admin/queue");
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(data.get("json") ?? ""));
  } catch {
    redirect(`/admin/queue/${encodeURIComponent(id)}?error=json`);
  }
  const checked = validate(normalise(parsed));
  if (!checked.usable) redirect(`/admin/queue/${encodeURIComponent(id)}?error=unusable`);
  const score = scoreCompany(checked.data);
  const published = await getPage(draft.slug);
  await putDraft({
    ...draft,
    data: checked.data,
    score,
    issues: [{ level: "warning", where: "draft", message: "Edited by hand after extraction." }, ...checked.issues],
    diff: diffCompany(published, { data: checked.data, score }),
  });
  revalidatePath("/admin", "layout");
  redirect(`/admin/queue/${encodeURIComponent(id)}?saved=1`);
}

/** Publish. The only way a company page reaches the public site. */
export async function approveDraftAction(data: FormData): Promise<void> {
  await requireAdmin();
  const id = clean(data.get("id"), 120);
  const draft = await getDraft(id);
  if (!draft || draft.status !== "pending" || !companyBySlug(draft.slug)) redirect("/admin/queue");
  if (data.get("confirm") !== "yes") redirect(`/admin/queue/${encodeURIComponent(id)}?error=confirm`);

  // Validate and score again at the moment of publishing: what goes out is
  // what the rules and the method produce now, not what was stored earlier.
  const checked = validate(draft.data);
  if (!checked.usable) redirect(`/admin/queue/${encodeURIComponent(id)}?error=unusable`);
  const score = scoreCompany(checked.data);
  const published = await getPage(draft.slug);
  const now = Date.now();
  await putPage({
    slug: draft.slug,
    data: checked.data,
    score,
    approvedAt: now,
    draftId: id,
    changes: diffCompany(published, { data: checked.data, score }),
  });
  await putDraft({ ...draft, data: checked.data, score, status: "approved", decidedAt: now });
  refresh();
  revalidatePath("/admin", "layout");
  redirect("/admin/queue?approved=1");
}

export async function rejectDraftAction(data: FormData): Promise<void> {
  await requireAdmin();
  const draft = await getDraft(clean(data.get("id"), 120));
  if (draft && draft.status === "pending") await putDraft({ ...draft, status: "rejected", decidedAt: Date.now() });
  revalidatePath("/admin", "layout");
  redirect("/admin/queue");
}

// ---------------------------------------------------------------- issues

/** Start an issue from every page approved since the last one was sent. */
export async function composeIssueAction(): Promise<void> {
  await requireAdmin();
  const issues = await listIssues();
  const open = issues.find((i) => i.status !== "sent");
  if (open) redirect(`/admin/issues/${open.n}`);
  const lastSent = Math.max(0, ...issues.filter((i) => i.status === "sent").map((i) => i.sentAt ?? 0));
  const items: IssueItem[] = (await listPages())
    .filter((p) => p.approvedAt > lastSent)
    .sort((a, b) => b.approvedAt - a.approvedAt)
    .map((p) => ({ slug: p.slug, name: companyBySlug(p.slug)?.name ?? p.slug, changes: p.changes }));
  const n = Math.max(0, ...issues.map((i) => i.n)) + 1;
  await putIssue({ n, subject: "", intro: "", items, status: "draft", createdAt: Date.now(), sentTo: [] });
  revalidatePath("/admin", "layout");
  redirect(`/admin/issues/${n}`);
}

export async function saveIssueAction(data: FormData): Promise<void> {
  await requireAdmin();
  const n = Number(data.get("n"));
  const issue = await getIssue(n);
  if (!issue || issue.status !== "draft") redirect("/admin/issues");
  const keep = new Set(data.getAll("item").map(String));
  await putIssue({
    ...issue,
    subject: clean(data.get("subject"), 140),
    intro: cleanText(data.get("intro"), 4000),
    items: issue.items.filter((i) => keep.has(i.slug)),
  });
  revalidatePath("/admin", "layout");
  redirect(`/admin/issues/${n}?saved=1`);
}

export async function deleteIssueAction(data: FormData): Promise<void> {
  await requireAdmin();
  const issue = await getIssue(Number(data.get("n")));
  if (issue && issue.status === "draft") {
    const { store, COLLECTIONS } = await import("@/lib/store");
    await store.remove(COLLECTIONS.researchIssues, String(issue.n));
  }
  revalidatePath("/admin", "layout");
  redirect("/admin/issues");
}

const BATCH = 40;

/**
 * Send, or continue sending, an issue. Two explicit confirmations are
 * required: the tick box and the typed issue number. Sends in batches and
 * records each recipient, so a timeout can be resumed without duplicates.
 * Recipients are read at send time and are confirmed subscribers only.
 */
export async function sendIssueAction(data: FormData): Promise<void> {
  await requireAdmin();
  const n = Number(data.get("n"));
  const issue = await getIssue(n);
  if (!issue || issue.status === "sent") redirect("/admin/issues");
  const back = `/admin/issues/${n}`;
  if (issue.status === "draft") {
    if (data.get("confirm") !== "yes" || clean(data.get("typed"), 20) !== `SEND ${n}`) redirect(`${back}?error=confirm`);
    if (!issue.subject || !issue.items.length) redirect(`${back}?error=empty`);
  }

  const current: Issue = { ...issue, status: "sending", sentAt: issue.sentAt ?? Date.now() };
  await putIssue(current);

  const done = new Set(current.sentTo);
  const todo = (await confirmedSubscribers()).filter((s) => !done.has(s.id)).slice(0, BATCH);
  let failed = 0;
  for (const s of todo) {
    const urls = unsubscribeUrls(s.id);
    const mail = renderIssue(current, urls);
    const res = await sendEmail({
      to: s.email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      headers: {
        "List-Unsubscribe": `<${urls.oneClick}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });
    if (res.ok) done.add(s.id);
    else failed++;
  }
  current.sentTo = [...done];
  const remaining = (await confirmedSubscribers()).filter((s) => !done.has(s.id)).length;
  if (remaining === 0) current.status = "sent";
  await putIssue(current);
  if (current.status === "sent") refresh();
  revalidatePath("/admin", "layout");
  redirect(`${back}?batch=${todo.length - failed}&failed=${failed}&remaining=${remaining}`);
}

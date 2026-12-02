/**
 * Renders an issue exactly as it is sent. The admin preview and the send
 * path both call this, so what is approved is what goes out.
 */
import "server-only";
import { esc, shell } from "@/lib/mail";
import { disclosureHtml, disclosureText, formatDate } from "./disclosure";
import type { Issue } from "./types";
import { abs } from "./urls";

export interface RenderedIssue {
  subject: string;
  html: string;
  text: string;
}

/** `unsub` is per recipient; the preview passes a placeholder. */
export function renderIssue(issue: Issue, unsub: { page: string }): RenderedIssue {
  const when = issue.sentAt ?? Date.now();
  const corrections = abs("/research/corrections");
  const archive = abs(`/research/issues/${issue.n}`);

  const itemsHtml = issue.items
    .map(
      (it) => `<h2 style="font-size:17px;margin:28px 0 8px">${esc(it.name)}</h2>
<ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.55">${it.changes.map((c) => `<li style="margin-bottom:4px">${esc(c)}</li>`).join("")}</ul>
<p style="font-size:13px;margin:8px 0 0"><a href="${abs(`/research/${it.slug}`)}" style="color:#0a6e63">Full page with sources</a></p>`,
    )
    .join("\n");

  const html = shell(
    `<p style="font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#4a5564;margin:0 0 6px">Compute Credit Watch · Issue ${issue.n} · ${formatDate(when)}</p>
<h1 style="font-size:22px;line-height:1.2;margin:0 0 16px">${esc(issue.subject)}</h1>
${issue.intro ? `<p style="font-size:15px;line-height:1.6;white-space:pre-wrap">${esc(issue.intro)}</p>` : ""}
${itemsHtml}
<p style="font-size:13px;margin-top:28px">Every figure on the linked pages is cited to its source, with the date. <a href="${archive}" style="color:#0a6e63">Read this issue on the web</a>.</p>
${disclosureHtml(when, corrections)}`,
    `<p style="font-size:12px;color:#4a5564;margin-top:16px">You are receiving this because you confirmed a subscription to Compute Credit Watch. <a href="${esc(unsub.page)}" style="color:#0a6e63">Unsubscribe</a>.</p>`,
  );

  const text = [
    `COMPUTE CREDIT WATCH · Issue ${issue.n} · ${formatDate(when)}`,
    issue.subject,
    issue.intro,
    ...issue.items.map(
      (it) => `${it.name}\n${it.changes.map((c) => `- ${c}`).join("\n")}\nFull page with sources: ${abs(`/research/${it.slug}`)}`,
    ),
    `Read this issue on the web: ${archive}`,
    "—",
    disclosureText(when, corrections),
    `You are receiving this because you confirmed a subscription to Compute Credit Watch. Unsubscribe: ${unsub.page}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return { subject: `Compute Credit Watch ${issue.n}: ${issue.subject}`, html, text };
}

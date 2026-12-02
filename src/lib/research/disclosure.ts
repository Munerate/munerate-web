/**
 * The standing disclosure. One source for every research page and every
 * email, so the wording cannot drift between them. Pure: no I/O.
 */
export const DISCLOSURE: readonly string[] = [
  "Compute Credit Watch is Munerate's opinion, based only on public information: company filings, earnings materials, bond and loan terms, rating agency publications and credible news.",
  "It is not investment, legal or tax advice. It is not an offer or solicitation to buy or sell any security or other financial product, and it makes no recommendation to buy, sell or hold anything.",
  "Munerate has a commercial interest in distributed compute: we are building a financial rail for machine financing and an open-source inference network. We are sceptical of the centralised buildout this report examines. Read it knowing that.",
  "The Munerate score is an opinion expressed as arithmetic. It is not a credit rating, and Munerate is not a credit rating agency.",
  "The data may be wrong, incomplete or out of date. Check the cited sources before relying on anything here.",
];

export const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Plain-text form, for the text part of emails. */
export function disclosureText(updatedAt: number, correctionsUrl: string): string {
  return [
    ...DISCLOSURE,
    `Last updated ${formatDate(updatedAt)}.`,
    `Found an error? Tell us: ${correctionsUrl}`,
  ].join("\n\n");
}

/** HTML form, for emails (inline styles only). */
export function disclosureHtml(updatedAt: number, correctionsUrl: string): string {
  const p = (s: string) => `<p style="margin:0 0 10px">${s}</p>`;
  return `<div style="margin-top:28px;padding:16px;border:1px solid #c9ccd0;font-size:12px;line-height:1.55;color:#4a5564">
${DISCLOSURE.map(p).join("\n")}
${p(`Last updated ${formatDate(updatedAt)}.`)}
<p style="margin:0">Found an error? <a href="${correctionsUrl}" style="color:#0a6e63">Send a correction</a>.</p>
</div>`;
}

/**
 * The two model steps: gather, then extract.
 *
 *   gather   web search and fetch for public material EDGAR does not carry
 *            (earnings, bond and loan terms, rating actions, credible news).
 *            Free text out: notes with links, dates and verbatim quotes.
 *   extract  no tools; filings and notes in, strict JSON out.
 *
 * They are separate requests because the second must be a closed-book read
 * of the material in front of it. The model never computes the score.
 */
import "server-only";
import { DEBT_TYPES, METRIC_KEYS, type PublishedPage } from "../types";
import type { Company } from "../watchlist";
import { callClaude, type Usage } from "./claude";

const RULES = `You are preparing source material for Compute Credit Watch, a report by Munerate on how listed AI infrastructure companies finance their buildout. A human editor reviews everything before it is published; your job is to give them accurate, fully sourced material.

Who reads the published page: credit investors and analysts, who will check the sources. A single unsupported or wrong figure costs the report its credibility, so a shorter draft with every claim supported is better than a fuller one with any claim that is not.

Rules, with the reason for each:
- Public information only: company filings, earnings releases and transcripts, bond and loan documents, rating agency publications, and established news organisations. No forums, social media, blogs or paywalled analyst notes, because readers must be able to check each source.
- Every figure and every sentence needs a source: the link, the date the source itself was published, and the passage that supports it, copied word for word. If you cannot quote a passage that supports a claim, leave the claim out. If a figure is not disclosed, record it as null; do not estimate, derive from memory or fill gaps.
- Write about companies, instruments, disclosures, assumptions and rating methods. Do not name or characterise any individual (executives, analysts, journalists), because the report critiques methods and assumptions, not people.
- No recommendations and nothing about expected returns, price targets or whether anything is worth buying, selling or holding. The report is opinion on public disclosures, not advice.
- Do not state as fact anything the sources present as a forecast, an estimate or an allegation; say who said it and that it is a forecast.
- Plain, exact sentences. One claim per sentence where you can.`;

// --------------------------------------------------------------- gather

export interface FilingInput {
  form: string;
  date: string;
  url: string;
  title: string;
  text: string;
  excerpted: boolean;
}

export async function gather(
  company: Company,
  filings: FilingInput[],
  maxSearches: number,
  usage: Usage,
  deadline: number,
): Promise<string> {
  const today = new Date().toISOString().slice(0, 10);
  const have = filings.length
    ? filings.map((f) => `- ${f.title}: ${f.url}`).join("\n")
    : "(none new this run)";
  const { text } = await callClaude({
    system: RULES,
    effort: "high",
    maxTokens: 12_000,
    usage,
    deadline,
    tools: [
      { type: "web_search_20260209", name: "web_search", max_uses: maxSearches },
      { type: "web_fetch_20260209", name: "web_fetch", max_uses: maxSearches },
    ],
    messages: [
      {
        role: "user",
        content: `Today is ${today}. Company: ${company.name} (ticker ${company.ticker}).

We already have these SEC filings and will read them separately, so do not spend searches on them:
${have}

Search for public material from the last twelve months that the filings above may not carry:
1. New debt: bond issues, term loans, delayed-draw facilities, asset-backed or GPU-backed financing, private credit deals, vendor financing. Size, rate or spread, maturity, security, lenders where disclosed.
2. Rating actions and published ratings from the rating agencies: rating, outlook, date, what was rated, and the reasons the agency published.
3. Customer concentration and large contracts: who the largest customers are and what share of revenue or backlog they represent.
4. Depreciation: the useful life assumed for servers, GPUs and network equipment, and any change to it.
5. Capital expenditure plans and how the company says it will fund them.

Reply with notes for an editor, grouped under those five headings. For each item give: the claim in one sentence; the source link; the date the source was published (YYYY-MM-DD); and the supporting passage copied word for word in quotation marks. Leave out anything you could not open and quote. If you find nothing for a heading, say so in one line.`,
      },
    ],
  });
  return text;
}

// -------------------------------------------------------------- extract

const citation = {
  type: "object",
  additionalProperties: false,
  required: ["url", "title", "date", "quote"],
  properties: {
    url: { type: "string", description: "https link to the source" },
    title: { type: "string", description: "Short label, e.g. 'Form 10-Q, filed 2026-10-30'" },
    date: { type: "string", description: "Date the source was published, YYYY-MM-DD" },
    quote: { type: "string", description: "The supporting passage, copied word for word from the material provided" },
  },
};
const cites = { type: "array", items: citation };
const statements = {
  type: "array",
  items: {
    type: "object",
    additionalProperties: false,
    required: ["text", "cites"],
    properties: { text: { type: "string", description: "One or two sentences" }, cites },
  },
};
const nullable = (t: string) => ({ anyOf: [{ type: t }, { type: "null" }] });

const METRIC_HELP: Record<(typeof METRIC_KEYS)[number], string> = {
  totalDebtUsdM: "Total debt including current portion and finance leases, USD millions, at the balance-sheet date",
  cashUsdM: "Cash and cash equivalents (not restricted cash, not investments), USD millions",
  ebitdaTtmUsdM:
    "EBITDA for the trailing twelve months, USD millions: operating income plus depreciation and amortisation as reported. Use a company-reported adjusted figure only if nothing else is disclosed, and say so in the quote's context",
  interestExpenseTtmUsdM: "Interest expense for the trailing twelve months, USD millions",
  operatingCashFlowTtmUsdM: "Net cash provided by operating activities, trailing twelve months, USD millions",
  capexTtmUsdM: "Purchases of property and equipment, trailing twelve months, USD millions, as a positive number",
  debtDueWithin24mUsdM: "Principal of debt maturing within 24 months of the balance-sheet date, USD millions",
  contractedBacklogUsdM: "Remaining performance obligations or disclosed contracted backlog, USD millions",
  topCustomerRevenuePct:
    "Revenue from the largest disclosed customer as a percentage of total revenue, 0-100. If the company states no customer exceeded its reporting threshold, give the threshold",
  serverUsefulLifeYears: "Stated useful life of servers (or of servers and network equipment), in years",
};

export const EXTRACT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["asOf", "summary", "debt", "maturities", "concentration", "depreciation", "ratingsView", "ratings", "metrics"],
  properties: {
    asOf: { type: "string", description: "Balance-sheet date the figures refer to, YYYY-MM-DD" },
    summary: { ...statements, description: "Three to six sentences: how the buildout is financed" },
    debt: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "type", "principalUsdM", "rate", "maturity", "secured", "floating", "notes", "cites"],
        properties: {
          name: { type: "string" },
          type: { type: "string", enum: [...DEBT_TYPES] },
          principalUsdM: { ...nullable("number"), description: "Outstanding principal, USD millions" },
          rate: { ...nullable("string"), description: "As stated, e.g. 'SOFR + 4.00%' or '9.25% fixed'" },
          maturity: { ...nullable("string"), description: "Final maturity, YYYY-MM-DD or YYYY" },
          secured: nullable("boolean"),
          floating: nullable("boolean"),
          notes: { type: "string", description: "Security, covenants or conditions, briefly. Empty if none" },
          cites,
        },
      },
    },
    maturities: { ...statements, description: "When the debt falls due and how that compares with cash and cash flow" },
    concentration: { ...statements, description: "Customer and counterparty concentration" },
    depreciation: { ...statements, description: "Useful-life assumptions for servers and chips, and any change" },
    ratingsView: {
      ...statements,
      description:
        "What the published rating rationales rest on, stated factually from the agencies' own publications. About methods and assumptions only",
    },
    ratings: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["agency", "rating", "outlook", "subject", "date", "cites"],
        properties: {
          agency: { type: "string" },
          rating: { type: "string" },
          outlook: nullable("string"),
          subject: { type: "string", description: "Issuer, or the named instrument" },
          date: { type: "string", description: "Date of the rating action, YYYY-MM-DD" },
          cites,
        },
      },
    },
    metrics: {
      type: "object",
      additionalProperties: false,
      required: [...METRIC_KEYS],
      properties: Object.fromEntries(
        METRIC_KEYS.map((k) => [
          k,
          {
            type: "object",
            additionalProperties: false,
            required: ["value", "cites"],
            description: METRIC_HELP[k],
            properties: { value: nullable("number"), cites },
          },
        ]),
      ),
    },
  },
} as const;

export async function extract(
  company: Company,
  filings: FilingInput[],
  notes: string,
  previous: PublishedPage | null,
  usage: Usage,
  deadline: number,
): Promise<unknown> {
  const docs = filings
    .map(
      (f) =>
        `<filing form="${f.form}" published="${f.date}" url="${f.url}"${f.excerpted ? ' excerpted="true"' : ""}>\n${f.text}\n</filing>`,
    )
    .join("\n\n");
  const prev = previous
    ? `<published_page approved="${new Date(previous.approvedAt).toISOString().slice(0, 10)}">\n${JSON.stringify(previous.data)}\n</published_page>\n\n`
    : "";
  const { text } = await callClaude({
    system: RULES,
    effort: "high",
    maxTokens: 16_000,
    usage,
    deadline,
    jsonSchema: EXTRACT_SCHEMA as unknown as Record<string, unknown>,
    messages: [
      {
        role: "user",
        content: `${docs}

<research_notes>
${notes || "(none)"}
</research_notes>

${prev}Company: ${company.name} (ticker ${company.ticker}).

Build the structured record for this company from the material above and nothing else. This is a closed-book task: if a figure or fact is not in the filings or the research notes above, it is null or absent.

- Every quote must be copied word for word from the material above, and its link and date must be those of the document it came from (for a filing, the url and published attributes on its tag).
- Filings marked excerpted="true" are partial. If the passage you need is not in the excerpt, record the figure as null instead of inferring it.
- Trailing-twelve-month figures: use them where the filings give them or where they can be read directly from the stated periods; cite each period you used. If it would take more than adding stated figures, record null.
- A published page from an earlier review is included when one exists. Carry forward an item from it only if you keep its citation and nothing above supersedes it. Prefer newer sources.
- Commentary is one or two sentences per statement, each with its own citation. Describe what the disclosures say. Where the report's reading of a rating method is given, state what the agency's own publication says the rating rests on; do not characterise the agency or anyone at it.`,
      },
    ],
  });
  return JSON.parse(text) as unknown;
}

/**
 * Site map and audiences. Navigation, the footer and the access forms all
 * read from here, so a page is added or renamed in one place.
 */

export const NAV = [
  { href: "/compute", label: "Compute" },
  { href: "/inference-pools", label: "Inference Pools" },
  { href: "/physical-ai", label: "Physical AI" },
  { href: "/data", label: "Data" },
  { href: "/research", label: "Research" },
  { href: "/company", label: "Company" },
] as const;

export const FOOTER = [
  {
    title: "Asset classes",
    links: [
      { href: "/compute", label: "Compute" },
      { href: "/inference-pools", label: "Inference Pools" },
      { href: "/physical-ai", label: "Physical AI" },
    ],
  },
  {
    title: "How it works",
    links: [
      { href: "/data", label: "Data" },
      { href: "/security", label: "Privacy and security" },
      { href: "/how-the-money-flows", label: "How the money flows" },
      { href: "/research", label: "Compute Credit Watch" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/company", label: "Company" },
      { href: "/access", label: "Contact" },
      { href: "/legal/disclaimer", label: "Disclaimer" },
      { href: "/legal/terms", label: "Terms" },
      { href: "/legal/privacy", label: "Privacy" },
    ],
  },
] as const;

export const PODTORRENT_URL = "https://podtorrent.com";

/** What is and is not live. One vocabulary, used by every status label. */
export const STATUS = {
  live: "Live",
  alpha: "Open alpha",
  demo: "Demo",
  pilot: "In pilot",
  discussion: "In discussion",
  development: "In development",
  roadmap: "Roadmap",
  illustrative: "Illustrative",
  simulated: "Simulated",
  draft: "Draft for legal review",
} as const;

export type StatusKey = keyof typeof STATUS;

export const TIMELINES = ["Now (0–3 months)", "3–6 months", "6–12 months", "Exploring"] as const;

export const ASSET_TYPES = [
  "GPU cluster",
  "Data centre",
  "Inference nodes",
  "Robot fleet",
  "Factory / industrial robots",
  "Several of these",
  "Not sure yet",
] as const;

const TICKETS = ["Under $5m", "$5m – $25m", "$25m – $100m", "Over $100m", "Not sure yet"] as const;

export interface Audience {
  slug: string;
  /** Who this is for, as a short noun phrase. */
  who: string;
  /** The one action. */
  cta: string;
  title: string;
  intro: string;
  /** What happens after they submit, stated without promising anything. */
  next: string;
  firmLabel: string;
  sizeLabel: string;
  sizeOptions: readonly string[];
  assetLabel: string;
}

export const AUDIENCES: readonly Audience[] = [
  {
    slug: "credit",
    who: "Private credit investors",
    cta: "Request deal access",
    title: "Request deal access",
    intro:
      "For private credit funds, direct lenders and credit desks. Tell us what you lend against and at what size, and we will review your request for access to the sample data room.",
    next: "We review every request by hand. If there is a fit, we reply with access to the sample data room and a time to talk.",
    firmLabel: "Fund or firm",
    sizeLabel: "Typical ticket size",
    sizeOptions: TICKETS,
    assetLabel: "Asset type of interest",
  },
  {
    slug: "insurers",
    who: "Insurers and reinsurers",
    cta: "Request the underwriting pack",
    title: "Request the underwriting pack",
    intro:
      "For insurers, reinsurers, MGAs and brokers. Tell us the lines you write and we will send the underwriting pack: what we measure, how it is attested, and how it reaches you.",
    next: "We review every request by hand and reply with the underwriting pack if there is a fit.",
    firmLabel: "Insurer or firm",
    sizeLabel: "Line size you write",
    sizeOptions: TICKETS,
    assetLabel: "Risk of interest",
  },
  {
    slug: "owners",
    who: "Machine owners",
    cta: "Get your fleet or cluster financed",
    title: "Get your fleet or cluster financed",
    intro:
      "For data centres, GPU operators, robot fleets and factories. Tell us what you run and what you need, and we will tell you whether it can be placed and what a lender would need to see.",
    next: "We review every request by hand. If your machines can report the telemetry a lender needs, we reply with next steps.",
    firmLabel: "Company",
    sizeLabel: "Financing sought",
    sizeOptions: TICKETS,
    assetLabel: "What you operate",
  },
  {
    slug: "equity",
    who: "Equity investors",
    cta: "Request the deck",
    title: "Request the deck",
    intro: "For venture and growth investors. Tell us who you are and we will send the company deck.",
    next: "We review every request by hand and reply with the deck if there is a fit.",
    firmLabel: "Fund or firm",
    sizeLabel: "Typical cheque size",
    sizeOptions: ["Under $250k", "$250k – $1m", "$1m – $5m", "Over $5m", "Not sure yet"],
    assetLabel: "Area of interest",
  },
  {
    slug: "briefing",
    who: "Government and partners",
    cta: "Request a briefing",
    title: "Request a briefing",
    intro:
      "For public bodies, regulators, trustees, custodians and prospective partners. Tell us what you would like covered and we will arrange a briefing.",
    next: "We review every request by hand and reply to arrange a time.",
    firmLabel: "Organisation",
    sizeLabel: "Scale you are working at",
    sizeOptions: ["A single site or programme", "Regional", "National", "International", "Not sure yet"],
    assetLabel: "Area of interest",
  },
] as const;

export const audienceBySlug = (slug: string) => AUDIENCES.find((a) => a.slug === slug);

/** Operators and inference buyers go straight to PodTorrent, not to a form. */
export const PODTORRENT_AUDIENCE = {
  who: "Operators and inference buyers",
  cta: "Go to PodTorrent",
  href: PODTORRENT_URL,
} as const;

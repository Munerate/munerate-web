/**
 * Every fact the site needs and does not yet have.
 *
 * Rule: the site states nothing that is not true today. Where a fact is
 * missing, the page renders <Todo id="…" /> — a visible "To be supplied"
 * marker — instead of a plausible guess. This file is the single list; the
 * admin area prints it, and it is the hand-over checklist before launch.
 */

export interface TodoItem {
  /** What is needed, written for the person who has to supply it. */
  need: string;
  /** Where it appears. */
  where: string;
  /** Short text shown on the page in place of the fact. */
  label: string;
}

export const TODOS = {
  "legal-entity": {
    need: "Legal entity name, jurisdiction of incorporation and registered address. No registration or licence is stated anywhere until supplied.",
    where: "Footer on every page; Disclaimer, Terms, Privacy",
    label: "legal entity details",
  },
  "governing-law": {
    need: "Governing law and courts for the Terms.",
    where: "/legal/terms",
    label: "governing law",
  },
  "privacy-controller": {
    need: "Data controller identity, retention periods, and the list of processors actually in use once hosting, database and email provider are confirmed.",
    where: "/legal/privacy",
    label: "controller, retention periods and processors",
  },
  "compute-criteria": {
    need: "The qualifying criteria a compute facility must meet for Munerate to place capital with it.",
    where: "/compute",
    label: "qualifying criteria",
  },
  "compute-deal": {
    need: "Confirm the wording for the one anonymised data-centre financing in discussion (region, asset type or size band, if any of it may be said).",
    where: "/compute",
    label: "any further detail on the financing in discussion",
  },
  fees: {
    need: "Munerate's fees (who pays, on what, when). Nothing about fees is shown until confirmed.",
    where: "/how-the-money-flows",
    label: "fees",
  },
  trustee: {
    need: "Confirm how the trustee and collection account may be described (type of institution, whether one is appointed today). The trustee is not named.",
    where: "/how-the-money-flows",
    label: "trustee arrangement details",
  },
  founders: {
    need: "Founders: names, roles and short biographies, as they should appear publicly.",
    where: "/company",
    label: "founder names and biographies",
  },
  record: {
    need: "Company record: founding date, milestones to date, anything completed that may be stated.",
    where: "/company",
    label: "company record",
  },
  press: {
    need: "Press coverage and talks with links and dates, beyond the Robots & Beers demo.",
    where: "/company",
    label: "press and talks",
  },
  repos: {
    need: "Confirm which open-source repositories to list. The public PodTorrent repositories are listed; anything else is held back.",
    where: "/company",
    label: "confirmation of repositories to list",
  },
  "demo-recording": {
    need: "The recording or data capture of the robot demo shown at Robots & Beers, Hong Kong, 12 November 2026, cleared for publication.",
    where: "/physical-ai",
    label: "demo recording",
  },
  "score-method": {
    need: "Sign-off on the robot credit score method (inputs, weights, the 300–850 mapping). The playable score uses the method described on the page.",
    where: "/physical-ai",
    label: "sign-off on the scoring method",
  },
  "zone-pricing": {
    need: "How zone-based risk pricing works in enough detail to state publicly.",
    where: "/physical-ai",
    label: "zone pricing detail",
  },
  "factory-twin": {
    need: "Status and a plain description of the factory twin for industrial robots.",
    where: "/physical-ai",
    label: "factory twin status",
  },
  "telemetry-fields": {
    need: "The definitive list of telemetry fields collected per asset class, and which are live today.",
    where: "/data",
    label: "confirmed field list",
  },
  "data-access": {
    need: "Confirm the who-sees-what matrix (owner, lender, insurer, investor, trustee, public).",
    where: "/data",
    label: "confirmed access matrix",
  },
  attestation: {
    need: "A publishable description of how machine logs are signed and attested today.",
    where: "/security",
    label: "attestation detail",
  },
  "simulator-assumptions": {
    need: "Confirm or replace the financing simulator's starting assumptions (advance rate, tenor, rate, utilisation). They are editable by the visitor and labelled illustrative.",
    where: "/compute, /physical-ai",
    label: "confirmed starting assumptions",
  },
  "data-room": {
    need: "Confirm that a sample data room exists today and how approved investors are given access.",
    where: "/access/credit",
    label: "sample data room confirmation",
  },
  "underwriting-pack": {
    need: "Confirm the underwriting pack and the company deck exist today as documents that can be sent.",
    where: "/access/insurers, /access/equity",
    label: "pack and deck confirmation",
  },
  "booking-url": {
    need: "Calendar booking link, set as BOOKING_URL in the environment (not in code).",
    where: "After every form",
    label: "calendar booking link",
  },
  "podtorrent-key": {
    need: "A PodTorrent client key restricted to the agreed operator's machines, set as PODTORRENT_API_KEY, and the feed endpoint deployed.",
    where: "Homepage live view",
    label: "network key",
  },
  "inference-financing": {
    need: "Status of financing for PodTorrent machines (the third step after supply and paid demand).",
    where: "/inference-pools",
    label: "machine financing status",
  },
  "research-watchlist": {
    need: "Confirm the list of listed companies Compute Credit Watch covers.",
    where: "/research",
    label: "confirmed coverage list",
  },
  "research-method": {
    need: "Sign-off on the Munerate score method before the first company page is approved.",
    where: "/research/method",
    label: "sign-off on the score method",
  },
  "sec-contact": {
    need: "A contact string for the SEC EDGAR User-Agent header (EDGAR requires one), set as SEC_USER_AGENT.",
    where: "Research pipeline",
    label: "EDGAR contact string",
  },
} as const satisfies Record<string, TodoItem>;

export type TodoId = keyof typeof TODOS;

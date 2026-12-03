/**
 * The facts the site is allowed to state, each with its source.
 *
 * Two readers:
 *   1. People writing pages: copy must not go beyond this list.
 *   2. The homepage agent: this list is its entire knowledge of Munerate.
 *      It is told to answer from these lines only and to say "I don't know"
 *      otherwise (src/lib/agent/prompt.ts).
 *
 * Adding a claim to a page means adding it here first, with a source.
 */

export const SOURCES = {
  brief: "Founder brief, 2 December 2026",
  podtorrent: "podtorrent.com, read 2 December 2026",
  repo: "PodTorrent network source and documentation, read 2 December 2026",
  deck: "Founder deck, “Financing the Robot Revolution”, 2026",
  pitch: "Munerate deck, November 2026 (figures cite the third-party sources named in each claim)",
} as const;

export interface Fact {
  topic: "history" | "company" | "model" | "compute" | "inference" | "physical" | "data" | "security" | "money" | "research";
  claim: string;
  source: keyof typeof SOURCES;
  /** A public link that backs the claim, where one exists. */
  url?: string;
}

export const FACTS: readonly Fact[] = [
  // The problem and the instrument timeline
  {
    topic: "history",
    claim:
      "Every new kind of productive asset needed a new financial instrument before the world could afford it: ships and marine insurance (1688), railways and the railway bond (1840s), homes and the long mortgage (1930s), aircraft and the operating lease (1970s). For robots in the 2020s the instrument is not yet issued.",
    source: "pitch",
  },
  {
    topic: "model",
    claim:
      "Three gaps hold robots back: insurers are still building the data to price how these machines fail; operators pay for robots up front and earn it back over years; and no market instrument yet insures and finances a robot wherever it is sent. (China Daily, 7 and 15 October 2026; China Economic Net reported in The Nation, 26 August 2026.)",
    source: "pitch",
  },
  {
    topic: "model",
    claim:
      "Munerate turns machine work into an instrument capital can hold, in four steps: Capture (read the machines and their records), Attest (sign the record where it is made), Price (turn verified work into the measures finance uses), Structure (package it as a usage-priced policy, a credit line the machine repays by working, or a deal a private credit investor can bid on).",
    source: "pitch",
  },
  {
    topic: "model",
    claim:
      "Five million industrial robots now work in factories worldwide, more than double the number seven years ago (International Federation of Robotics, World Robotics 2026).",
    source: "pitch",
  },
  {
    topic: "model",
    claim:
      "Models packaged to run on your own hardware grew 464% in seven months (Hugging Face, State of Open Models, Summer 2026).",
    source: "pitch",
  },
  {
    topic: "model",
    claim:
      "JPMorgan expects $4.1T of a $5.5T AI build-out to be debt-driven by 2030 (reported by Fortune, June 2026); private credit is set to double from $2T towards $4T (Moody's Private Credit Outlook 2026).",
    source: "pitch",
  },
  {
    topic: "model",
    claim:
      "Third-party forecasts for humanoids: $100k saved a year per customer when humanoids work several shifts (JPMorgan, reported by Reuters, November 2026); 6.5M shipping a year by 2035 (Goldman Sachs, September 2026); 1 billion in service by 2050 (Morgan Stanley Research, May 2025). These are forecasts by those firms, not by Munerate.",
    source: "pitch",
  },
  { topic: "company", claim: "The name comes from munerare, Latin: to reward.", source: "pitch" },
  // History: credit came first, insurance followed
  {
    topic: "history",
    claim:
      "In Babylon a farmer could skip a year's interest if storms ruined the harvest, and in Athens sea loans were repaid only if the ship came home: early credit carried the risk inside it.",
    source: "deck",
  },
  {
    topic: "history",
    claim: "In 1347 in Genoa a merchant insured a voyage to Majorca: cover became a contract of its own.",
    source: "deck",
  },
  {
    topic: "history",
    claim:
      "Between 1654 and 1693 Pascal and Fermat solved a gambler's puzzle and Graunt and Halley turned death records into life tables: risk could be calculated.",
    source: "deck",
  },
  {
    topic: "history",
    claim:
      "From the 1680s adventurers in London's coffee houses backed voyages and traded shares at Jonathan's, and underwriters insured them at Lloyd's.",
    source: "deck",
  },
  {
    topic: "history",
    claim: "The same split holds today: capital funds the fleet, insurance protects it, and data prices the risk.",
    source: "deck",
  },

  // Company and model
  { topic: "company", claim: "Munerate's line is “Finance for intelligence”.", source: "brief" },
  { topic: "company", claim: "Munerate is a financial rail. It is not a bank and not an insurer.", source: "brief" },
  {
    topic: "model",
    claim:
      "Munerate takes telemetry from machines (GPUs, data centres, robots) and turns it into data that lenders, insurers and investors can price.",
    source: "brief",
  },
  { topic: "model", claim: "Munerate places the financing and instructs settlement.", source: "brief" },
  { topic: "model", claim: "Munerate never lends, never insures and never owns the machines.", source: "brief" },
  { topic: "money", claim: "Money sits with a third-party trustee, not with Munerate.", source: "brief" },
  {
    topic: "money",
    claim:
      "The parties in a financing are the capital provider, the machine owner, the machines, the owner's customer, a collection account and a trustee. Munerate verifies, places and instructs.",
    source: "brief",
  },
  { topic: "company", claim: "Munerate has no crypto token and is not a crypto project.", source: "brief" },
  {
    topic: "company",
    claim: "Munerate works across three asset classes: Compute, Inference Pools and Physical AI.",
    source: "brief",
  },

  // Compute
  {
    topic: "compute",
    claim:
      "For GPU clusters and data centres, the work covers shared telemetry, credit against contracted compute revenue, lease insurance, and placement with lenders and equity.",
    source: "brief",
  },
  {
    topic: "compute",
    claim:
      "Compute financing is open to applications: owners of GPU clusters and data centres apply through the owners form. Financings are handled in confidence and the parties are not named.",
    source: "brief",
  },
  { topic: "compute", claim: "Munerate will place capital with any facility that meets its qualifying criteria.", source: "brief" },

  // Inference Pools / PodTorrent
  { topic: "inference", claim: "PodTorrent is Munerate's open-source inference network.", source: "brief", url: "https://podtorrent.com" },
  { topic: "inference", claim: "PodTorrent's line is “Local compute. Global inference.”", source: "podtorrent", url: "https://podtorrent.com" },
  { topic: "inference", claim: "PodTorrent has no token. It is paid in dollars and is open source.", source: "brief", url: "https://podtorrent.com" },
  {
    topic: "inference",
    claim:
      "PodTorrent is an open network of independently owned machines serving open models. Operators run a node on any hardware and set their own price in US dollars. Buyers use one OpenAI-compatible API.",
    source: "podtorrent",
    url: "https://podtorrent.com",
  },
  {
    topic: "inference",
    claim:
      "PodTorrent is live and any machine can connect: inference is real and every request is metered in US dollars at the price the machine set. Payouts to operators are being switched on in stages; podtorrent.com has the current status.",
    source: "podtorrent",
    url: "https://podtorrent.com",
  },
  {
    topic: "inference",
    claim: "The software that runs on an operator's machine is published under the Apache-2.0 licence.",
    source: "podtorrent",
    url: "https://github.com/podtorrent",
  },
  {
    topic: "inference",
    claim: "The plan for Inference Pools runs in order: supply first, then paid demand, then financing of the machines.",
    source: "brief",
  },
  {
    topic: "inference",
    claim:
      "A PodTorrent receipt shows that both sides saw the same token counts. It does not prove the counts are right or that the node ran the model it claims.",
    source: "podtorrent",
    url: "https://docs.podtorrent.com/concepts/receipts-and-billing",
  },
  {
    topic: "inference",
    claim: "The network records counts, timings and money for each request. It does not store prompt or response content.",
    source: "repo",
  },

  // Physical AI
  {
    topic: "physical",
    claim: "For robots, Munerate builds a credit rating: a score from 300 to 850 derived from a robot's work records.",
    source: "brief",
  },
  { topic: "physical", claim: "Robot risk is priced by zone for insurance.", source: "brief" },
  { topic: "physical", claim: "Advances can be made against verified robot work.", source: "brief" },
  {
    topic: "physical",
    claim:
      "For industrial robots, Munerate builds a twin of the production line with a dollar value on every robot, financing against the line and an indicative insurance view. Financing applications for robot lines are open: owners apply through the owners form.",
    source: "brief",
  },
  {
    topic: "physical",
    claim: "Munerate showed a live robot demo at the Robots & Beers meetup in Hong Kong on 12 November 2026. It was a demo.",
    source: "brief",
  },

  // Security
  { topic: "security", claim: "Machine logs are signed and attested today.", source: "brief" },
  {
    topic: "security",
    claim:
      "In development in-house: hardware-backed privacy for machine data, built to hold up against quantum-era attacks. No further detail is public.",
    source: "brief",
  },

  // Research
  {
    topic: "research",
    claim:
      "Compute Credit Watch is Munerate's recurring report on how listed neoclouds and hyperscalers finance their AI buildout. It uses public information only and is opinion, not advice.",
    source: "brief",
  },
  {
    topic: "research",
    claim:
      "Munerate's house view is sceptical of the data centre buildout and holds that compute should be distributed. Munerate has a commercial interest in distributed compute.",
    source: "brief",
  },
];

/** A stored enquiry from one of the access forms (COLLECTIONS.submissions). */
export interface Submission {
  /** Audience slug from src/content/site.ts: credit, insurers, owners, equity, briefing. */
  kind: string;
  name: string;
  email: string;
  firm: string;
  title: string;
  assetType: string;
  size: string;
  timeline: string;
  notes: string;
  /** ms since epoch */
  at: number;
  /** Whether the notification email was accepted by the mail provider. */
  emailed: boolean;
}

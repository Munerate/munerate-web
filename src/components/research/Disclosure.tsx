import Link from "next/link";
import { DISCLOSURE, formatDate } from "@/lib/research/disclosure";

/**
 * The standing disclosure, on every research page. The same lines go out in
 * every email (src/lib/research/disclosure.ts), so the wording cannot drift.
 */
export function Disclosure({ updatedAt }: { updatedAt?: number }) {
  return (
    <aside className="disclaimer" aria-label="Important information about this research">
      {DISCLOSURE.map((line, i) => (
        <p key={i}>{i === 0 ? <strong>{line}</strong> : line}</p>
      ))}
      <p>
        {updatedAt ? `Last updated ${formatDate(updatedAt)}. ` : "Nothing has been published yet. "}
        Found an error? <Link className="link" href="/research/corrections">Send a correction</Link>.
      </p>
    </aside>
  );
}

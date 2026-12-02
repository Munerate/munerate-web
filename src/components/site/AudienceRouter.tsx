import Link from "next/link";
import { AUDIENCES, PODTORRENT_AUDIENCE } from "@/content/site";

/** One clear action per audience. Used on the homepage and on /access. */
export function AudienceRouter() {
  return (
    <ul className="grid-3" style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {AUDIENCES.map((a) => (
        <li key={a.slug} style={{ display: "grid" }}>
          <Link className="card" href={`/access/${a.slug}`}>
            <span className="eyebrow" style={{ margin: 0 }}>
              {a.who}
            </span>
            <span className="h3">{a.cta}</span>
            <span className="card__more">Short form →</span>
          </Link>
        </li>
      ))}
      <li style={{ display: "grid" }}>
        <a className="card" href={PODTORRENT_AUDIENCE.href} rel="noopener">
          <span className="eyebrow" style={{ margin: 0 }}>
            {PODTORRENT_AUDIENCE.who}
          </span>
          <span className="h3">{PODTORRENT_AUDIENCE.cta}</span>
          <span className="card__more">podtorrent.com ↗</span>
        </a>
      </li>
    </ul>
  );
}

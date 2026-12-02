import Link from "next/link";

interface Action {
  href: string;
  label: string;
  primary?: boolean;
  external?: boolean;
}

/** The closing action of a page: one sentence, one or two buttons. */
export function CtaBand({ title, text, actions }: { title: string; text?: string; actions: Action[] }) {
  return (
    <section className="section">
      <div className="wrap">
        <h2 className="h2">{title}</h2>
        {text ? <p className="lede">{text}</p> : null}
        <div className="btn-row">
          {actions.map((a) =>
            a.external ? (
              <a key={a.href} className={`btn${a.primary ? " btn--primary" : ""}`} href={a.href} rel="noopener">
                {a.label} ↗
              </a>
            ) : (
              <Link key={a.href} className={`btn${a.primary ? " btn--primary" : ""}`} href={a.href}>
                {a.label}
              </Link>
            ),
          )}
        </div>
      </div>
    </section>
  );
}

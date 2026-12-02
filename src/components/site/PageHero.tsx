import { GuillocheField } from "@/components/GuillocheField";
import type { GuillocheOverrides } from "@/lib/guilloche";

/**
 * Inner-page field: the same engraved sheet, quieter, with no clearing lens
 * (there is no centred wordmark to open around) and the band pushed below
 * the headline so text sits on calm lattice.
 */
export const QUIET_FIELD: GuillocheOverrides = {
  lattice: { opacity: 0.1 },
  band: { opacity: 0.26, strands: 48, centerY: -0.55, height: 0.34 },
  clearing: { push: 0, thin: 0 },
  intro: { duration: 1.4 },
};

interface Props {
  eyebrow: string;
  title: string;
  lede?: React.ReactNode;
  children?: React.ReactNode;
  field?: GuillocheOverrides;
}

/** The transparent top of an inner page, with the field showing through. */
export function PageHero({ eyebrow, title, lede, children, field }: Props) {
  return (
    <>
      <GuillocheField config={{ ...QUIET_FIELD, ...field }} />
      <section className="page-hero">
        <div className="wrap">
          <div className="page-hero__inner">
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="h1">{title}</h1>
            {lede ? <p className="lede">{lede}</p> : null}
            {children}
          </div>
        </div>
      </section>
    </>
  );
}

import { GuillocheField } from "@/components/GuillocheField";
import { MachineStage, type MachineScene } from "@/components/machines/MachineStage";
import { Plate, type PlateName } from "@/components/plates/Plate";
import styles from "./PageHero.module.css";

interface Props {
  /** The small label over the banner, e.g. "Asset class · Compute". */
  eyebrow: string;
  title: string;
  lede?: React.ReactNode;
  children?: React.ReactNode;
  /** A 3D engraved machine beside the title. */
  scene?: MachineScene;
  sceneLabel?: string;
  /** An engraved plate: beside the title, or behind it when a scene is given. */
  plate?: PlateName;
  /** Field pose for the hero (see POSES in src/lib/guilloche). */
  pose?: string;
}

/**
 * The opening plate of an inner page: banner title on the field, with a
 * machine or an engraving beside it. The field is mounted here once per page
 * and follows the reader down through every section.
 */
export function PageHero({ eyebrow, title, lede, children, scene, sceneLabel, plate, pose = "right" }: Props) {
  const bare = !scene && !plate;
  return (
    <>
      <GuillocheField />
      <section className={`plate-section ${styles.hero}`} data-field-pose={bare ? "quiet" : pose}>
        {scene && plate ? <Plate name={plate} className={styles.behind} tone="soft" /> : null}
        <div className="wrap">
          <div className={bare ? undefined : "plate-section__grid"}>
            <div className="plate-section__text on-field" data-field-quiet>
              <p className="kicker">
                <b>{eyebrow}</b>
              </p>
              <h1 className="banner">
                <span>{title}</span>
              </h1>
              {lede ? <p className="lede">{lede}</p> : null}
              {children}
            </div>
            {bare ? null : (
              <div className="plate-section__art">
                {scene ? (
                  <MachineStage scene={scene} className={styles.stage} label={sceneLabel ?? ""} />
                ) : plate ? (
                  <Plate name={plate} sunburst />
                ) : null}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

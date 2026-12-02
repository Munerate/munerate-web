import { GuillocheField } from "@/components/GuillocheField";
import { MachineStage, type MachineScene } from "@/components/machines/MachineStage";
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
  /** Field pose for the hero (see POSES in src/lib/guilloche). */
  pose?: string;
}

/**
 * The opening plate of an inner page: headline on the field, with a
 * machine in motion beside it. The field is mounted here once per page
 * and follows the reader down through every section.
 */
export function PageHero({ eyebrow, title, lede, children, scene, sceneLabel, pose = "right" }: Props) {
  const bare = !scene;
  return (
    <>
      <GuillocheField />
      <section className={`plate-section ${styles.hero}`} data-field-pose={bare ? "quiet" : pose}>
        <div className="wrap">
          <div className={bare ? undefined : "plate-section__grid"}>
            <div className="plate-section__text on-field" data-field-quiet>
              <p className="kicker">
                <b>{eyebrow}</b>
              </p>
              <h1 className="banner">{title}</h1>
              {lede ? <p className="lede">{lede}</p> : null}
              {children}
            </div>
            {bare ? null : (
              <div className="plate-section__art">
                <MachineStage scene={scene} className={styles.stage} label={sceneLabel ?? ""} interactive />
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

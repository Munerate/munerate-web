import { STATUS, type StatusKey } from "@/content/site";

/** What is live and what is not, said plainly. One vocabulary site-wide. */
export function Status({ kind, children }: { kind: StatusKey; children?: React.ReactNode }) {
  return (
    <span className="status" data-status={kind}>
      {children ?? STATUS[kind]}
    </span>
  );
}

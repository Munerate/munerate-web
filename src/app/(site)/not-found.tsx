import Link from "next/link";
import { PageHero } from "@/components/site/PageHero";

export default function NotFound() {
  return (
    <PageHero eyebrow="404" title="There is no page here" lede="The address may be wrong, or the page may not be published yet.">
      <div className="btn-row">
        <Link className="btn btn--primary" href="/">
          Home
        </Link>
      </div>
    </PageHero>
  );
}

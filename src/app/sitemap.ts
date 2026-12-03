import type { MetadataRoute } from "next";
import { AUDIENCES } from "@/content/site";

const PATHS = [
  "",
  "/compute",
  "/inference-pools",
  "/physical-ai",
  "/data",
  "/security",
  "/how-the-money-flows",
  "/history",
  "/research",
  "/research/method",
  "/research/corrections",
  "/access",
  ...AUDIENCES.map((a) => `/access/${a.slug}`),
  "/legal/disclaimer",
  "/legal/terms",
  "/legal/privacy",
];

/** Static pages only. Research company pages appear once approved (see /research). */
export default function sitemap(): MetadataRoute.Sitemap {
  return PATHS.map((p) => ({ url: `https://munerate.com${p}` }));
}

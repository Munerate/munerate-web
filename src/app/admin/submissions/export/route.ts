import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin/session";
import { COLLECTIONS, store } from "@/lib/store";
import type { Submission } from "@/lib/submissions";

export const dynamic = "force-dynamic";

/** Quote every cell, and defuse leading = + - @ so a spreadsheet never runs a cell as a formula. */
const cell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const rows = await store.list<Submission>(COLLECTIONS.submissions, 10_000);
  const head = ["received_utc", "request", "name", "email", "firm", "title", "asset_type", "size", "timeline", "notes", "emailed"];
  const lines = rows.map(({ data: s }) =>
    [new Date(s.at).toISOString(), s.kind, s.name, s.email, s.firm, s.title, s.assetType, s.size, s.timeline, s.notes, s.emailed ? "yes" : "no"]
      .map(cell)
      .join(","),
  );
  return new NextResponse([head.join(","), ...lines].join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="enquiries-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

import { NextResponse, type NextRequest } from "next/server";
import { unsubscribe } from "@/lib/subscribers";

/**
 * One-click unsubscribe (RFC 8058). Mail clients POST here, with the body
 * `List-Unsubscribe=One-Click`, when a reader presses their own unsubscribe
 * button. The signed token in the query string is the only credential: no
 * cookie, no login, no confirmation step.
 *
 * GET never changes anything; it sends people to the page with a button.
 */
export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("t") ?? "";
  try {
    const ok = await unsubscribe(token);
    return ok ? new NextResponse(null, { status: 200 }) : NextResponse.json({ error: "invalid link" }, { status: 400 });
  } catch (e) {
    console.error("[unsubscribe] failed:", e);
    return NextResponse.json({ error: "try again later" }, { status: 503 });
  }
}

export function GET(req: NextRequest) {
  const url = req.nextUrl.clone();
  url.pathname = "/research/unsubscribe";
  return NextResponse.redirect(url, 303);
}

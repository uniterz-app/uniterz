import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const APEX_HOST = "uniterz.app";
const CANONICAL_HOST = "www.uniterz.app";

export function middleware(req: NextRequest) {
  const host = (
    req.headers.get("x-forwarded-host") ??
    req.nextUrl.hostname ??
    req.headers.get("host") ??
    ""
  )
    .split(",")[0]
    ?.split(":")[0]
    ?.trim()
    .toLowerCase() ?? "";
  const pathname = req.nextUrl.pathname;
  // Android / Apple の確認ファイルは apex でも転送しない
  if (host === APEX_HOST && !pathname.startsWith("/.well-known/")) {
    const url = req.nextUrl.clone();
    url.protocol = "https:";
    url.hostname = CANONICAL_HOST;
    url.port = "";
    return NextResponse.redirect(url, 307);
  }

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-pathname", pathname);
  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)",
    "/.well-known/:path*",
  ],
};

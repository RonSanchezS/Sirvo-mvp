import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { getPublicSupabaseConfig } from "./lib/supabase/config";

const cacheHeaders = ["Cache-Control", "Expires", "Pragma"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabaseConfig = getPublicSupabaseConfig();

  // Public pages still render in unconfigured previews. Protected callers must
  // create a server client and validate claims before returning private data.
  const isSirvo = request.nextUrl.pathname === "/sirvo" || request.nextUrl.pathname.startsWith("/sirvo/");
  if (!supabaseConfig) return isSirvo ? new NextResponse("Not Found", { status: 404 }) : response;

  const supabase = createServerClient(supabaseConfig.url, supabaseConfig.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }

        const nextResponse = NextResponse.next({ request });
        for (const cookie of response.cookies.getAll()) {
          nextResponse.cookies.set(cookie);
        }
        for (const { name, value, options } of cookiesToSet) {
          nextResponse.cookies.set(name, value, options);
        }

        const refreshHeaders = new Headers(headers);
        for (const header of cacheHeaders) {
          const value = refreshHeaders.get(header) ?? response.headers.get(header);
          if (value !== null) nextResponse.headers.set(header, value);
        }
        response = nextResponse;
      },
    },
  });

  const claimsResult = await supabase.auth.getClaims();
  if (isSirvo) {
    const { data, error } = claimsResult;
    const id = data?.claims.sub;
    if (error || !id || data.claims.is_anonymous) return new NextResponse("Not Found", { status: 404 });
    const { data: admin, error: adminError } = await supabase.from("sirvo_admins")
      .select("user_id").eq("user_id", id).maybeSingle();
    if (adminError || !admin) return new NextResponse("Not Found", { status: 404 });
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static(?:/|$)|_next/image(?:/|$)|favicon\\.ico$|sw\\.js$|manifest\\.webmanifest$|icons(?:/|$)|.*\\.(?:[sS][vV][gG]|[pP][nN][gG]|[jJ][pP][eE]?[gG]|[gG][iI][fF]|[wW][eE][bB][pP]|[aA][vV][iI][fF]|[iI][cC][oO]|[bB][mM][pP]|[tT][iI][fF][fF]?)$).*)",
  ],
};

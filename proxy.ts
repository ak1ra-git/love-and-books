import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth/session-token";

const PUBLIC_AUTH_PATH = "/entrar";

/**
 * Proxy (antigo middleware) executado antes da renderização das rotas de página.
 * Verifica otimisticamente a assinatura do cookie de sessão sem consultar o banco;
 * a validação definitiva do perfil continua no servidor em `getCurrentProfile()`.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(rawToken);

  if (pathname === PUBLIC_AUTH_PATH) {
    if (session) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  if (!session) {
    const loginUrl = new URL(PUBLIC_AUTH_PATH, request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|.*\\.png$|sw\\.js$|offline\\.html$|manifest\\.webmanifest$|favicon\\.ico$).*)",
  ],
};

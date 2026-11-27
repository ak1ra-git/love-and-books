import { assertValidSessionSecret, getSessionSecret } from "@/lib/auth/session-token";

/**
 * Hook de inicialização do servidor Next.js:
 * garante que `SESSION_SECRET` exista e tenha ao menos 32 caracteres antes de atender requisições.
 * Ignora a etapa de build estático (`phase-production-build`) para permitir compilação sem segredos em CI.
 */
export async function register() {
  if (
    process.env.NEXT_RUNTIME !== "nodejs" ||
    process.env.NEXT_PHASE === "phase-production-build"
  ) {
    return;
  }

  if (process.env.NODE_ENV === "production") {
    assertValidSessionSecret();
  } else if (!getSessionSecret()) {
    console.warn(
      "[auth] AVISO: SESSION_SECRET ausente ou menor que 32 caracteres. Defina no .env.local para assinar sessões."
    );
  }
}

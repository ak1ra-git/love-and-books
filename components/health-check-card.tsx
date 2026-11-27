"use client";

import { useEffect, useState } from "react";

type HealthState =
  | { status: "loading" }
  | { status: "ok" }
  | { status: "error"; message: string };

async function fetchHealthStatus(): Promise<HealthState> {
  try {
    const response = await fetch("/api/health", { cache: "no-store" });
    const data = (await response.json()) as { ok?: boolean; error?: string };

    if (response.ok && data.ok) {
      return { status: "ok" };
    }

    return {
      status: "error",
      message: data.error ?? "Banco ainda não configurado.",
    };
  } catch {
    return {
      status: "error",
      message: "Não foi possível consultar /api/health.",
    };
  }
}

/**
 * Cartão interativo da Home de teste que consulta `/api/health`
 * para confirmar a conexão entre Next.js, Drizzle e Neon.
 */
export function HealthCheckCard() {
  const [state, setState] = useState<HealthState>({ status: "loading" });

  useEffect(() => {
    let active = true;

    fetchHealthStatus().then((nextState) => {
      if (active) {
        setState(nextState);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  async function handleRetry() {
    setState({ status: "loading" });
    const nextState = await fetchHealthStatus();
    setState(nextState);
  }

  return (
    <section
      aria-label="Status da conexão com o banco"
      className="rounded-3xl border border-border bg-surface p-5 shadow-cozy"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">
            Conexão Neon · Drizzle
          </p>
          <h2 className="mt-1 font-serif text-lg font-semibold text-ink">
            Status de{" "}
            <code className="rounded-lg bg-primary-soft px-1.5 py-0.5 font-sans text-sm text-primary">
              /api/health
            </code>
          </h2>
        </div>

        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-extrabold ${
            state.status === "ok"
              ? "bg-accent text-accent-ink"
              : state.status === "loading"
                ? "bg-primary-soft text-primary"
                : "bg-border text-ink"
          }`}
        >
          {state.status === "ok"
            ? "Conectado"
            : state.status === "loading"
              ? "Verificando..."
              : "Aguardando DB"}
        </span>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-ink-muted">
        {state.status === "ok" &&
          "Resposta { ok: true } confirmada no PostgreSQL da Neon."}
        {state.status === "loading" &&
          "Consultando o banco de dados pelo servidor..."}
        {state.status === "error" && state.message}
      </p>

      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => void handleRetry()}
          className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-primary px-4 py-2.5 text-sm font-bold text-white transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Testar novamente
        </button>
        <a
          href="/api/health"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-border px-4 py-2.5 text-sm font-bold text-primary transition-colors hover:bg-primary-soft"
        >
          Abrir JSON
        </a>
      </div>
    </section>
  );
}

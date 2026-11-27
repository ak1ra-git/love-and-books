"use client";

import Link from "next/link";
import { useEffect } from "react";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error("Erro na página:", error);
  }, [error]);

  return (
    <div className="mx-auto my-8 max-w-lg rounded-3xl border border-border bg-surface p-7 text-center shadow-cozy">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-accent font-serif text-xl font-bold text-accent-ink">
        !
      </span>
      <h1 className="mt-4 font-serif text-2xl font-semibold text-ink">
        Algo saiu do esperado
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        Não foi possível carregar esta página agora. Verifique sua conexão ou
        tente novamente.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="min-h-11 rounded-2xl bg-primary px-5 text-sm font-bold text-white shadow-cozy transition-transform active:scale-95"
        >
          Tentar novamente
        </button>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-2xl border border-border bg-bg px-5 text-sm font-bold text-primary"
        >
          Voltar ao início
        </Link>
      </div>
    </div>
  );
}

import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="mx-auto my-8 max-w-lg rounded-3xl border border-border bg-surface p-7 text-center shadow-cozy">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft font-serif text-xl font-bold text-primary">
        ♡
      </span>
      <h1 className="mt-4 font-serif text-2xl font-semibold text-ink">
        Página não encontrada
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        Este capítulo ou estante não existe mais ou o endereço foi digitado
        errado.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-2xl bg-primary px-5 text-sm font-bold text-white shadow-cozy"
        >
          Voltar ao início
        </Link>
        <Link
          href="/estante"
          className="inline-flex min-h-11 items-center rounded-2xl border border-border bg-bg px-5 text-sm font-bold text-primary"
        >
          Minha Estante
        </Link>
      </div>
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export interface ProfileOption {
  id: string;
  name: string;
  color: "purple" | "yellow";
}

interface LoginFormProps {
  profiles: ProfileOption[];
  hasPinConfigured: boolean;
  nextPath: string;
}

/**
 * Formulário mobile-first de escolha de perfil + PIN do casal.
 * Suporta tanto o primeiro cadastro do PIN quanto acessos posteriores com limite de tentativas.
 */
export function LoginForm({
  profiles,
  hasPinConfigured,
  nextPath,
}: LoginFormProps) {
  const router = useRouter();
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    profiles[0]?.id ?? ""
  );
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (profiles.length === 0) {
    return (
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-cozy">
        <h1 className="font-serif text-xl font-semibold text-primary">
          Perfis ainda não criados
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Rode <code className="rounded bg-primary-soft px-1.5 py-0.5 text-primary">npm run db:migrate</code> e{" "}
          <code className="rounded bg-primary-soft px-1.5 py-0.5 text-primary">npm run db:seed</code>{" "}
          para criar os 2 perfis do casal no banco.
        </p>
      </div>
    );
  }

  function handlePinChange(value: string) {
    // Aceita somente dígitos numéricos até 6 caracteres.
    const digitsOnly = value.replace(/\D/g, "").slice(0, 6);
    setPin(digitsOnly);
    if (errorMessage) {
      setErrorMessage(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedProfileId) {
      setErrorMessage("Escolha quem está acessando.");
      return;
    }

    if (pin.length < 4 || pin.length > 6) {
      setErrorMessage("Digite um PIN com 4 a 6 números.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId: selectedProfileId,
          pin,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setErrorMessage(data.error ?? "Não foi possível entrar agora.");
        setIsSubmitting(false);
        return;
      }

      const safeNext =
        nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";
      router.replace(safeNext);
      router.refresh();
    } catch {
      setErrorMessage("Erro de rede ao tentar entrar. Tente novamente.");
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="flex flex-col gap-5 rounded-3xl border border-border bg-surface p-6 shadow-cozy"
    >
      <div>
        <span className="inline-flex items-center rounded-full bg-accent px-3 py-1 text-xs font-extrabold text-accent-ink">
          {hasPinConfigured ? "Espaço do casal" : "Primeiro acesso"}
        </span>
        <h1 className="mt-3 font-serif text-2xl font-semibold text-ink">
          {hasPinConfigured
            ? "Quem está lendo agora?"
            : "Escolha seu perfil e crie o PIN"}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
          {hasPinConfigured
            ? "Selecione seu perfil e digite o PIN do casal. Este aparelho fica conectado depois."
            : "Defina um PIN numérico de 4 a 6 dígitos para proteger a estante de vocês dois."}
        </p>
      </div>

      {/* Seleção dos dois perfis do casal */}
      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-1 text-xs font-bold tracking-wide text-ink-muted uppercase">
          Perfil
        </legend>
        <div className="grid grid-cols-2 gap-3">
          {profiles.map((profile) => {
            const isSelected = profile.id === selectedProfileId;
            const isYellow = profile.color === "yellow";

            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => setSelectedProfileId(profile.id)}
                aria-pressed={isSelected}
                className={`flex min-h-20 flex-col items-start justify-between rounded-2xl border-2 p-3.5 text-left transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isSelected
                    ? "border-primary bg-primary-soft shadow-xs"
                    : "border-border bg-bg/60 hover:border-primary/40"
                }`}
              >
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                    isYellow
                      ? "bg-accent text-accent-ink"
                      : "bg-primary text-white"
                  }`}
                >
                  {isYellow ? "Amarelo" : "Roxo"}
                </span>
                <span className="mt-2 font-serif text-base font-semibold text-ink">
                  {profile.name}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Campo de PIN numérico otimizado para teclado de celular */}
      <div className="flex flex-col gap-2">
        <label
          htmlFor="couple-pin"
          className="text-xs font-bold tracking-wide text-ink-muted uppercase"
        >
          {hasPinConfigured ? "PIN do casal" : "Novo PIN (4 a 6 números)"}
        </label>
        <div className="relative flex items-center">
          <input
            id="couple-pin"
            name="pin"
            type={showPin ? "text" : "password"}
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            maxLength={6}
            value={pin}
            onChange={(e) => handlePinChange(e.target.value)}
            placeholder="••••"
            aria-invalid={errorMessage !== null}
            className="min-h-12 w-full rounded-2xl border border-border bg-bg px-4 pr-14 text-center font-serif text-2xl tracking-[0.45em] text-ink placeholder:tracking-[0.35em] placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPin((prev) => !prev)}
            aria-label={showPin ? "Ocultar PIN" : "Mostrar PIN"}
            className="absolute right-1.5 inline-flex h-11 min-w-11 items-center justify-center rounded-xl px-2 text-xs font-bold text-primary hover:bg-primary-soft"
          >
            {showPin ? "Ocultar" : "Ver"}
          </button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl border border-primary/30 bg-primary-soft px-4 py-3 text-sm font-semibold text-ink"
        >
          {errorMessage}
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting || pin.length < 4}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-primary px-5 py-3 text-base font-bold text-white shadow-cozy transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting
          ? "Entrando..."
          : hasPinConfigured
            ? "Entrar na estante"
            : "Salvar PIN e entrar"}
      </button>
    </form>
  );
}

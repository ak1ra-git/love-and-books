"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import type { CurrentProfile } from "@/lib/auth/current-profile";
import { APP_NAME, APP_TAGLINE, APP_VERSION } from "@/lib/constants";
import { getOfflineWriteError } from "@/lib/network";

interface SettingsViewProps {
  activeProfile: CurrentProfile;
  allProfiles: CurrentProfile[];
}

/**
 * Tela de Configurações (`/configuracoes`):
 * renomear perfis, alterar o PIN do casal (invalidando outros aparelhos), tema e versão.
 */
export function SettingsView({
  activeProfile,
  allProfiles,
}: SettingsViewProps) {
  const router = useRouter();
  const [namesById, setNamesById] = useState<Record<string, string>>(() =>
    Object.fromEntries(allProfiles.map((p) => [p.id, p.name]))
  );
  const [savingProfileId, setSavingProfileId] = useState<string | null>(null);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [isChangingPin, setIsChangingPin] = useState(false);
  const [pinFeedback, setPinFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  async function handleSaveProfileName(
    event: FormEvent<HTMLFormElement>,
    profileId: string
  ) {
    event.preventDefault();
    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setProfileFeedback(offlineError);
      return;
    }
    const trimmed = (namesById[profileId] ?? "").trim();
    if (trimmed.length < 1 || trimmed.length > 30) {
      setProfileFeedback("O nome deve ter entre 1 e 30 caracteres.");
      return;
    }

    setSavingProfileId(profileId);
    setProfileFeedback(null);

    try {
      const response = await fetch("/api/settings/profiles", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId, name: trimmed }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setProfileFeedback(data.error ?? "Não foi possível salvar o nome.");
        return;
      }

      setProfileFeedback(`Nome atualizado para "${trimmed}"!`);
      router.refresh();
    } catch {
      setProfileFeedback("Sem conexão para salvar o nome.");
    } finally {
      setSavingProfileId(null);
    }
  }

  async function handleChangePin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPinFeedback(null);

    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setPinFeedback({ type: "error", text: offlineError });
      return;
    }

    if (!/^\d{6}$/.test(newPin)) {
      setPinFeedback({
        type: "error",
        text: "O novo PIN deve ter exatamente 6 dígitos numéricos.",
      });
      return;
    }

    if (newPin !== confirmPin) {
      setPinFeedback({
        type: "error",
        text: "A confirmação não coincide com o novo PIN.",
      });
      return;
    }

    setIsChangingPin(true);

    try {
      const response = await fetch("/api/settings/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPin, newPin, confirmPin }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setPinFeedback({
          type: "error",
          text: data.error ?? "Não foi possível alterar o PIN.",
        });
        return;
      }

      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      setPinFeedback({
        type: "ok",
        text: "PIN alterado! Outros aparelhos conectados precisarão entrar com o novo PIN.",
      });
      router.refresh();
    } catch {
      setPinFeedback({
        type: "error",
        text: "Erro de conexão ao alterar o PIN.",
      });
    } finally {
      setIsChangingPin(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Configurações
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Deixe o {APP_NAME} com o jeitinho de vocês.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Editar nomes dos perfis */}
        <section className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Nomes do casal
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Alterar um nome atualiza automaticamente a barra lateral, início e
            modo casal.
          </p>

          <div className="mt-4 flex flex-col gap-3.5">
            {allProfiles.map((p) => (
              <form
                key={p.id}
                onSubmit={(e) => void handleSaveProfileName(e, p.id)}
                className="flex flex-col gap-2 rounded-2xl bg-bg/70 p-3.5"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold ${
                      p.color === "yellow"
                        ? "bg-accent text-accent-ink"
                        : "bg-primary text-white"
                    }`}
                  >
                    {(namesById[p.id] ?? p.name).slice(0, 1).toUpperCase()}
                  </span>
                  <label
                    htmlFor={`profile-name-${p.id}`}
                    className="text-xs font-extrabold text-ink"
                  >
                    {p.id === activeProfile.id
                      ? "Seu perfil"
                      : "Perfil do parceiro"}
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    id={`profile-name-${p.id}`}
                    type="text"
                    required
                    minLength={1}
                    maxLength={30}
                    value={namesById[p.id] ?? ""}
                    onChange={(e) =>
                      setNamesById((prev) => ({
                        ...prev,
                        [p.id]: e.target.value,
                      }))
                    }
                    className="min-h-11 flex-1 rounded-2xl border border-border bg-surface px-3.5 text-sm font-semibold text-ink focus:border-primary focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingProfileId === p.id}
                    className="min-h-11 shrink-0 rounded-2xl bg-primary px-4 text-xs font-extrabold text-white shadow-cozy disabled:opacity-60"
                  >
                    {savingProfileId === p.id ? "..." : "Salvar"}
                  </button>
                </div>
              </form>
            ))}
          </div>

          {profileFeedback && (
            <p className="mt-3 text-xs font-bold text-primary">
              {profileFeedback}
            </p>
          )}
        </section>

        {/* Alterar PIN do casal */}
        <form
          onSubmit={(e) => void handleChangePin(e)}
          className="flex flex-col gap-3.5 rounded-3xl border border-border bg-surface p-5 shadow-cozy"
        >
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">
              Alterar PIN do casal
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Novo PIN de 6 dígitos numéricos. Ao trocar, os outros aparelhos
              são desconectados.
            </p>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="pin-current"
              className="text-xs font-bold text-ink-muted uppercase"
            >
              PIN atual
            </label>
            <input
              id="pin-current"
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              required
              value={currentPin}
              onChange={(e) =>
                setCurrentPin(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="••••••"
              className="min-h-11 rounded-2xl border border-border bg-bg px-3.5 text-sm font-bold tracking-widest text-ink focus:border-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="pin-new"
                className="text-xs font-bold text-ink-muted uppercase"
              >
                Novo PIN (6 dígitos)
              </label>
              <input
                id="pin-new"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                required
                value={newPin}
                onChange={(e) =>
                  setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="••••••"
                className="min-h-11 rounded-2xl border border-border bg-bg px-3.5 text-sm font-bold tracking-widest text-ink focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="pin-confirm"
                className="text-xs font-bold text-ink-muted uppercase"
              >
                Confirmar novo PIN
              </label>
              <input
                id="pin-confirm"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                required
                value={confirmPin}
                onChange={(e) =>
                  setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="••••••"
                className="min-h-11 rounded-2xl border border-border bg-bg px-3.5 text-sm font-bold tracking-widest text-ink focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          {pinFeedback && (
            <div
              role="alert"
              className={`rounded-2xl px-3.5 py-2.5 text-xs font-bold ${
                pinFeedback.type === "ok"
                  ? "bg-accent text-accent-ink"
                  : "bg-primary-soft text-ink"
              }`}
            >
              {pinFeedback.text}
            </div>
          )}

          <button
            type="submit"
            disabled={isChangingPin}
            className="mt-1 min-h-11 self-end rounded-2xl bg-primary px-5 text-sm font-bold text-white shadow-cozy transition-transform active:scale-95 disabled:opacity-60"
          >
            {isChangingPin ? "Atualizando..." : "Alterar PIN"}
          </button>
        </form>
      </div>

      {/* Backup e exportação */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Backup dos seus dados
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          Exporte toda a biblioteca do casal em JSON (para restauração completa)
          ou baixe sua estante em CSV para abrir no Excel. Nenhum PIN ou segredo
          é incluído.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href="/api/backup/json"
            download
            className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-bold text-white shadow-cozy transition-transform active:scale-95"
          >
            Baixar backup (JSON)
          </a>
          <a
            href="/api/backup/csv"
            download
            className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-border bg-bg px-5 text-sm font-bold text-primary transition-colors hover:bg-primary-soft"
          >
            Baixar estante (CSV)
          </a>
        </div>
      </section>

      {/* Aparência, sessão e versão */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="flex items-center justify-between gap-3 rounded-3xl border border-border bg-surface p-5 shadow-cozy">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">Tema</h2>
            <p className="text-xs text-ink-muted">Claro ou escuro</p>
          </div>
          <ThemeToggle />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-3xl border border-border bg-surface p-5 shadow-cozy">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">
              Sessão
            </h2>
            <p className="text-xs text-ink-muted">Trocar de perfil</p>
          </div>
          <LogoutButton
            profileName={activeProfile.name}
            profileColor={activeProfile.color}
          />
        </div>

        <div className="flex flex-col justify-center rounded-3xl border border-border bg-surface p-5 shadow-cozy">
          <p className="font-serif text-lg font-semibold text-ink">
            {APP_NAME} · v{APP_VERSION}
          </p>
          <p className="text-xs text-ink-muted">{APP_TAGLINE}</p>
        </div>
      </section>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { WorkCover } from "@/components/work-cover";
import type {
  DuoReadingEntry,
  RecommendableWorkOption,
} from "@/lib/couple/queries";
import { getOfflineWriteError } from "@/lib/network";
import { formatProgressLabel } from "@/lib/shelf/constants";

interface DuoReadingsViewProps {
  currentProfileId: string;
  initialReadings: DuoReadingEntry[];
  availableWorks: RecommendableWorkOption[];
}

/**
 * Tela de Leitura em Dupla (`/dupla`):
 * mostra o progresso compartilhado dos dois perfis e um mural de comentários.
 */
export function DuoReadingsView({
  currentProfileId,
  initialReadings,
  availableWorks,
}: DuoReadingsViewProps) {
  const router = useRouter();
  const [readings, setReadings] = useState<DuoReadingEntry[]>(initialReadings);
  const [selectedWorkId, setSelectedWorkId] = useState(
    availableWorks[0]?.workId ?? ""
  );
  const [commentByDuo, setCommentByDuo] = useState<Record<string, string>>({});
  const [isCreating, setIsCreating] = useState(false);
  const [busyDuoId, setBusyDuoId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleStartDuo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedWorkId) return;

    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setFeedback(offlineError);
      return;
    }

    setIsCreating(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/duo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId: selectedWorkId }),
      });

      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setFeedback(
          data.error ?? "Não foi possível iniciar a leitura em dupla."
        );
        return;
      }

      setFeedback("Leitura em dupla iniciada!");
      router.refresh();
    } catch {
      setFeedback("Erro de conexão ao criar leitura em dupla.");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleJoinReading(workId: string) {
    try {
      const response = await fetch("/api/couple/add-work", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId, status: "reading" }),
      });
      if (response.ok) {
        router.refresh();
      }
    } catch {
      setFeedback("Erro ao entrar na leitura.");
    }
  }

  async function handleToggleActive(duoId: string, nextActive: boolean) {
    setBusyDuoId(duoId);
    try {
      const response = await fetch(`/api/duo/${duoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      if (!response.ok) return;
      setReadings((prev) =>
        prev.map((d) => (d.id === duoId ? { ...d, isActive: nextActive } : d))
      );
    } finally {
      setBusyDuoId(null);
    }
  }

  async function handlePostComment(
    event: FormEvent<HTMLFormElement>,
    duoId: string
  ) {
    event.preventDefault();
    const text = (commentByDuo[duoId] ?? "").trim();
    if (!text) return;

    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setFeedback(offlineError);
      return;
    }

    setBusyDuoId(duoId);
    setFeedback(null);

    try {
      const response = await fetch(`/api/duo/${duoId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        comment?: DuoReadingEntry["comments"][number];
      };

      if (!response.ok || !data.ok || !data.comment) {
        setFeedback(data.error ?? "Não foi possível publicar o comentário.");
        return;
      }

      const posted = data.comment;
      setReadings((prev) =>
        prev.map((d) =>
          d.id === duoId ? { ...d, comments: [...d.comments, posted] } : d
        )
      );
      setCommentByDuo((prev) => ({ ...prev, [duoId]: "" }));
    } catch {
      setFeedback("Sem conexão para comentar.");
    } finally {
      setBusyDuoId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Leitura em Dupla ♡
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          A mesma história, duas perspectivas.
        </p>

        <div className="mt-4 rounded-3xl bg-gradient-to-br from-[#35234B] to-[#7951A2] p-6 text-white shadow-cozy">
          <h2 className="font-serif text-2xl font-semibold">
            Um livro para lermos juntos.
          </h2>
          <p className="mt-1.5 text-sm text-white/85">
            Compartilhem o ritmo, as descobertas e comentários sem pressa.
          </p>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className="rounded-2xl border border-primary/30 bg-primary-soft px-4 py-3 text-sm font-semibold text-ink"
        >
          {feedback}
        </div>
      )}

      {/* Iniciar nova leitura em dupla */}
      <form
        onSubmit={(e) => void handleStartDuo(e)}
        className="flex flex-col gap-3 rounded-3xl border border-border bg-surface p-5 shadow-cozy"
      >
        <h2 className="font-serif text-lg font-semibold text-ink">
          Iniciar nova leitura em dupla
        </h2>

        {availableWorks.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Adicione uma obra em{" "}
            <Link href="/explorar" className="font-bold text-primary underline">
              Explorar
            </Link>{" "}
            para começar a ler juntos.
          </p>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              value={selectedWorkId}
              onChange={(e) => setSelectedWorkId(e.target.value)}
              aria-label="Escolha uma obra para ler em dupla"
              className="min-h-11 flex-1 rounded-2xl border border-border bg-bg px-3.5 text-sm font-semibold text-ink focus:border-primary focus:outline-none"
            >
              {availableWorks.map((work) => (
                <option key={work.workId} value={work.workId}>
                  {work.title}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={isCreating}
              className="min-h-11 shrink-0 rounded-2xl bg-primary px-5 text-sm font-bold text-white shadow-cozy transition-transform active:scale-95 disabled:opacity-60"
            >
              {isCreating ? "Criando..." : "Começar juntos"}
            </button>
          </div>
        )}
      </form>

      {readings.length === 0 ? (
        <div className="rounded-3xl border border-border bg-surface p-8 text-center shadow-cozy">
          <p className="font-serif text-lg font-semibold text-ink">
            Nenhuma leitura em dupla ativa
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Escolham um título acima para acompanhar o progresso dos dois.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {readings.map((duo) => {
            const activeParticipants = duo.participants.filter(
              (p) => p.currentProgress !== null
            );
            const combinedPercent =
              duo.work.total &&
              duo.work.total > 0 &&
              activeParticipants.length > 0
                ? Math.min(
                    100,
                    Math.round(
                      (activeParticipants.reduce(
                        (sum, p) => sum + (p.currentProgress ?? 0),
                        0
                      ) /
                        activeParticipants.length /
                        duo.work.total) *
                        100
                    )
                  )
                : null;

            const myParticipant = duo.participants.find(
              (p) => p.profileId === currentProfileId
            );

            return (
              <section
                key={duo.id}
                className="grid grid-cols-1 gap-5 rounded-3xl border border-border bg-surface p-5 shadow-cozy lg:grid-cols-2"
              >
                <div>
                  <div className="flex gap-4">
                    <div className="w-28 shrink-0">
                      <WorkCover
                        title={duo.work.title}
                        author={duo.work.author}
                        type={duo.work.type}
                        coverUrl={duo.work.coverUrl}
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-between">
                      <div>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                            duo.isActive
                              ? "bg-accent text-accent-ink"
                              : "bg-primary-soft text-primary"
                          }`}
                        >
                          {duo.isActive ? "Leitura conjunta" : "Encerrada"}
                        </span>
                        <h3 className="mt-2 font-serif text-xl font-semibold text-ink">
                          {duo.work.title}
                        </h3>
                        {duo.work.author && (
                          <p className="text-xs text-ink-muted">
                            {duo.work.author}
                          </p>
                        )}
                      </div>

                      {combinedPercent !== null && (
                        <div className="mt-3">
                          <p className="text-xs font-bold text-primary">
                            {combinedPercent}% combinado
                          </p>
                          <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-primary-soft">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${combinedPercent}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Progresso individual dos dois */}
                  <div className="mt-4 flex flex-col gap-2.5 border-t border-border/70 pt-4">
                    {duo.participants.map((p) => (
                      <div
                        key={p.profileId}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-bg px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ${
                              p.color === "yellow"
                                ? "bg-accent text-accent-ink"
                                : "bg-primary text-white"
                            }`}
                          >
                            {p.name.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="text-sm font-extrabold text-ink">
                            {p.name}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-ink-muted">
                          {p.currentProgress !== null
                            ? formatProgressLabel(
                                p.currentProgress,
                                duo.work.total,
                                duo.work.unit
                              )
                            : "Ainda não iniciou"}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {myParticipant?.shelfItemId ? (
                      <Link
                        href={`/item/${myParticipant.shelfItemId}`}
                        className="inline-flex min-h-11 items-center rounded-2xl bg-primary px-4 text-xs font-extrabold text-white shadow-cozy"
                      >
                        Atualizar minha leitura
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleJoinReading(duo.work.id)}
                        className="min-h-11 rounded-2xl bg-primary px-4 text-xs font-extrabold text-white shadow-cozy"
                      >
                        Entrar nesta leitura
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busyDuoId === duo.id}
                      onClick={() =>
                        void handleToggleActive(duo.id, !duo.isActive)
                      }
                      className="min-h-11 rounded-2xl border border-border bg-bg px-4 text-xs font-bold text-ink-muted"
                    >
                      {duo.isActive ? "Encerrar dupla" : "Reabrir dupla"}
                    </button>
                  </div>
                </div>

                {/* Mural de comentários */}
                <div className="flex flex-col justify-between border-t border-border/70 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
                  <div>
                    <h4 className="font-serif text-lg font-semibold text-ink">
                      Comentários de vocês
                    </h4>

                    {duo.comments.length === 0 ? (
                      <p className="mt-2 text-sm text-ink-muted">
                        Nenhum comentário ainda. Compartilhem suas impressões!
                      </p>
                    ) : (
                      <ul className="mt-3 flex max-h-60 flex-col gap-2.5 overflow-y-auto pr-1">
                        {duo.comments.map((comment) => (
                          <li
                            key={comment.id}
                            className="rounded-2xl bg-bg p-3 text-sm"
                          >
                            <p className="text-xs font-extrabold text-primary">
                              {comment.profileName}
                            </p>
                            <p className="mt-0.5 text-ink">{comment.text}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <form
                    onSubmit={(e) => void handlePostComment(e, duo.id)}
                    className="mt-4 flex gap-2"
                  >
                    <input
                      type="text"
                      maxLength={1000}
                      value={commentByDuo[duo.id] ?? ""}
                      onChange={(e) =>
                        setCommentByDuo((prev) => ({
                          ...prev,
                          [duo.id]: e.target.value,
                        }))
                      }
                      placeholder="Escreva um comentário..."
                      className="min-h-11 flex-1 rounded-2xl border border-border bg-bg px-3.5 text-sm text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={busyDuoId === duo.id}
                      className="min-h-11 shrink-0 rounded-2xl bg-primary-soft px-4 text-xs font-extrabold text-primary"
                    >
                      Enviar
                    </button>
                  </form>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

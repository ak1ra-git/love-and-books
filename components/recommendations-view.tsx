"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { WorkCover } from "@/components/work-cover";
import type {
  RecommendableWorkOption,
  RecommendationEntry,
} from "@/lib/couple/queries";
import { getOfflineWriteError } from "@/lib/network";

interface RecommendationsViewProps {
  partnerName: string | null;
  initialReceived: RecommendationEntry[];
  initialSent: RecommendationEntry[];
  myWorks: RecommendableWorkOption[];
}

const STATUS_BADGE: Record<
  RecommendationEntry["status"],
  { label: string; isAccent: boolean }
> = {
  new: { label: "Nova", isAccent: true },
  accepted: { label: "Aceita", isAccent: false },
  dismissed: { label: "Dispensada", isAccent: false },
};

/**
 * Tela de Recomendações (`/recomendacoes`):
 * permite indicar obras ao parceiro e aceitar sugestões direto na estante.
 */
export function RecommendationsView({
  partnerName,
  initialReceived,
  initialSent,
  myWorks,
}: RecommendationsViewProps) {
  const router = useRouter();
  const [received, setReceived] =
    useState<RecommendationEntry[]>(initialReceived);
  const sent = initialSent;
  const [selectedWorkId, setSelectedWorkId] = useState(
    myWorks[0]?.workId ?? ""
  );
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedWorkId) return;

    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setFeedback(offlineError);
      return;
    }

    setIsSending(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workId: selectedWorkId,
          message: message.trim() || null,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        partnerName?: string;
      };

      if (!response.ok || !data.ok) {
        setFeedback(data.error ?? "Não foi possível enviar a recomendação.");
        return;
      }

      setMessage("");
      setFeedback(
        `Recomendação enviada para ${data.partnerName ?? partnerName ?? "seu par"}!`
      );
      router.refresh();
    } catch {
      setFeedback("Sem conexão para enviar agora.");
    } finally {
      setIsSending(false);
    }
  }

  async function handleRespond(
    recId: string,
    status: "accepted" | "dismissed"
  ) {
    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setFeedback(offlineError);
      return;
    }

    setBusyId(recId);
    setFeedback(null);

    try {
      const response = await fetch(`/api/recommendations/${recId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      if (!response.ok) {
        setFeedback("Não foi possível atualizar a indicação.");
        return;
      }

      setReceived((prev) =>
        prev.map((item) =>
          item.id === recId ? { ...item, status } : item
        )
      );
      setFeedback(
        status === "accepted"
          ? "Obra salva em Quero ler na sua estante!"
          : "Indicação dispensada."
      );
      router.refresh();
    } catch {
      setFeedback("Erro de conexão ao responder.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Recomendações ✧
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Livros e mangás que um gostaria de indicar para o outro.
        </p>
      </section>

      {feedback && (
        <div
          role="status"
          className="rounded-2xl border border-primary/30 bg-primary-soft px-4 py-3 text-sm font-semibold text-ink"
        >
          {feedback}
        </div>
      )}

      {/* Nova indicação */}
      <form
        onSubmit={(e) => void handleSend(e)}
        className="flex flex-col gap-3.5 rounded-3xl border border-border bg-surface p-5 shadow-cozy"
      >
        <h2 className="font-serif text-xl font-semibold text-ink">
          Indicar para {partnerName ?? "seu par"}
        </h2>

        {myWorks.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Adicione uma obra à sua estante primeiro para poder recomendar.
          </p>
        ) : (
          <>
            <select
              value={selectedWorkId}
              onChange={(e) => setSelectedWorkId(e.target.value)}
              aria-label="Obra para recomendar"
              className="min-h-11 rounded-2xl border border-border bg-bg px-3.5 text-sm font-semibold text-ink focus:border-primary focus:outline-none"
            >
              {myWorks.map((work) => (
                <option key={work.workId} value={work.workId}>
                  {work.title}
                </option>
              ))}
            </select>

            <input
              type="text"
              maxLength={400}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Recadinho opcional (ex.: Acho que você vai amar o final!)"
              className="min-h-11 rounded-2xl border border-border bg-bg px-3.5 text-sm text-ink placeholder:text-ink-muted/60 focus:border-primary focus:outline-none"
            />

            <button
              type="submit"
              disabled={isSending}
              className="min-h-11 self-end rounded-2xl bg-primary px-5 text-sm font-bold text-white shadow-cozy transition-transform active:scale-95 disabled:opacity-60"
            >
              {isSending
                ? "Enviando..."
                : `Enviar para ${partnerName ?? "parceiro"} ♡`}
            </button>
          </>
        )}
      </form>

      {/* Recebidas vs Enviadas */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Recebidas para você
          </h2>

          {received.length === 0 ? (
            <div className="mt-4 rounded-2xl bg-bg/60 p-5 text-center">
              <p className="text-sm text-ink-muted">
                Nenhuma indicação recebida ainda.
              </p>
              <Link
                href="/explorar"
                className="mt-3 inline-flex min-h-11 items-center rounded-2xl bg-primary-soft px-4 text-xs font-extrabold text-primary"
              >
                Explorar novas obras
              </Link>
            </div>
          ) : (
            <ul className="mt-4 flex flex-col gap-3.5">
              {received.map((rec) => {
                const badge = STATUS_BADGE[rec.status];
                return (
                  <li
                    key={rec.id}
                    className="rounded-2xl border border-border/80 bg-bg/60 p-3.5"
                  >
                    <div className="grid grid-cols-[64px_1fr] gap-3">
                      <WorkCover
                        title={rec.work.title}
                        author={rec.work.author}
                        type={rec.work.type}
                        coverUrl={rec.work.coverUrl}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                              badge.isAccent
                                ? "bg-accent text-accent-ink"
                                : "bg-primary-soft text-primary"
                            }`}
                          >
                            {badge.label}
                          </span>
                          <span className="text-[11px] font-bold text-ink-muted">
                            De {rec.fromProfile.name}
                          </span>
                        </div>
                        <h3 className="mt-1.5 truncate font-serif text-base font-semibold text-ink">
                          {rec.work.title}
                        </h3>
                        {rec.message && (
                          <p className="mt-1 text-xs italic text-ink-muted">
                            &ldquo;{rec.message}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>

                    {rec.status === "new" && (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={busyId === rec.id}
                          onClick={() => void handleRespond(rec.id, "dismissed")}
                          className="min-h-10 rounded-xl border border-border bg-surface text-xs font-bold text-ink-muted"
                        >
                          Agora não
                        </button>
                        <button
                          type="button"
                          disabled={busyId === rec.id}
                          onClick={() => void handleRespond(rec.id, "accepted")}
                          className="min-h-10 rounded-xl bg-primary text-xs font-bold text-white shadow-cozy"
                        >
                          + Aceitar na estante
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-3xl border border-border bg-surface p-5 shadow-cozy">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Enviadas por você
          </h2>

          {sent.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">
              Você ainda não enviou nenhuma indicação.
            </p>
          ) : (
            <ul className="mt-4 flex flex-col gap-3">
              {sent.map((rec) => {
                const badge = STATUS_BADGE[rec.status];
                return (
                  <li
                    key={rec.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-bg/60 p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-serif text-sm font-semibold text-ink">
                        {rec.work.title}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        Para {rec.toProfile.name}
                        {rec.message ? ` · "${rec.message}"` : ""}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        badge.isAccent
                          ? "bg-accent text-accent-ink"
                          : "bg-primary-soft text-primary"
                      }`}
                    >
                      {badge.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

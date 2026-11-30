"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { WorkCover } from "@/components/work-cover";
import type { CoupleOverviewData } from "@/lib/couple/queries";
import { getOfflineWriteError } from "@/lib/network";
import {
  calculateProgressPercent,
  formatProgressLabel,
  SHELF_STATUS_LABELS,
} from "@/lib/shelf/constants";

interface CoupleSpaceViewProps {
  data: CoupleOverviewData;
}

/**
 * Tela de Modo Casal (`/casal`):
 * reúne estatísticas compartilhadas e exibe as duas estantes lado a lado.
 */
export function CoupleSpaceView({ data }: CoupleSpaceViewProps) {
  const router = useRouter();
  const [myWorkIds, setMyWorkIds] = useState<Set<string>>(
    () => new Set(data.myWorkIds)
  );
  const [addingWorkId, setAddingWorkId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const namesTitle =
    data.profiles.length >= 2
      ? `${data.profiles[0].name} & ${data.profiles[1].name}`
      : "Nosso espaço";

  async function handleCopyToMyShelf(workId: string, title: string) {
    const offlineError = getOfflineWriteError();
    if (offlineError) {
      setFeedback(offlineError);
      return;
    }

    setAddingWorkId(workId);
    setFeedback(null);

    try {
      const response = await fetch("/api/couple/add-work", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId, status: "want" }),
      });

      const result = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !result.ok) {
        setFeedback(result.error ?? "Não foi possível adicionar.");
        return;
      }

      setMyWorkIds((prev) => new Set(prev).add(workId));
      setFeedback(`"${title}" adicionado em Quero ler na sua estante!`);
      router.refresh();
    } catch {
      setFeedback("Sem conexão para adicionar agora.");
    } finally {
      setAddingWorkId(null);
    }
  }

  return (
    <div className="animate-cozy-in flex flex-col gap-6">
      <section>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Nosso espaço <span className="animate-cozy-heart text-primary">♡</span>
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Duas estantes, uma história compartilhada.
        </p>

        <div className="relative mt-4 overflow-hidden rounded-3xl bg-gradient-to-br from-[#35234B] to-[#7951A2] p-6 text-white shadow-cozy transition-transform duration-300 hover:-translate-y-0.5">
          <span
            aria-hidden="true"
            className="animate-cozy-float pointer-events-none absolute top-4 right-5 text-lg text-accent/80 select-none"
          >
            ✦
          </span>
          <h2 className="font-serif text-2xl font-semibold md:text-3xl">
            {namesTitle}
          </h2>
          <p className="mt-1.5 text-sm text-white/85">
            Construindo nossa biblioteca, uma história de cada vez.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
        {[
          {
            label: "Obras do casal",
            value: data.stats.totalWorks,
            accent: false,
          },
          {
            label: "Indicações novas",
            value: data.stats.pendingRecommendations,
            accent: true,
          },
          {
            label: "Leituras em dupla",
            value: data.stats.activeDuos,
            accent: false,
          },
          {
            label: "Concluídos juntos",
            value: data.stats.totalDone,
            accent: true,
          },
        ].map((stat, idx) => (
          <div
            key={stat.label}
            style={{ animationDelay: `${idx * 55}ms` }}
            className="animate-cozy-in rounded-2xl border border-border bg-surface p-4 shadow-cozy transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40"
          >
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                stat.accent
                  ? "bg-accent text-accent-ink"
                  : "bg-primary-soft text-primary"
              }`}
            >
              {stat.label}
            </span>
            <p className="mt-2 font-serif text-3xl font-semibold text-ink">
              {stat.value}
            </p>
          </div>
        ))}
      </section>

      {feedback && (
        <div
          role="status"
          className="rounded-2xl border border-primary/30 bg-primary-soft px-4 py-3 text-sm font-semibold text-ink"
        >
          {feedback}
        </div>
      )}

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {data.profiles.map((partner) => {
          const isMe = partner.id === data.currentProfileId;
          return (
            <div
              key={partner.id}
              className="rounded-3xl border border-border bg-surface p-5 shadow-cozy"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-full text-sm font-extrabold ${
                      partner.color === "yellow"
                        ? "bg-accent text-accent-ink"
                        : "bg-primary text-white"
                    }`}
                  >
                    {partner.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-ink">
                      Estante de {partner.name}
                    </h2>
                    <p className="text-xs text-ink-muted">
                      {partner.items.length}{" "}
                      {partner.items.length === 1 ? "obra" : "obras"}
                    </p>
                  </div>
                </div>

                {isMe && (
                  <Link
                    href="/estante"
                    className="rounded-xl bg-primary-soft px-3 py-1.5 text-xs font-extrabold text-primary"
                  >
                    Abrir minha
                  </Link>
                )}
              </div>

              {partner.items.length === 0 ? (
                <div className="mt-4 rounded-2xl bg-bg/60 p-5 text-center">
                  <p className="text-sm text-ink-muted">
                    Nenhuma obra na estante de {partner.name} ainda.
                  </p>
                  {isMe && (
                    <Link
                      href="/explorar"
                      className="mt-3 inline-flex min-h-11 items-center rounded-2xl bg-primary px-4 text-xs font-extrabold text-white shadow-cozy"
                    >
                      Adicionar primeira obra
                    </Link>
                  )}
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {partner.items.slice(0, 6).map((item) => {
                    const percent = calculateProgressPercent(
                      item.currentProgress,
                      item.work.total
                    );
                    const progressText = formatProgressLabel(
                      item.currentProgress,
                      item.work.total,
                      item.work.unit
                    );
                    const alreadyMine = myWorkIds.has(item.work.id);

                    return (
                      <article
                        key={item.shelfItemId}
                        className="flex flex-col rounded-2xl border border-border/80 bg-bg/60 p-2.5"
                      >
                        {isMe ? (
                          <Link href={`/item/${item.shelfItemId}`}>
                            <WorkCover
                              title={item.work.title}
                              author={item.work.author}
                              type={item.work.type}
                              coverUrl={item.work.coverUrl}
                            />
                          </Link>
                        ) : (
                          <WorkCover
                            title={item.work.title}
                            author={item.work.author}
                            type={item.work.type}
                            coverUrl={item.work.coverUrl}
                          />
                        )}

                        <strong className="mt-2 truncate font-serif text-sm font-semibold text-ink">
                          {item.work.title}
                        </strong>
                        <p className="text-[11px] font-bold text-ink-muted">
                          {SHELF_STATUS_LABELS[item.status]} ·{" "}
                          {percent !== null ? `${percent}%` : progressText}
                        </p>

                        {!isMe && !alreadyMine && (
                          <button
                            type="button"
                            disabled={addingWorkId === item.work.id}
                            onClick={() =>
                              void handleCopyToMyShelf(
                                item.work.id,
                                item.work.title
                              )
                            }
                            className="mt-2 min-h-9 rounded-xl bg-primary-soft px-2.5 text-[11px] font-extrabold text-primary transition-transform active:scale-95"
                          >
                            {addingWorkId === item.work.id
                              ? "Salvando..."
                              : "+ Quero ler"}
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}

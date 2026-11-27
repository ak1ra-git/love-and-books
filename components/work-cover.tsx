"use client";

import { useState } from "react";
import { WORK_TYPE_LABELS, type WorkType } from "@/lib/shelf/constants";

interface WorkCoverProps {
  title: string;
  author: string | null;
  type: WorkType;
  coverUrl: string | null;
  priority?: boolean;
}

/**
 * Capa em proporção 2:3 de livro/mangá com cantos bem arredondados.
 * Caso não haja URL de capa (ou a imagem falhe), exibe uma capa tipográfica acolhedora.
 */
export function WorkCover({ title, author, type, coverUrl }: WorkCoverProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(coverUrl && failedUrl !== coverUrl);

  return (
    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl border border-border/70 bg-primary-soft shadow-cozy">
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverUrl!}
          alt={`Capa de ${title}`}
          loading="lazy"
          onError={() => setFailedUrl(coverUrl)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-primary-soft via-surface to-bg p-3.5">
          <span className="self-start rounded-full bg-accent px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-accent-ink uppercase">
            {WORK_TYPE_LABELS[type]}
          </span>
          <div>
            <p className="line-clamp-4 font-serif text-sm leading-snug font-semibold text-primary">
              {title}
            </p>
            {author && (
              <p className="mt-1 line-clamp-1 text-[11px] font-semibold text-ink-muted">
                {author}
              </p>
            )}
          </div>
        </div>
      )}

      {showImage && (
        <span className="absolute top-2 left-2 rounded-full bg-surface/90 px-2 py-0.5 text-[10px] font-extrabold text-primary backdrop-blur-xs">
          {WORK_TYPE_LABELS[type]}
        </span>
      )}
    </div>
  );
}

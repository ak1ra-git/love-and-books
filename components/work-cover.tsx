"use client";

import Image from "next/image";
import { useState } from "react";
import { WORK_TYPE_LABELS, type WorkType } from "@/lib/shelf/constants";

interface WorkCoverProps {
  title: string;
  author: string | null;
  type: WorkType;
  coverUrl: string | null;
}

const EDITORIAL_GRADIENTS = [
  "from-[#5B2E6E] to-[#9B6FC3]",
  "from-[#8D4C16] to-[#D9913B]",
  "from-[#285A50] to-[#6E9E76]",
  "from-[#211C49] to-[#6D5CA3]",
  "from-[#653D5D] to-[#B06C8A]",
  "from-[#1D3557] to-[#4A7BA7]",
];

const OPTIMIZED_REMOTE_HOSTS = new Set([
  "books.google.com",
  "books.googleusercontent.com",
  "lh3.googleusercontent.com",
  "img.anili.st",
]);

function isConfiguredRemoteHost(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return (
      OPTIMIZED_REMOTE_HOSTS.has(hostname) || hostname.endsWith(".anilist.co")
    );
  } catch {
    return false;
  }
}

function pickGradient(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  }
  return EDITORIAL_GRADIENTS[hash % EDITORIAL_GRADIENTS.length];
}

/**
 * Capa em proporção 2:3 com cantos bem arredondados.
 * Usa `next/image` otimizado para Google Books e AniList (e fallback seguro para URLs manuais).
 * Quando não há imagem externa, exibe uma capa editorial com gradiente literário quente.
 */
export function WorkCover({ title, author, type, coverUrl }: WorkCoverProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(coverUrl && failedUrl !== coverUrl);
  const useNextOptimizer = showImage && isConfiguredRemoteHost(coverUrl!);

  return (
    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-border/70 bg-primary-soft shadow-cozy">
      {showImage ? (
        <Image
          src={coverUrl!}
          alt={`Capa de ${title}`}
          fill
          sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 220px"
          loading="lazy"
          unoptimized={!useNextOptimizer}
          onError={() => setFailedUrl(coverUrl)}
          className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
        />
      ) : (
        <div
          className={`flex h-full w-full flex-col justify-between bg-gradient-to-br ${pickGradient(title)} p-3.5 text-white transition-transform duration-300 ease-out group-hover:scale-[1.03]`}
        >
          <span className="self-start rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-extrabold tracking-wide uppercase backdrop-blur-xs">
            {WORK_TYPE_LABELS[type]}
          </span>
          <div>
            <p className="line-clamp-4 font-serif text-sm leading-snug font-semibold">
              {title}
            </p>
            {author && (
              <p className="mt-1 line-clamp-1 text-[10px] font-bold tracking-wide text-white/80 uppercase">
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

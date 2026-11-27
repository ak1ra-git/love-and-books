import { APP_NAME, APP_TAGLINE } from "@/lib/constants";

interface BrandLogoProps {
  size?: "sm" | "lg";
  stacked?: boolean;
  showSlogan?: boolean;
}

/**
 * Símbolo minimalista do aplicativo: livro aberto com um coração sutil integrado na lombada.
 */
export function BrandMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Páginas abertas do livro */}
      <path
        d="M5 10.5C5 9.12 6.12 8 7.5 8H14.5C16.43 8 18 9.57 18 11.5V27.5C16.2 26.2 13.7 25.5 11 25.5H7.5C6.12 25.5 5 24.38 5 23V10.5Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M31 10.5C31 9.12 29.88 8 28.5 8H21.5C19.57 8 18 9.57 18 11.5V27.5C19.8 26.2 22.3 25.5 25 25.5H28.5C29.88 25.5 31 24.38 31 23V10.5Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Coração minimalista integrado acima do centro do livro */}
      <path
        d="M18 16.4C18 16.4 13.8 13.7 13.8 11.1C13.8 9.8 14.85 8.8 16.1 8.8C16.95 8.8 17.65 9.25 18 9.95C18.35 9.25 19.05 8.8 19.9 8.8C21.15 8.8 22.2 9.8 22.2 11.1C22.2 13.7 18 16.4 18 16.4Z"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * Logotipo tipográfico em Fraunces usando a constante central `APP_NAME` e `APP_TAGLINE`.
 */
export function BrandLogo({
  size = "sm",
  stacked = false,
  showSlogan = false,
}: BrandLogoProps) {
  const isLarge = size === "lg";
  const [leftWord, rightWord] = APP_NAME.split(" & ");

  return (
    <div
      className={`inline-flex ${
        stacked
          ? "flex-col items-center text-center gap-1"
          : "items-center gap-2.5"
      }`}
    >
      <span className="inline-flex items-center justify-center rounded-2xl bg-primary-soft p-2 text-primary">
        <BrandMark className={isLarge ? "h-7 w-7" : "h-5 w-5"} />
      </span>

      <div className="flex flex-col">
        <span
          className={`font-serif font-semibold tracking-tight text-ink ${
            isLarge ? "text-[26px] leading-tight" : "text-xl leading-none"
          }`}
        >
          {leftWord && rightWord ? (
            <>
              {leftWord} <span className="text-primary">&amp;</span> {rightWord}
            </>
          ) : (
            APP_NAME
          )}
        </span>
        {showSlogan && (
          <span className="mt-1 text-xs font-semibold text-ink-muted">
            {APP_TAGLINE}
          </span>
        )}
      </div>
    </div>
  );
}

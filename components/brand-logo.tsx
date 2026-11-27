interface BrandLogoProps {
  size?: "sm" | "lg";
}

/**
 * Logo tipográfico em Fraunces com "Love" e "Books" em roxo.
 * O "&" fica dentro de um selo amarelo com texto escuro por cima, respeitando a
 * regra de contraste do tema claro (amarelo nunca como cor de texto direta).
 */
export function BrandLogo({ size = "sm" }: BrandLogoProps) {
  const isLarge = size === "lg";

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-serif font-semibold tracking-tight text-primary ${
        isLarge ? "text-3xl" : "text-xl"
      }`}
    >
      <span>Love</span>
      <span
        className={`inline-flex items-center justify-center rounded-full bg-accent font-serif font-bold text-accent-ink shadow-xs ${
          isLarge ? "h-8 w-8 text-lg" : "h-6 w-6 text-sm"
        }`}
        aria-label="e"
      >
        &amp;
      </span>
      <span>Books</span>
    </span>
  );
}

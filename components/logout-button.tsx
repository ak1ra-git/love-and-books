"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface LogoutButtonProps {
  profileName: string;
  profileColor: "purple" | "yellow";
}

/**
 * Exibe o perfil ativo no cabeçalho e permite trocar de perfil encerrando o cookie atual.
 */
export function LogoutButton({
  profileName,
  profileColor,
}: LogoutButtonProps) {
  const router = useRouter();
  const [isLeaving, setIsLeaving] = useState(false);

  async function handleSwitchProfile() {
    setIsLeaving(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/entrar");
      router.refresh();
    }
  }

  const isYellow = profileColor === "yellow";

  return (
    <button
      type="button"
      onClick={() => void handleSwitchProfile()}
      disabled={isLeaving}
      title="Trocar perfil ou sair"
      aria-label={`Perfil ativo: ${profileName}. Toque para trocar de perfil.`}
      className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-1.5 text-xs font-bold text-ink shadow-cozy transition-transform active:scale-95 disabled:opacity-60"
    >
      <span
        className={`h-2.5 w-2.5 rounded-full ${
          isYellow ? "bg-accent" : "bg-primary"
        }`}
        aria-hidden="true"
      />
      <span className="max-w-[84px] truncate">{profileName}</span>
      <span className="text-ink-muted">· Trocar</span>
    </button>
  );
}

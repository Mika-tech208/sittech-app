"use client";

// Aviso de nova versão: guarda a versão publicada quando a aba abre e,
// a cada 5 min e ao voltar para a aba, confere de novo. Se mudou, pede
// para recarregar — abas antigas não ficam usando código de antes de uma
// publicação (ex.: mudanças coordenadas entre app e banco).
// Só exibe aviso; não recarrega sozinho (evita perder algo sendo digitado)
// e não muda nenhuma regra. Falha de rede é ignorada em silêncio.
import { useEffect, useRef, useState } from "react";

const INTERVALO_MS = 5 * 60 * 1000;

async function lerVersao(): Promise<string | null> {
  try {
    const r = await fetch("/api/versao", { cache: "no-store" });
    if (!r.ok) return null;
    const corpo = (await r.json()) as { versao?: unknown };
    return typeof corpo.versao === "string" && corpo.versao ? corpo.versao : null;
  } catch {
    return null;
  }
}

export function versaoMudou(inicial: string | null, atual: string | null): boolean {
  return inicial !== null && atual !== null && inicial !== atual;
}

export default function AvisoNovaVersao() {
  const inicial = useRef<string | null>(null);
  const [desatualizada, setDesatualizada] = useState(false);

  useEffect(() => {
    let ativo = true;
    const conferir = async () => {
      const atual = await lerVersao();
      if (!ativo) return;
      if (inicial.current === null) {
        inicial.current = atual;
        return;
      }
      if (versaoMudou(inicial.current, atual)) setDesatualizada(true);
    };
    void conferir();
    const timer = window.setInterval(conferir, INTERVALO_MS);
    const aoVoltar = () => {
      if (document.visibilityState === "visible") void conferir();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      ativo = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, []);

  if (!desatualizada) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        left: "50%",
        bottom: "calc(16px + env(safe-area-inset-bottom))",
        transform: "translateX(-50%)",
        zIndex: 10000,
        maxWidth: "min(560px, calc(100vw - 32px))",
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "12px 16px",
        borderRadius: 8,
        background: "#1D1D1B",
        color: "#FFFFFF",
        boxShadow: "0 4px 16px rgba(0,0,0,.35)",
        fontSize: 15,
        lineHeight: 1.4,
      }}
    >
      <span>O Sittech foi atualizado. Recarregue a página para continuar na versão nova.</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        style={{
          flexShrink: 0,
          minHeight: 44,
          padding: "0 16px",
          border: 0,
          borderRadius: 6,
          background: "#30B09B",
          color: "#1D1D1B",
          fontWeight: 600,
          fontSize: 15,
          cursor: "pointer",
        }}
      >
        Recarregar
      </button>
    </div>
  );
}

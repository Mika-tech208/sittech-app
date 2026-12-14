"use client";

// Aviso de nova versão: guarda a versão publicada quando a aba abre e,
// a cada 5 min e ao voltar para a aba, confere de novo. Se mudou, pede
// para recarregar — abas antigas não ficam usando código de antes de uma
// publicação (ex.: mudanças coordenadas entre app e banco).
// - Nunca recarrega sozinho: só quando a pessoa toca em "Recarregar".
// - Se houver campo digitado ainda na tela (formulário aberto, não gravado),
//   pede confirmação antes, para não perder nada.
// - "Depois" esconde o aviso até a próxima conferência.
// - Falha de rede é ignorada em silêncio (não mostra nada, não tenta em laço).
// Não muda nenhuma regra de negócio.
import { useEffect, useRef, useState, type CSSProperties } from "react";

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

type Campo = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function ehCampo(alvo: EventTarget | null): alvo is Campo {
  return (
    alvo instanceof HTMLInputElement ||
    alvo instanceof HTMLTextAreaElement ||
    alvo instanceof HTMLSelectElement
  );
}

/** Campo em que a pessoa mexeu e que ainda está na tela com conteúdo. */
export function campoComDadoPendente(c: Campo): boolean {
  if (!c.isConnected || c.disabled) return false;
  if (c instanceof HTMLInputElement && (c.type === "checkbox" || c.type === "radio")) {
    return c.checked !== c.defaultChecked;
  }
  return c.value.trim() !== "";
}

export default function AvisoNovaVersao() {
  const inicial = useRef<string | null>(null);
  const tocados = useRef<Set<Campo>>(new Set());
  const raiz = useRef<HTMLDivElement | null>(null);
  const [desatualizada, setDesatualizada] = useState(false);
  const [adiado, setAdiado] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  useEffect(() => {
    let ativo = true;
    const conferir = async () => {
      const atual = await lerVersao();
      if (!ativo) return;
      if (inicial.current === null) {
        inicial.current = atual;
        return;
      }
      if (versaoMudou(inicial.current, atual)) {
        setDesatualizada(true);
        setAdiado(false);
      }
    };
    const aoDigitar = (e: Event) => {
      if (ehCampo(e.target) && !raiz.current?.contains(e.target)) tocados.current.add(e.target);
    };
    void conferir();
    const timer = window.setInterval(conferir, INTERVALO_MS);
    const aoVoltar = () => {
      if (document.visibilityState === "visible") void conferir();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    document.addEventListener("input", aoDigitar, true);
    document.addEventListener("change", aoDigitar, true);
    return () => {
      ativo = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", aoVoltar);
      document.removeEventListener("input", aoDigitar, true);
      document.removeEventListener("change", aoDigitar, true);
    };
  }, []);

  if (!desatualizada || adiado) return null;

  const recarregar = () => {
    const pendente = [...tocados.current].some(campoComDadoPendente);
    if (pendente && !confirmar) {
      setConfirmar(true);
      return;
    }
    window.location.reload();
  };

  const botao = (destaque: boolean): CSSProperties => ({
    flexShrink: 0,
    minHeight: 44,
    padding: "0 16px",
    borderRadius: 6,
    border: destaque ? 0 : "1px solid rgba(255,255,255,.35)",
    background: destaque ? "#30B09B" : "transparent",
    color: destaque ? "#1D1D1B" : "#FFFFFF",
    fontFamily: "inherit",
    fontWeight: 600,
    fontSize: 15,
    cursor: "pointer",
  });

  return (
    <div
      ref={raiz}
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        left: "50%",
        bottom: "calc(16px + env(safe-area-inset-bottom))",
        transform: "translateX(-50%)",
        zIndex: 10000,
        width: "max-content",
        maxWidth: "min(640px, calc(100vw - 32px))",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 12,
        padding: "12px 16px",
        borderRadius: 8,
        background: "#1D1D1B",
        color: "#FFFFFF",
        boxShadow: "0 4px 16px rgba(0,0,0,.35)",
        fontFamily: "var(--font-schibsted-grotesk), 'Schibsted Grotesk', system-ui, sans-serif",
        fontSize: 15,
        lineHeight: 1.4,
      }}
    >
      <span style={{ flex: "1 1 260px" }}>
        {confirmar
          ? "Há informações digitadas que ainda não foram gravadas. Grave ou cancele antes de recarregar, ou elas serão perdidas."
          : "O Sittech foi atualizado. Recarregue a página para continuar na versão nova."}
      </span>
      {confirmar ? (
        <>
          <button type="button" style={botao(true)} onClick={() => setConfirmar(false)}>
            Voltar e gravar
          </button>
          <button type="button" style={botao(false)} onClick={recarregar}>
            Recarregar mesmo assim
          </button>
        </>
      ) : (
        <>
          <button type="button" style={botao(false)} onClick={() => setAdiado(true)}>
            Depois
          </button>
          <button type="button" style={botao(true)} onClick={recarregar}>
            Recarregar
          </button>
        </>
      )}
    </div>
  );
}

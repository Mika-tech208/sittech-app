"use client";

// Miniatura da foto do produto na lista (clique amplia) + visualizador em tela cheia. Sem foto: um quadro neutro discreto.
import { useEffect, useState } from "react";

export interface ImagemProdutoProps {
  url?: string;
  nome: string;
  tamanho?: number;
}

/**
 * Foto ampliada (modal compartilhado: Produtos e Previsão). Comportamento preservado: abre por cima de tudo, fecha com Esc ou com
 * clique em qualquer lugar, `data-testid="visualizador-imagem"`. Fase 5 (só apresentação): fundo Sittech Black, legenda com o nome,
 * botão "Fechar foto" com foco inicial, `aria-modal`, e o foco volta para quem abriu (a miniatura) ao fechar.
 * Estilos inline de propósito: o componente também aparece fora do escopo do Precision UI.
 * Fase 8 / Frente A (PR3/PR4): "Fechar foto" com 44 px e cores pelos tokens --px-console* (com o valor antigo de reserva fora do escopo).
 */
export function VisualizadorImagem({ url, nome, onFechar }: { url: string; nome: string; onFechar: () => void }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") onFechar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onFechar]);
  // quem tinha o foco ANTES do autoFocus do botão Fechar (capturado na 1ª renderização) recebe o foco de volta ao fechar
  const [origem] = useState(() => (typeof document !== "undefined" && document.activeElement instanceof HTMLElement ? document.activeElement : null));
  useEffect(() => () => { if (origem && origem.isConnected) origem.focus(); }, [origem]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Foto de ${nome}`}
      data-testid="visualizador-imagem"
      onClick={onFechar}
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(29,29,27,.88)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "zoom-out", padding: 24 }}
    >
      <button
        type="button"
        aria-label="Fechar foto"
        autoFocus
        onClick={onFechar}
        style={{ position: "absolute", top: 16, right: 16, width: 44, height: 44, display: "grid", placeItems: "center", padding: 0, borderRadius: 8, border: "1px solid rgba(255,255,255,.28)", background: "var(--px-console, #1D1D1B)", color: "var(--px-console-ink, #fff)", cursor: "pointer" }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
      </button>
      <figure style={{ margin: 0, display: "grid", gap: 10, justifyItems: "center", maxWidth: "min(90vw, 1100px)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária do Storage (não passa pelo otimizador de imagens) */}
        <img src={url} alt={nome} style={{ maxWidth: "min(90vw, 1100px)", maxHeight: "calc(90vh - 48px)", borderRadius: 8, background: "#fff", display: "block" }} />
        <figcaption style={{ display: "flex", gap: 14, alignItems: "baseline", flexWrap: "wrap", justifyContent: "center", color: "var(--px-console-ink, #fff)", fontSize: 14, lineHeight: 1.4 }}>
          <span style={{ fontWeight: 600 }}>{nome}</span>
          <span style={{ color: "var(--px-console-ink-2, rgba(255,255,255,.66))", fontSize: 12.5 }}>Esc ou clique para fechar</span>
        </figcaption>
      </figure>
    </div>
  );
}

/** Célula de tabela "foto + nome do produto" (Previsão: Itens previstos / Produzido fora da previsão). */
export function NomeComFoto({ nome, url, tamanho = 28 }: { nome: string; url?: string; tamanho?: number }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
      <ImagemProduto url={url} nome={nome} tamanho={tamanho} />
      <span style={{ minWidth: 0 }}>{nome}</span>
    </span>
  );
}

export default function ImagemProduto({ url, nome, tamanho = 44 }: ImagemProdutoProps) {
  const [aberta, setAberta] = useState(false);
  const quadro = { width: tamanho, height: tamanho, borderRadius: 6, flex: "0 0 auto", border: "1px solid var(--line)" } as const;
  if (!url) return <span data-testid="sem-imagem" aria-hidden style={{ ...quadro, display: "inline-block", background: "var(--surface-hover)" }} />;
  return (
    <>
      <button type="button" title="Ver foto" onClick={() => setAberta(true)} style={{ ...quadro, padding: 0, overflow: "hidden", cursor: "zoom-in", background: "#fff" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária do Storage */}
        <img src={url} alt={nome} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      </button>
      {aberta && <VisualizadorImagem url={url} nome={nome} onFechar={() => setAberta(false)} />}
    </>
  );
}

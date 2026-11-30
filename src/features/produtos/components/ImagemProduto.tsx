"use client";

// Miniatura da foto do produto na lista (clique amplia) + visualizador em tela cheia. Sem foto: um quadro neutro discreto.
import { useEffect, useState } from "react";

export interface ImagemProdutoProps {
  url?: string;
  nome: string;
  tamanho?: number;
}

export function VisualizadorImagem({ url, nome, onFechar }: { url: string; nome: string; onFechar: () => void }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") onFechar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onFechar]);
  return (
    <div
      role="dialog"
      aria-label={`Foto de ${nome}`}
      data-testid="visualizador-imagem"
      onClick={onFechar}
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,.8)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "zoom-out", padding: 24 }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária do Storage (não passa pelo otimizador de imagens) */}
      <img src={url} alt={nome} style={{ maxWidth: "90vw", maxHeight: "90vh", borderRadius: 8, background: "#fff" }} />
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

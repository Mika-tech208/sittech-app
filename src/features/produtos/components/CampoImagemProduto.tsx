"use client";

// Campo "Foto do produto" do formulário: escolher, trocar ou tirar a foto. Nada é enviado aqui — a foto escolhida fica guardada até "Salvar"/"Adicionar produto".
import { useEffect, useMemo, useRef, useState } from "react";
import { validarArquivoImagem } from "../imagem";

export type EscolhaImagem = { tipo: "manter" } | { tipo: "nova"; arquivo: File } | { tipo: "remover" };

export interface CampoImagemProdutoProps {
  /** foto atual do produto (edição) */
  urlAtual?: string;
  escolha: EscolhaImagem;
  onEscolha: (e: EscolhaImagem) => void;
}

export default function CampoImagemProduto({ urlAtual, escolha, onEscolha }: CampoImagemProdutoProps) {
  const input = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  // prévia local da foto escolhida (blob:), liberada quando a escolha muda ou o campo sai da tela
  const preview = useMemo(() => (escolha.tipo === "nova" ? URL.createObjectURL(escolha.arquivo) : null), [escolha]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const mostrada = escolha.tipo === "nova" ? preview : escolha.tipo === "remover" ? null : urlAtual ?? null;

  function escolher(arquivo: File | undefined) {
    if (!arquivo) return;
    const invalida = validarArquivoImagem(arquivo);
    setErro(invalida);
    if (!invalida) onEscolha({ tipo: "nova", arquivo });
  }

  return (
    <div className="stx-form-full" data-testid="campo-imagem-produto">
      <label className="stx-label">Foto do produto</label>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 96, height: 96, borderRadius: 8, border: "1px solid var(--line)", overflow: "hidden", background: mostrada ? "#fff" : "var(--surface-hover)", flex: "0 0 auto", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-3)", fontSize: 12 }}>
          {mostrada
            // eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:) ou URL assinada do Storage
            ? <img src={mostrada} alt="Foto do produto" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            : "sem foto"}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden data-testid="arquivo-imagem" onChange={(e) => { escolher(e.target.files?.[0]); e.target.value = ""; }} />
          <button type="button" className="stx-btn-secondary" onClick={() => input.current?.click()}>{mostrada ? "Trocar foto" : "Escolher foto"}</button>
          {mostrada && <button type="button" className="stx-btn-secondary" onClick={() => onEscolha({ tipo: "remover" })}>Tirar foto</button>}
          <span className="stx-prod-ref" style={{ marginLeft: 0 }}>JPG, PNG ou WebP. A foto é reduzida automaticamente.</span>
          {erro && <span role="alert" style={{ color: "var(--danger)", fontSize: 12 }}>{erro}</span>}
        </div>
      </div>
    </div>
  );
}

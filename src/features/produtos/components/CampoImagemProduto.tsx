"use client";

// Campo "Foto do produto" do formulário: escolher, trocar ou tirar a foto. Nada é enviado aqui — a foto escolhida fica guardada até "Salvar"/"Adicionar produto".
import { useEffect, useMemo, useRef, useState } from "react";
import { validarArquivoImagem } from "../imagem";
import { Button } from "@/components/precision";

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

  // Fase 4 (Precision UI): só a apresentação mudou (classes pxpr-foto*, botões do design system); textos, test ids, tipos aceitos,
  // validação (validarArquivoImagem) e o ciclo da prévia (blob:) são os mesmos.
  return (
    <div className="pxpr-foto" data-testid="campo-imagem-produto">
      <span className="pxpr-foto__l" id="pxpr-foto-rotulo">Foto do produto</span>
      <div className="pxpr-foto__c">
        <div className="pxpr-foto__q" data-vazia={mostrada ? undefined : true}>
          {mostrada
            // eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:) ou URL assinada do Storage
            ? <img src={mostrada} alt="Foto do produto" />
            : "sem foto"}
        </div>
        <div className="pxpr-foto__acoes" role="group" aria-labelledby="pxpr-foto-rotulo">
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden data-testid="arquivo-imagem" onChange={(e) => { escolher(e.target.files?.[0]); e.target.value = ""; }} />
          <span className="pxpr-foto__bts">
            <Button onClick={() => input.current?.click()}>{mostrada ? "Trocar foto" : "Escolher foto"}</Button>
            {mostrada && <Button variant="ghost" onClick={() => onEscolha({ tipo: "remover" })}>Tirar foto</Button>}
          </span>
          <span className="pxpr-foto__dica">JPG, PNG ou WebP. A foto é reduzida automaticamente.</span>
          {erro && <span role="alert" className="pxpr-foto__erro"><span aria-hidden="true">▲ </span>{erro}</span>}
        </div>
      </div>
    </div>
  );
}

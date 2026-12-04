"use client";

// "Itens previstos" (tabela de comparação) — visão consolidada por produto: Previsto, Possível (capacidade — calcularCapacidadeMaximaSemana,
// inalterado), Apontado real, Falta e % concluído.
//
// ANDAMENTO = APONTADO REAL (Produção Real; só produção boa da última etapa válida do produto — ver apontadoReal.ts). Falta = max(Previsto − Apontado, 0);
// % = Apontado / Previsto, sem teto em 100. Falta total = soma das faltas por produto (excedente de um não compensa falta de outro). O Realizado digitado à mão NÃO aparece nem soma aqui (ver progressoSemana.ts). Possível é capacidade, não andamento.
// A barra representa Apontado/Previsto: passa de 100% no texto, e a barra visual para no limite do componente.
// PRODUTO ENCERRADO NA SEMANA: Previsto mostra a meta ORIGINAL, Apontado mostra o que foi produzido antes do encerramento (sem "+acima"), Falta = 0 e a coluna % vira o selo ENCERRADO.
// O saldo cancelado NÃO é falta. O % do Total = apontado real ÷ previsto OPERACIONAL (o cancelado sai da obrigação).
//
// Precision UI (tabela integrada, 04/12) — SÓ APRESENTAÇÃO: as células, o total, os avisos e o "Produzido fora da previsão" foram
// separados em partes exportadas (mesmo JSX), para a tabela integrada da Previsão montar a linha de cada item com as MESMAS células.
// O componente padrão abaixo monta exatamente o mesmo HTML de antes com essas partes.

import type { ReactNode } from "react";
import type { ProdutoProgramado, ProdutoNaoPrevisto, ResumoProgramacaoPecas } from "@/features/previsao/progressoSemana";
import { formatQtd } from "@/lib/format";
import { formatPct } from "@/features/previsao/formatPct";
import IndicadorIndisponivel from "@/features/produto-canonico/components/IndicadorIndisponivel";
import { NomeComFoto } from "@/features/produtos/components/ImagemProduto";

export interface ProdutosProgramadosProps {
  produtos: ProdutoProgramado[];
  naoPrevistos: ProdutoNaoPrevisto[];
  resumoPecas: ResumoProgramacaoPecas;
  apontadoIndisponivel?: string | null; // mensagem quando o apontado real não pôde ser carregado
  /** foto de cada produto (produtoId -> URL assinada); ausente = quadro neutro */
  fotos?: Record<string, string>;
}

const qtdOuTraco = (v: number | null) => (v === null ? "—" : formatQtd(v));

/** Células de UMA linha de andamento (mesmo JSX da tabela). `titulo` = dica da linha do produto encerrado. */
export interface CelulasAndamento {
  titulo?: string;
  nome: ReactNode;
  previsto: ReactNode;
  possivel: ReactNode;
  apontado: ReactNode;
  falta: ReactNode;
  pct: ReactNode;
}

export function cabecalhoAndamento() {
  return {
    produto: <span>Produto</span>,
    previsto: <span className="num">Previsto</span>,
    possivel: <span className="num" title="Capacidade (atingibilidade) — não é andamento.">Possível</span>,
    apontado: <span className="num" title="Produção concluída calculada automaticamente pelos apontamentos da última etapa do roteiro (peças boas: produzido − refugo). Atualiza sozinho quando um apontamento é registrado ou corrigido.">Apontado real</span>,
    falta: <span className="num">Falta</span>,
    pct: <span className="num">%</span>,
  };
}

export function celulasAndamento(p: ProdutoProgramado, fotos: Record<string, string> = {}): CelulasAndamento {
  const pctBarra = p.concluidoPct === null ? 0 : Math.min(100, Math.max(0, p.concluidoPct));
  if (p.encerrado) {
    return {
      titulo: `${formatQtd(p.previsto)} previstos originalmente · ${qtdOuTraco(p.apontadoReal)} produzidas antes do encerramento · ${qtdOuTraco(p.cancelado)} canceladas (não é falta)`,
      nome: <NomeComFoto nome={p.produtoNome} url={fotos[p.produtoId]} />,
      previsto: <span className="num">{formatQtd(p.previsto)}</span>,
      possivel: <span className="num" style={{ color: "var(--text-3)" }}>—</span>,
      apontado: (
        <span className="num" style={{ color: "var(--accent)" }}>
          {qtdOuTraco(p.apontadoReal)}
          <span style={{ color: "var(--text-3)", marginLeft: 4, fontSize: 11 }}>produzidas antes do encerramento</span>
        </span>
      ),
      falta: <span className="num" style={{ color: "var(--text-3)" }}>{qtdOuTraco(p.falta)}</span>,
      pct: <span className="stx-prev-bar-cell"><span className="stx-badge" style={{ background: "rgba(150,150,150,0.18)", color: "var(--text-2)" }}>ENCERRADO</span></span>,
    };
  }
  return {
    nome: <NomeComFoto nome={p.produtoNome} url={fotos[p.produtoId]} />,
    previsto: <span className="num">{formatQtd(p.previsto)}</span>,
    possivel: <span className="num">{qtdOuTraco(p.possivel)}</span>,
    apontado: (
      <span className="num" style={{ color: "var(--accent)" }}>
        {p.apontadoAmbiguoPecas > 0 && (
          <span title={`${formatQtd(p.apontadoAmbiguoPecas)} peças de apontamentos feitos antes de uma alteração do roteiro NÃO foram contadas (não dá para saber com segurança se eram da etapa final).`} style={{ color: "var(--warning)", marginRight: 4, cursor: "help", fontSize: 11 }}>⚠</span>
        )}
        {qtdOuTraco(p.apontadoReal)}
        {p.excedente !== null && p.excedente > 0 && (
          <span title={`Produção ${formatQtd(p.excedente)} peças acima do previsto deste item.`} style={{ color: "var(--warning)", marginLeft: 4, cursor: "help", fontSize: 11 }}>+{formatQtd(p.excedente)} acima</span>
        )}
      </span>
    ),
    falta: <span className="num" style={{ color: p.falta !== null && p.falta > 0 ? "var(--warning)" : "var(--text-3)" }}>{qtdOuTraco(p.falta)}</span>,
    pct: (
      <span className="stx-prev-bar-cell">
        <span className="num">{formatPct(p.concluidoPct)}</span>
        <span className="stx-prev-bar-track">
          <span className="stx-prev-bar-fill" style={{ width: `${pctBarra}%`, background: p.concluidoPct !== null && p.concluidoPct >= 100 ? "var(--accent)" : "var(--text-3)" }} />
        </span>
      </span>
    ),
  };
}

/** Linha Total (mesmo JSX); null quando a tabela não mostra total. */
export function celulasTotalAndamento(resumoPecas: ResumoProgramacaoPecas) {
  if (!(resumoPecas.totalPrevisto > 0)) return null;
  return {
    rotulo: <span>Total</span>,
    previsto: <span className="num">{formatQtd(resumoPecas.totalPrevisto)}</span>,
    possivel: <span className="num">{qtdOuTraco(resumoPecas.totalPossivel)}</span>,
    apontado: <span className="num">{qtdOuTraco(resumoPecas.totalApontadoReal)}</span>,
    falta: <span className="num">{qtdOuTraco(resumoPecas.totalFalta)}</span>,
    pct: <span className="num">{formatPct(resumoPecas.concluidoPct)}</span>,
  };
}

export function AvisoApontadoIndisponivel({ mensagem }: { mensagem?: string | null }) {
  return mensagem ? <p className="stx-prev-ref" style={{ color: "var(--danger)", margin: "0 0 10px" }}>{mensagem} Falta e % ficam indisponíveis até carregar.</p> : null;
}

export function PossivelIndisponivel({ produtos }: { produtos: ProdutoProgramado[] }) {
  return produtos.some((p) => p.possivel === null) ? <IndicadorIndisponivel titulo="Possível" /> : null;
}

/** Avisos sob a tabela: produtos encerrados e produção acima do previsto (mesmos textos). */
export function AvisosRodapeAndamento({ resumoPecas }: { resumoPecas: ResumoProgramacaoPecas }) {
  return (
    <>
      {resumoPecas.itensEncerrados > 0 && (
        <p className="stx-prev-ref" style={{ margin: "8px 0 0" }}>
          {resumoPecas.itensEncerrados} produto{resumoPecas.itensEncerrados === 1 ? "" : "s"} encerrado{resumoPecas.itensEncerrados === 1 ? "" : "s"} na semana: {qtdOuTraco(resumoPecas.totalApontadoEncerrados)} peças produzidas antes do encerramento (já somadas no Apontado real) e {qtdOuTraco(resumoPecas.totalCancelado)} canceladas — o cancelado não conta como falta. O % do Total é calculado sobre o previsto operacional ({qtdOuTraco(resumoPecas.totalPrevistoOperacional)}).
        </p>
      )}
      {resumoPecas.totalExcedente !== null && resumoPecas.totalExcedente > 0 && (
        <p className="stx-prev-ref" style={{ margin: "8px 0 0", color: "var(--warning)" }}>
          Produção acima do previsto em {resumoPecas.itensComExcedente} produto{resumoPecas.itensComExcedente === 1 ? "" : "s"} (+{formatQtd(resumoPecas.totalExcedente)} peças no total). O excedente não compensa a falta de outro produto: Falta total = soma das faltas por produto.
        </p>
      )}
    </>
  );
}

/** "Produzido fora da previsão": produção sem item previsto (não há id de item para casar) — linhas próprias, como sempre. */
export function ForaDaPrevisao({ naoPrevistos, fotos = {} }: { naoPrevistos: ProdutoNaoPrevisto[]; fotos?: Record<string, string> }) {
  if (naoPrevistos.length === 0) return null;
  return (
    <div style={{ marginTop: 28 }}>
      <p className="stx-prev-section-title" style={{ fontSize: 14 }}>Produzido fora da previsão</p>
      <p className="stx-prev-ref" style={{ margin: "4px 0 10px" }}>
        Teve apontado real essa semana, mas não estava programado — não conta pra nenhum número acima.
      </p>
      {naoPrevistos.map((p) => (
        <div className="stx-prev-table-row" key={p.produtoId} style={{ gridTemplateColumns: "1.7fr 90px" }}>
          <NomeComFoto nome={p.produtoNome} url={fotos[p.produtoId]} />
          <span className="num">{formatQtd(p.apontadoReal)}</span>
        </div>
      ))}
    </div>
  );
}

export default function ProdutosProgramados({ produtos, naoPrevistos, resumoPecas, apontadoIndisponivel, fotos = {} }: ProdutosProgramadosProps) {
  if (produtos.length === 0) return null;
  const cab = cabecalhoAndamento();
  const total = celulasTotalAndamento(resumoPecas);

  return (
    <div className="stx-prev-section">
      <div className="stx-prev-section-head">
        <h2 className="stx-prev-section-title">Itens previstos</h2>
      </div>
      <AvisoApontadoIndisponivel mensagem={apontadoIndisponivel} />

      <div className="stx-prev-table-head">
        {cab.produto}
        {cab.previsto}
        {cab.possivel}
        {cab.apontado}
        {cab.falta}
        {cab.pct}
      </div>

      {produtos.map((p) => {
        const c = celulasAndamento(p, fotos);
        return (
          <div className="stx-prev-table-row" key={p.itemId} title={c.titulo}>
            {c.nome}
            {c.previsto}
            {c.possivel}
            {c.apontado}
            {c.falta}
            {c.pct}
          </div>
        );
      })}

      <PossivelIndisponivel produtos={produtos} />

      {total && (
        <div className="stx-prev-table-row total">
          {total.rotulo}
          {total.previsto}
          {total.possivel}
          {total.apontado}
          {total.falta}
          {total.pct}
        </div>
      )}
      <AvisosRodapeAndamento resumoPecas={resumoPecas} />

      <ForaDaPrevisao naoPrevistos={naoPrevistos} fotos={fotos} />
    </div>
  );
}

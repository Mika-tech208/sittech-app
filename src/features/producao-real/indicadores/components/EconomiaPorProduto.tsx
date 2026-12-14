"use client";

// Economia por produto — custo industrial aproximado, margem de
// processamento e possível restrição operacional. Tudo consumido pronto
// de economico.ts (calcularEconomicoPorProduto), nenhuma fórmula aqui.
//
// Confiança (§8 da decisão): custo industrial/margem são sempre
// "aproximação" (agregado por período, sem rastreamento de lote — ver
// cabeçalho de economico.ts) e a possível restrição é sempre "estimativa"
// — ambos os rótulos aparecem só no detalhe expandido de cada linha, não
// como badge repetido em cada número.

import { useState } from "react";
import IndicadorIndisponivel from "@/features/produto-canonico/components/IndicadorIndisponivel";
import type { EconomicoProduto, MargemProcessamento } from "@/features/producao-real/indicadores/economico";
import { formatarBRLIndicador, formatarPecas, formatarPercentualIndicador } from "@/features/producao-real/indicadores/format";
import AvisoPrecoOculto from "@/components/shared/AvisoPrecoOculto";

// Cada linha é uma grade separada: com "1fr" (mínimo = conteúdo) a largura das colunas mudava de linha para linha
// e o cabeçalho ficava desalinhado (tablet). minmax(0, …) torna as colunas iguais em todas as linhas.
const TEMPLATE_COLUNAS = "minmax(0, 1.6fr) repeat(7, minmax(0, 1fr))";
// V15 (02/12): sem autorização de preço, receita e margem (derivadas do preço de venda) saem da tabela.
const TEMPLATE_COLUNAS_SEM_PRECO = "minmax(0, 1.6fr) repeat(2, minmax(0, 1fr))";
const TEMPLATE_COLUNAS_RESTRICAO = "minmax(0, 1.4fr) repeat(4, minmax(0, 1fr))";

// D4 (Fase 10): diz de onde veio a receita estimada por peça quando não é a média completa dos preços congelados.
function NotaReceitaPorPeca({ margem }: { margem: MargemProcessamento }) {
  let nota: string | null = null;
  if (margem.origemReceitaPorPeca === "ultimo_preco_congelado") nota = "último preço congelado (sem peça acabada)";
  else if (margem.coberturaPrecoPct !== null && margem.coberturaPrecoPct < 100) nota = `preço em ${formatarPercentualIndicador(margem.coberturaPrecoPct)} das peças acabadas`;
  if (!nota) return null;
  return <small style={{ display: "block", fontFamily: "inherit", opacity: 0.75, whiteSpace: "normal" }}>{nota}</small>;
}

export default function EconomiaPorProduto({ itens, verPreco = true }: { itens: EconomicoProduto[]; verPreco?: boolean }) {
  const colunas = verPreco ? TEMPLATE_COLUNAS : TEMPLATE_COLUNAS_SEM_PRECO;
  const [expandido, setExpandido] = useState<string | null>(null);

  if (itens.length === 0) return <div className="stx-empty">Nenhum apontamento no período/filtro.</div>;

  return (
    <div className="stx-section">
      <p className="stx-panel-title">Economia por produto</p>
      <p className="stx-panel-sub">
        Custo industrial e margem são aproximações agregadas do período (sem rastreamento de lote/WIP) — não são custo contábil exato. Receita estimada pelos preços congelados nos apontamentos (média ponderada pelas peças boas da última etapa do roteiro), nunca em etapa intermediária; não é faturamento. Clique num produto para ver a possível restrição operacional (estimativa).
      </p>
      {!verPreco && <AvisoPrecoOculto />}
      <div className={verPreco ? "stx-ind-tabela-wrap stx-economia-tabela stx-economia-tabela--completa" : "stx-ind-tabela-wrap stx-economia-tabela"} style={{ marginTop: 8 }}>
        <div className="stx-ind-tabela-header" style={{ gridTemplateColumns: colunas }}>
          {/* <wbr />: o título pode quebrar depois da barra (coluna estreita no tablet); o texto não muda */}
          <span>Produto</span>
          <span>Prod. acabada</span>
          <span>Custo industrial/<wbr />peça</span>
          {verPreco && (
            <>
              <span>Receita estimada/<wbr />peça</span>
              <span>Margem/<wbr />peça</span>
              <span>Margem %</span>
              <span>Margem total</span>
              <span>Margem/<wbr />hora</span>
            </>
          )}
        </div>
        {itens.map((item) => {
          const aberto = expandido === item.produtoId;
          return (
            <div key={item.produtoId}>
              <div
                className="stx-ind-tabela-linha"
                style={{ gridTemplateColumns: colunas }}
                onClick={() => setExpandido(aberto ? null : item.produtoId)}
              >
                <span style={{ fontFamily: "inherit" }}>{item.produtoNome || "(sem produto)"}</span>
                <span>{formatarPecas(item.custoIndustrial.producaoBoaAcabada)}</span>
                <span>{formatarBRLIndicador(item.custoIndustrial.custoIndustrialPorPecaAcabada)}</span>
                {verPreco && (
                  <>
                    <span>
                      {formatarBRLIndicador(item.margem.receitaPorPeca)}
                      <NotaReceitaPorPeca margem={item.margem} />
                    </span>
                    <span>{formatarBRLIndicador(item.margem.margemPorPecaAcabada)}</span>
                    <span>{formatarPercentualIndicador(item.margem.margemPct)}</span>
                    <span>{formatarBRLIndicador(item.margem.margemTotalAproximada)}</span>
                    <span>{formatarBRLIndicador(item.margem.margemPorHora)}</span>
                  </>
                )}
              </div>
              {aberto && (
                <div className="stx-ind-drilldown">
                  <p className="stx-analise-secao-titulo" style={{ margin: "0 0 6px 0" }}>Possível restrição operacional (estimativa) — {item.produtoNome}</p>
                  {item.restricao?.indisponivelRotas ? (
                    <IndicadorIndisponivel />
                  ) : !item.restricao ? (
                    <p className="stx-panel-sub">Não há dados suficientes (produto com uma única etapa apontada no período, ou sem apontamentos produzindo).</p>
                  ) : (
                    <>
                      <p className="stx-panel-sub" style={{ marginBottom: 8 }}>{item.restricao.observacao}</p>
                      <div className="stx-ind-tabela-header" style={{ gridTemplateColumns: TEMPLATE_COLUNAS_RESTRICAO }}>
                        <span>Etapa</span>
                        <span>Produção boa</span>
                        <span>Performance</span>
                        <span>Sem produção na máquina?</span>
                        <span>Máquinas elegíveis</span>
                      </div>
                      {item.restricao.etapas.map((e) => (
                        <div
                          key={e.etapaId}
                          className="stx-ind-tabela-linha"
                          style={{
                            gridTemplateColumns: TEMPLATE_COLUNAS_RESTRICAO,
                            cursor: "default",
                            color: item.restricao?.etapaSinalizada?.etapaId === e.etapaId ? "var(--warning)" : undefined,
                          }}
                        >
                          <span style={{ fontFamily: "inherit" }}>{e.operacaoNome}</span>
                          <span>{formatarPecas(e.producaoBoaEtapa)}</span>
                          <span>{formatarPercentualIndicador(e.performancePct)}</span>
                          <span>{e.temSemProducaoNaMaquina ? "Sim" : "Não"}</span>
                          <span>{e.maquinasElegiveis}</span>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

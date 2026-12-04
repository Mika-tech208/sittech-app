"use client";

// Cards do resumo geral — SEMPRE consome ResumoIndicadores já pronto de
// calculations.ts, nunca recalcula nada aqui. Produção Acabada e Produção
// Processada nunca aparecem como um único número gigante: as duas vêm
// sempre acompanhadas do detalhamento por produto (ver ponto 2 do pedido
// — somar peças de produtos diferentes é útil como volume, não como
// leitura de capacidade/valor).
//
// Fase 8 / Frente B (Precision UI): só a ARRUMAÇÃO mudou. Os mesmos
// indicadores, rótulos, textos de ressalva e formatadores de antes ficam
// agrupados em 4 blocos que respondem, nesta ordem: quanto foi produzido
// (Produção acabada), qual a eficiência/qualidade (Eficiência), quanto se
// perdeu (Perdas operacionais) e o volume operacional (Produção processada,
// visualmente secundário — nunca parece produto acabado). Nenhum KPI,
// agregação, limiar ou tom novo: valores neutros, sem "bom/ruim".

import type { ReactNode } from "react";
import { Button, Metric, SectionHeader } from "@/components/precision";
import type { ResumoIndicadores } from "@/features/producao-real/indicadores/calculations";
import { formatarMinutos, formatarPecas, formatarPercentualIndicador } from "@/features/producao-real/indicadores/format";

/** Explicação exibida junto de um "N/A" (o formatador continua devolvendo "N/A"; aqui só se explica o porquê). */
const MOTIVO_NA = "Sem base no período/filtro para calcular.";

/** Visões da página para as quais o resumo oferece atalho (mesmas chaves das abas). */
export type VisaoAtalho = "maquinas" | "produtos" | "paradas";

function CardBreakdown({ titulo, itens, vazio }: { titulo: string; itens: { produtoNome: string; quantidade: number }[]; vazio: string }) {
  if (itens.length === 0) return <p className="stx-panel-sub pxr-vazio">{vazio}</p>;
  return (
    <div className="pxr-lista">
      <p className="stx-analise-secao-titulo">{titulo}</p>
      <div className="pxr-lista__linhas">
        {itens.map((it) => (
          <div key={it.produtoNome} className="stx-tabela-producao-linha" style={{ gridTemplateColumns: "2fr 1fr" }}>
            <span>{it.produtoNome || "(sem produto)"}</span>
            <span>{formatarPecas(it.quantidade)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Leitura de um indicador: texto vindo do formatador existente; "N/A" ganha a explicação, nunca vira zero. */
function Leitura({ rotulo, texto, tamanho = "md", className }: { rotulo: ReactNode; texto: string; tamanho?: "sm" | "md" | "lg"; className?: string }) {
  const na = texto === "N/A";
  return (
    <Metric
      label={rotulo}
      value={na ? null : texto}
      unavailableReason={na ? MOTIVO_NA : undefined}
      size={tamanho}
      className={className}
    />
  );
}

export default function ResumoCards({ resumo, onAbrirVisao }: { resumo: ResumoIndicadores; onAbrirVisao?: (visao: VisaoAtalho) => void }) {
  return (
    <div className="pxr-resumo">
      <div className="pxr-grade">
        {/* 1. Quanto foi produzido — só a última etapa do roteiro (quantidade boa). */}
        <section className="pxr-bloco pxr-acabada" aria-labelledby="pxr-t-acabada">
          <SectionHeader id="pxr-t-acabada" title="Produção acabada" />
          <p className="pxr-acabada__valor">{formatarPecas(resumo.producaoAcabadaTotal)} peças</p>
          <p className="stx-panel-sub">
            Quantidade boa (produzida − refugo) somente da última etapa do roteiro de cada produto — nunca soma etapa intermediária.
          </p>
          <CardBreakdown titulo="Por produto" itens={resumo.producaoAcabadaPorProduto} vazio="Nenhuma produção acabada no período/filtro." />
        </section>

        {/* 2. Eficiência e qualidade (OEE e componentes) + base de períodos em que foram medidos. */}
        <section className="pxr-bloco pxr-eficiencia" aria-labelledby="pxr-t-eficiencia">
          <SectionHeader id="pxr-t-eficiencia" title="Eficiência" />
          <div className="pxr-principal">
            <Leitura rotulo="OEE" texto={formatarPercentualIndicador(resumo.oeePct)} tamanho="lg" />
          </div>
          <div className="pxr-leituras">
            <Leitura rotulo="Performance" texto={formatarPercentualIndicador(resumo.performancePct)} />
            <Leitura rotulo="Disponibilidade (períodos apontados)" texto={formatarPercentualIndicador(resumo.disponibilidadePct)} />
            <Leitura rotulo="Qualidade" texto={formatarPercentualIndicador(resumo.qualidadePct)} />
          </div>
          <p className="stx-analise-secao-titulo">Base de cálculo</p>
          <div className="pxr-leituras pxr-leituras--base">
            <Leitura rotulo="Períodos produtivos" texto={String(resumo.periodosProdutivos)} tamanho="sm" />
            <Leitura rotulo={<>&quot;Sem produção&quot; (registro explícito)</>} texto={String(resumo.periodosSemProducaoExplicito)} tamanho="sm" />
          </div>
        </section>

        {/* 3. Quanto tempo/produção se perdeu. */}
        <section className="pxr-bloco pxr-perdas" aria-labelledby="pxr-t-perdas">
          <SectionHeader id="pxr-t-perdas" title="Perdas operacionais" />
          <div className="pxr-principal">
            <Leitura rotulo="Minutos de parada" texto={formatarMinutos(resumo.minutosParadosTotais)} tamanho="lg" />
          </div>
          <div className="pxr-leituras">
            <Leitura rotulo="Quantidade de paradas" texto={String(resumo.quantidadeParadas)} />
            <Leitura rotulo="Capacidade perdida (peças)" texto={formatarPecas(resumo.capacidadePerdidaPecas)} />
            <Leitura rotulo="Refugo" texto={formatarPecas(resumo.refugoTotal)} />
          </div>
        </section>

        {/* 4. Volume operacional — secundário de propósito: não é produto pronto. */}
        <section className="pxr-bloco pxr-processada" aria-labelledby="pxr-t-processada">
          <SectionHeader id="pxr-t-processada" title="Produção processada (volume operacional)" level={3} />
          <p className="pxr-processada__valor">{formatarPecas(resumo.producaoProcessadaTotal)} peças (bruto)</p>
          <p className="stx-panel-sub">
            Soma bruta de peças produzidas em qualquer etapa — mede atividade das máquinas/operações, não produto pronto. Somar produtos diferentes aqui não representa capacidade nem valor econômico; use o detalhamento por produto abaixo.
          </p>
          <CardBreakdown titulo="Por produto" itens={resumo.producaoProcessadaPorProduto} vazio="Nenhum apontamento no período/filtro." />
        </section>
      </div>

      <div className="pxr-rodape">
        <p className="stx-panel-sub pxr-ressalva">
          Disponibilidade/OEE representam só os períodos efetivamente apontados como produção — não é disponibilidade industrial absoluta da fábrica (não existe hoje um calendário de quando cada máquina deveria estar rodando). &quot;Sem produção&quot; conta somente registros explícitos com esse status — nunca inclui períodos em que simplesmente não houve nenhum apontamento.
        </p>
        {onAbrirVisao ? (
          <nav className="pxr-atalhos" aria-labelledby="pxr-t-atalhos">
            <p id="pxr-t-atalhos" className="stx-analise-secao-titulo">Onde olhar a seguir</p>
            <p className="stx-panel-sub">Os indicadores acima somam toda a fábrica no filtro. Para ver quais recursos puxam o resultado, abra o detalhamento:</p>
            <div className="pxr-atalhos__botoes">
              <Button size="sm" onClick={() => onAbrirVisao("maquinas")}>Detalhar por máquina</Button>
              <Button size="sm" onClick={() => onAbrirVisao("produtos")}>Detalhar por produto</Button>
              <Button size="sm" onClick={() => onAbrirVisao("paradas")}>Ver motivos de parada</Button>
            </div>
          </nav>
        ) : null}
      </div>
    </div>
  );
}

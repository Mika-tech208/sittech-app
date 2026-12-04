"use client";

// Produtos programados (§17/§18/§22-B/C) — cards por produto, detalhe
// expansível. Nunca soma peças entre produtos (cada card é 1 produto).
// Fase 8 / Frente C (só apresentação): leituras em grade; indicador indisponível
// no padrão do Precision UI — "—" + motivo curto, nunca 0. A mensagem oficial de
// rotas alternativas (texto exato do dono do produto) continua: uma vez acima da
// lista e na projeção de cada detalhe. Estados, valores e regras chegam prontos.

import { useId, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { ItemValidacaoPrevisao } from "@/features/producao-real/validacao-previsao/types";
import IndicadorIndisponivel from "@/features/produto-canonico/components/IndicadorIndisponivel";
import { formatarPecas } from "@/features/producao-real/indicadores/format";
import { EmptyState } from "@/components/precision";
import ValorIndisponivel from "@/features/producao-real/ValorIndisponivel";
import { horasPtBR, percentualPtBR, percentuaisDoTextoPtBR, ouIndisponivel } from "@/features/producao-real/apresentacao";
import { ESTADO_VISUAL } from "@/features/producao-real/validacao-previsao/components/estadosVisuais";

function qsDe(filtros: ItemValidacaoPrevisao["filtrosDrillDown"]): string {
  const qs = new URLSearchParams();
  qs.set("dataInicial", filtros.dataInicial);
  qs.set("dataFinal", filtros.dataFinal);
  if (filtros.produtoId) qs.set("produtoId", filtros.produtoId);
  return qs.toString();
}

/** Peças em pt-BR; indisponível vira "—" + motivo (nunca 0). */
function pecas(n: number | null | undefined, motivo: string): ReactNode {
  return ouIndisponivel(formatarPecas(n)) ?? <ValorIndisponivel motivo={motivo} />;
}

function Leitura({ campo, rotulo, children }: { campo: string; rotulo: string; children: ReactNode }) {
  return (
    <div className="pxvp-leitura" data-campo={campo}>
      <dt className="pxvp-leitura__rotulo">{rotulo}</dt>
      <dd className="pxvp-leitura__valor" data-campo="v">{children}</dd>
    </div>
  );
}

function Linha({ campo, rotulo, nota, children }: { campo: string; rotulo: ReactNode; nota?: ReactNode; children: ReactNode }) {
  return (
    <div className="pxvp-linha" data-campo={campo}>
      <dt className="pxvp-linha__rotulo">{rotulo}</dt>
      <dd className="pxvp-linha__valor"><span data-campo="v">{children}</span>{nota ? <span className="pxvp-linha__nota"> {nota}</span> : null}</dd>
    </div>
  );
}

export default function ListaProdutosComDetalhe({ itens }: { itens: ItemValidacaoPrevisao[] }) {
  const router = useRouter();
  const [expandidoId, setExpandidoId] = useState<string | null>(null);
  const base = useId();

  if (itens.length === 0) {
    return (
      <div data-campo="vazio">
        <EmptyState className="stx-empty" title="Nenhum produto previsto para esta semana." />
      </div>
    );
  }

  const algumRotas = itens.some((it) => it.indisponivelRotas);

  return (
    <div className="pxvp-lista">
      {algumRotas && (
        <div className="pxvp-lista__aviso">
          <IndicadorIndisponivel titulo="Capacidade e projeção" />
        </div>
      )}
      <ol className="pxvp-itens">
        {itens.map((it, i) => {
          const expandido = expandidoId === it.itemId;
          const estadoInfo = ESTADO_VISUAL[it.estado];
          const idDetalhe = `${base}-det-${i}`;
          const idTitulo = `${base}-tit-${i}`;
          const motivoCapacidade = it.indisponivelRotas ? "rotas alternativas" : null;
          return (
            <li key={it.itemId} className="pxvp-item" data-vp-item data-estado={it.estado} data-tom={estadoInfo.tom} data-rotas={it.indisponivelRotas ? "1" : "0"} aria-labelledby={idTitulo}>
              <div className="pxvp-item__cab">
                <div className="pxvp-item__corpo">
                  <p className="pxvp-item__meta">
                    <span className={`pxvp-estado pxvp-estado--${estadoInfo.tom}`} data-campo="estado"><b aria-hidden="true">{estadoInfo.glifo}</b> {estadoInfo.label}</span>
                  </p>
                  <h3 className="pxvp-item__titulo" id={idTitulo} data-campo="produto">{it.produtoNome}</h3>
                  <dl className="pxvp-leituras">
                    <Leitura campo="previsto" rotulo="Previsto">{pecas(it.previsto, "sem previsão")}</Leitura>
                    <Leitura campo="acabado" rotulo="Acabado">{pecas(it.producaoAcabadaObservada, "sem apontamento")}</Leitura>
                    <Leitura campo="falta" rotulo="Falta">{pecas(it.faltaOperacional, "sem cálculo")}</Leitura>
                    <Leitura campo="teorica" rotulo="Capacidade teórica restante">
                      {motivoCapacidade ? <ValorIndisponivel motivo={motivoCapacidade} /> : pecas(it.capacidadeTeoricaRestante, "sem cálculo")}
                    </Leitura>
                    <Leitura campo="provavel" rotulo="Capacidade provável restante">
                      {motivoCapacidade ? <ValorIndisponivel motivo={motivoCapacidade} /> : it.capacidadeProvavelRestante !== null ? pecas(it.capacidadeProvavelRestante, "amostra insuficiente") : <ValorIndisponivel motivo="amostra insuficiente" />}
                    </Leitura>
                  </dl>
                </div>
                <button
                  type="button" className="stx-btn-secondary pxvp-item__acao"
                  aria-expanded={expandido} aria-controls={expandido ? idDetalhe : undefined}
                  onClick={() => setExpandidoId(expandido ? null : it.itemId)}
                >
                  {expandido ? "Ocultar" : "Ver detalhe"}
                </button>
              </div>

              {expandido && (
                <div className="pxvp-det" id={idDetalhe} data-campo="detalhe">
                  <dl className="pxvp-linhas">
                    <Linha campo="realizado" rotulo={<><strong>Realizado oficial</strong> (previsao_itens, lançamento manual)</>}>{pecas(it.realizadoOficial, "sem lançamento")}</Linha>
                    <Linha campo="divergencia" rotulo={<><strong>Divergência</strong> (acabado observado − realizado oficial)</>} nota="— sinal de conferência, nunca somado ao previsto.">
                      {it.divergenciaRealizado > 0 ? "+" : ""}{pecas(it.divergenciaRealizado, "sem cálculo")}
                    </Linha>
                    <Linha campo="tempo" rotulo={<strong>Tempo restante da semana</strong>}>{horasPtBR(it.tempoRestanteHoras) ?? <ValorIndisponivel motivo="tempo restante não calculado" />}</Linha>
                    {it.restricaoTeorica && (
                      <Linha campo="restricao" rotulo={<><strong>Restrição teórica</strong> (motor de capacidade)</>}>
                        {it.restricaoTeorica.etapaOuMaquina ?? <ValorIndisponivel motivo="etapa não identificada" />}
                      </Linha>
                    )}
                  </dl>

                  <div className="pxvp-det__bloco" data-campo="projecao">
                    <p className="pxvp-det__titulo">Projeção</p>
                    {it.indisponivelRotas ? (
                      <>
                        <p className="pxvp-det__na"><ValorIndisponivel motivo="rotas alternativas" /></p>
                        <IndicadorIndisponivel titulo="Projeção" />
                      </>
                    ) : it.projecaoFinal !== null ? (
                      <>
                        <p className="stx-panel-sub" data-campo="projecao-txt">
                          <strong>Projeção estimada</strong> — se o comportamento recente se mantiver: acabado {formatarPecas(it.producaoAcabadaObservada)} + provável restante {ouIndisponivel(formatarPecas(it.capacidadeProvavelRestante)) ?? "—"} ≈ {formatarPecas(it.projecaoFinal)}
                        </p>
                        <p className="stx-panel-sub" data-campo="deficit">Déficit estimado: {ouIndisponivel(formatarPecas(it.deficitProjetado)) ?? "—"} ({it.confianca === "estimativa" ? "estimativa baseada em desempenho recente acima da meta" : "calculado"})</p>
                      </>
                    ) : (
                      <p className="stx-panel-sub pxvp-det__na-linha">
                        <ValorIndisponivel motivo="amostra insuficiente" />{" "}
                        <span data-campo="projecao-txt">Projeção indisponível — amostra insuficiente para capacidade provável neste(s) contexto(s).</span>
                      </p>
                    )}
                  </div>

                  {it.wipLimitacaoAplicavel && !it.indisponivelRotas && (
                    <p className="stx-panel-sub pxvp-det__nota" data-campo="wip">
                      Limitação conhecida (V1): a capacidade considera o roteiro completo a partir do início — peças já em etapas intermediárias não são rastreadas, então esta leitura é conservadora (pode subestimar quanto falta).
                    </p>
                  )}

                  {it.fatoresProvaveisUsados.length > 0 && (
                    <div className="pxvp-det__bloco">
                      <p className="pxvp-det__titulo">Contextos usados no fator provável <span className="pxvp-det__ressalva">(produto + operação + máquina)</span></p>
                      <ul className="pxvp-det__lista">
                        {it.fatoresProvaveisUsados.map((f, k) => (
                          <li key={k} data-campo="fator">
                            {f.contexto.operacaoNome} — {f.contexto.maquinaNome}:{" "}
                            {f.amostra.suficiente
                              ? <>OEE {percentualPtBR(f.oeePct) ?? <ValorIndisponivel motivo="sem OEE no contexto" />}{f.performanceSustentadaAcimaDeMeta ? " (Performance recente acima da meta)" : ""}</>
                              : `amostra insuficiente (${f.amostra.motivoInsuficiencia})`}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {it.restricoesObservadas.length > 0 && (
                    <div className="pxvp-det__bloco">
                      <p className="pxvp-det__titulo">Restrições observadas <span className="pxvp-det__ressalva">(nunca gargalo confirmado)</span></p>
                      <ul className="pxvp-det__lista">
                        {it.restricoesObservadas.map((e, k) => (
                          <li key={k} data-campo="restr">{percentuaisDoTextoPtBR(e.descricao)} — <strong>{percentuaisDoTextoPtBR(e.valor)}</strong> <span className="pxvp-det__fonte">({e.fonte})</span></li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pxvp-det__acoes">
                    <button type="button" className="stx-btn-secondary" onClick={() => router.push("/previsao")}>Ver Previsão</button>
                    <button type="button" className="stx-btn-secondary" onClick={() => router.push(`/producao-real/indicadores?${qsDe(it.filtrosDrillDown)}`)}>Ver Produtividade</button>
                    <button type="button" className="stx-btn-secondary" onClick={() => router.push(`/producao-real/paradas?${qsDe(it.filtrosDrillDown)}`)}>Ver Paradas</button>
                    <button type="button" className="stx-btn-secondary" onClick={() => router.push("/producao-real/desvios")}>Ver Desvios</button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

"use client";

import { epochMsNoFuso } from "@/features/escala/tempo";
import type { AlocacaoLinha, DiaEscala, Nomes } from "@/hooks/useEscalaProducao";
import type { LiberacaoDia } from "@/features/escala/fechamento/visaoTv";
import { TEXTO_PLANO_FUTURO_CURTO } from "@/features/produto-canonico/planoFuturo";

export type EstadoCelula = "passado" | "atual" | "futuro";

export function estadoDoPeriodo(data: string, inicio: string, fim: string, agoraMs: number): EstadoCelula {
  const ini = epochMsNoFuso(data, inicio);
  const f = epochMsNoFuso(data, fim);
  if (agoraMs >= f) return "passado";
  if (agoraMs >= ini) return "atual";
  return "futuro";
}

export interface GradeEscalaProps {
  dia: DiaEscala;
  alocacoes: AlocacaoLinha[]; // só deste dia
  funcionarios: string[]; // ids, na ordem de exibição
  nomes: Nomes;
  agoraMs: number;
  onEditar: (periodoId: string, funcionarioId: string) => void;
  /** liberação por período (banco). Período NÃO liberado = PLANO INTERNO/ESTIMADO: nunca é a escala liberada para o chão. */
  liberacao?: LiberacaoDia | null;
  /** semana em PLANEJAMENTO do produto único: TODO período é plano futuro, nunca escala liberada (independe do que o banco devolver para a liberação) */
  planoFuturo?: boolean;
}

// Precision UI (Fase 6) — SÓ apresentação: a decisão de cada célula (estado do período, liberação, clicável, textos) é a mesma
// de antes; mudou a marcação (tabela com cabeçalho e 1ª coluna fixos, célula clicável = <button>) e as classes `pxesc-grade*`.
// `stx-esc-cell` fica só como marcador de compatibilidade (testes existentes selecionam a célula por ele; sem estilo: ESTILOS_ESCALA não é mais injetado).
// Marcas apenas visuais (rótulo do estado na coluna) levam `data-decorativo` e aria-hidden: o texto de cada célula não mudou.
const ROTULO_ESTADO: Record<EstadoCelula, string> = { passado: "concluído", atual: "em andamento", futuro: "futuro" };

export default function GradeEscala({ dia, alocacoes, funcionarios, nomes, agoraMs, onEditar, liberacao, planoFuturo }: GradeEscalaProps) {
  const naoLiberado = (id: string) => !!planoFuturo || (!!liberacao && liberacao[id]?.liberado !== true);
  const porChave = new Map(alocacoes.map((a) => [`${a.periodoId}|${a.funcionarioId}`, a]));
  return (
    <div className="pxesc-grade" data-testid="esc-grade" tabIndex={0} role="region" aria-label={`Escala de ${dia.data.slice(8)}/${dia.data.slice(5, 7)}: funcionário × período`}>
      <table className="pxesc-grade__tabela">
        <thead>
          <tr>
            <th scope="col" className="pxesc-grade__fixa">
              Funcionário
              <span className="pxesc-grade__sub" data-decorativo aria-hidden="true">{funcionarios.length} {funcionarios.length === 1 ? "pessoa" : "pessoas"}</span>
            </th>
            {dia.periodos.map((p) => {
              const estado = estadoDoPeriodo(dia.data, p.inicio, p.fim, agoraMs);
              return (
                <th key={p.id} scope="col" data-testid="esc-coluna" data-estado={estado} data-nao-liberado={naoLiberado(p.id) || undefined}
                  className={`pxesc-grade__col pxesc-grade__col--${estado}${naoLiberado(p.id) ? " pxesc-grade__col--nl" : ""}`}>
                  <span className="pxesc-grade__per" data-testid="esc-periodo">{p.nome}</span>
                  <span className="pxesc-grade__hora" data-testid="esc-horario">{p.inicio}–{p.fim}</span>
                  <span className={`pxesc-grade__estado pxesc-grade__estado--${estado}`} data-decorativo aria-hidden="true">{ROTULO_ESTADO[estado]}</span>
                  {naoLiberado(p.id) && <span className="pxesc-grade__nl" data-testid="nao-liberado" title="Plano interno/estimado: só vira escala do chão depois do fechamento físico do período anterior CONFIRMADO">{planoFuturo ? TEXTO_PLANO_FUTURO_CURTO : "ESTIMADO — NÃO LIBERADO"}</span>}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {funcionarios.map((fid) => (
            <tr key={fid} data-testid="esc-linha">
              <th scope="row" className="pxesc-grade__fixa pxesc-grade__nome" data-testid="esc-funcionario" title={nomes.funcionarios.get(fid) || "Funcionário"}>
                <span>{nomes.funcionarios.get(fid) || "Funcionário"}</span>
              </th>
              {dia.periodos.map((p) => {
                const a = porChave.get(`${p.id}|${fid}`);
                const estado = estadoDoPeriodo(dia.data, p.inicio, p.fim, agoraMs);
                const nl = naoLiberado(p.id);
                const cls = `pxesc-cel pxesc-cel--${estado}${nl ? " pxesc-cel--nl" : ""}`;
                if (!a) {
                  return (
                    <td key={p.id} className={`${cls} pxesc-cel--ausente`}>
                      <div className="stx-esc-cell pxesc-cel__conteudo" data-testid="esc-celula" data-clicavel="false" data-titulo=""><span className="pxesc-cel__aus">— ausente / fora da equipe</span></div>
                    </td>
                  );
                }
                const clicavel = estado === "futuro" && !planoFuturo; // plano futuro (PLANEJAMENTO): só visualização
                const titulo = clicavel ? "Clique para trocar com outro funcionário" : estado === "atual" ? "Período em andamento — congelado" : "Período concluído";
                const conteudo = a.maquinaId ? (
                  <>
                    <span className="pxesc-cel__maq">{nomes.maquinas.get(a.maquinaId) || "Máquina"}</span>
                    <span className="pxesc-cel__det">
                      {a.distribuicao && a.distribuicao.length >= 2
                        ? a.distribuicao.map((d) => `${nomes.produtos.get(d.produtoId) || "Produto"} ${Math.round(d.pecas).toLocaleString("pt-BR")}`).join(" + ")
                        : nomes.produtos.get(a.produtoId || "") || "Produto"}
                      {" · "}{nomes.operacoes.get(a.operacaoId || "") || "Operação"}
                    </span>
                    <span className="pxesc-cel__tags">
                      {a.excecaoRevezamento && <span className="pxesc-tag pxesc-tag--exc" title={a.motivoExcecao || "Repete a operação do período anterior"}>⚠ repete operação</span>}
                      {a.origem === "manual" && <span className="pxesc-tag pxesc-tag--man">manual</span>}
                    </span>
                  </>
                ) : (
                  <span className="pxesc-cel__sp">Sem posto — {a.motivoSemPosto}</span>
                );
                return (
                  <td key={p.id} className={`${cls}${a.maquinaId ? "" : " pxesc-cel--sem-posto"}`}>
                    {clicavel ? (
                      <button type="button" className="stx-esc-cell pxesc-cel__conteudo pxesc-cel__btn" data-testid="esc-celula" data-clicavel="true" data-titulo={titulo} title={titulo}
                        onClick={() => onEditar(p.id, fid)}>
                        {conteudo}
                      </button>
                    ) : (
                      <div className="stx-esc-cell pxesc-cel__conteudo" data-testid="esc-celula" data-clicavel="false" data-titulo={titulo} title={titulo}>{conteudo}</div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Capacidade semanal — APRESENTAÇÃO (Precision UI, Fase 5). Funções puras que só transformam em texto/estado visual o que
// calcularAlocacaoSemanal (calculations.ts, NÃO alterado) já devolveu. Nenhuma fórmula nova: cada expressão abaixo é a cópia
// literal da expressão que estava inline em CapacidadeSemanalPage.tsx antes da Fase 5 (linhas indicadas), coberta por
// __tests__/apresentacao.test.ts, que compara com a cópia antiga.
import type { AlocacaoItemResultado, UsoPorOperacao } from "@/features/capacidade/types";
import type { Maquina, Previsao } from "@/types/domain";

/** Tom semântico que a tela antiga aplicava por cor (var(--warning|--danger|--accent|--text-3)). "" = sem destaque. */
export type TomCap = "" | "warning" | "danger" | "accent" | "muted";

/** Texto da coluna "Situação" e seu tom (antiga :357-358). */
export function situacaoAlocacao(r: AlocacaoItemResultado): { texto: string; tom: TomCap } {
  const texto = r.semProduto ? "produto excluído" : r.semFluxo ? "sem fluxo" : r.deficit === 0 ? "Atendido" : r.quantidadeAlocada === 0 ? "Sem capacidade" : `Déficit ${Math.ceil(r.deficit)}`;
  const tom: TomCap = r.semProduto || r.semFluxo ? "muted" : r.deficit > 0 ? (r.quantidadeAlocada === 0 ? "danger" : "warning") : "accent";
  return { texto, tom };
}

/** Coluna "Alocado": peças inteiras alocadas e tom de atenção quando há déficit (antiga :356). */
export function alocadoTexto(r: AlocacaoItemResultado): { texto: string; tom: TomCap } {
  return { texto: String(Math.floor(r.quantidadeAlocada)), tom: r.deficit > 0 ? "warning" : "" };
}

/** Operação acima de 100%: a MESMA condição que pintava o número de vermelho (antiga :376/:379, `u.restante < 0`). */
export function emSobrecarga(u: UsoPorOperacao): boolean {
  return u.restante < 0;
}

/**
 * Percentual de uso SEM teto (a régua mostra o excedente além da marca de 100%). Mesma razão do texto antigo (:376);
 * a barra antiga cortava em 100 (`Math.min`). Sem capacidade (total 0) = indisponível (null), nunca 0.
 */
export function percentualUso(u: UsoPorOperacao): number | null {
  return u.total > 0 ? (u.usado / u.total) * 100 : null;
}

/** "58.1h de 34.9h · 167%" — texto antigo (:376), idêntico. */
export function textoUsoOperacao(u: UsoPorOperacao): { horas: string; pct: string } {
  return { horas: `${u.usado.toFixed(1)}h de ${u.total.toFixed(1)}h`, pct: u.total > 0 ? `${((u.usado / u.total) * 100).toFixed(0)}%` : "—" };
}

/** Linha de detalhe da operação (antiga :382-389), idêntica. */
export function textoDetalheOperacao(u: UsoPorOperacao): string {
  const inicio = u.usado <= 0.01
    ? "nenhuma máquina precisa rodar essa semana"
    : [
        u.maquinasIntegrais > 0 ? `${u.maquinasIntegrais} máquina${u.maquinasIntegrais > 1 ? "s" : ""} rodando a semana inteira` : null,
        u.horasParcial > 0.05 ? `mais 1 máquina por ${u.horasParcial.toFixed(1)}h` : null,
      ].filter(Boolean).join(" + ");
  return `${inicio} (${u.numMaquinas} cadastrada${u.numMaquinas > 1 ? "s" : ""})${u.restante > 0.01 ? ` · ${u.restante.toFixed(1)}h ociosas` : ""}`;
}

export interface MaquinaDaSemana {
  id: string;
  /** Nome exibido (com " — em Parada" quando for o caso), como na tela antiga. */
  nome: string;
  indisponivel: boolean;
  emParada: boolean;
}

/**
 * Máquinas ativas agrupadas por operação, na ordem de `operacoes` e de `maquinas` (antiga :408-419). Operação sem máquina
 * ativa não aparece. `indisponivel` e `emParada` são as MESMAS expressões da tela antiga.
 */
export function maquinasDaSemanaPorOperacao(
  operacoes: string[],
  maquinas: Pick<Maquina, "id" | "nome" | "operacao" | "ativo">[],
  semana: Pick<Previsao, "maquinasIndisponiveis" | "maquinasIndisponiveisManuais">,
  maquinasEmParada: ReadonlySet<string>
): { operacao: string; maquinas: MaquinaDaSemana[] }[] {
  return operacoes
    .map((op) => ({
      operacao: op,
      maquinas: maquinas.filter((m) => m.operacao === op && m.ativo).map((m) => {
        const indisponivel = (semana.maquinasIndisponiveis || []).includes(m.id);
        const emParada = maquinasEmParada.has(m.id) && !(semana.maquinasIndisponiveisManuais ?? []).includes(m.id);
        return { id: m.id, nome: `${m.nome}${emParada ? " — em Parada" : ""}`, indisponivel, emParada };
      }),
    }))
    .filter((g) => g.maquinas.length > 0);
}

/** "4 dias produtivos" (antiga :440). */
export function textoDiasProdutivos(n: number): string {
  return `${n} dia${n === 1 ? "" : "s"} produtivo${n === 1 ? "" : "s"}`;
}

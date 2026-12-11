// Capacidade semanal — APRESENTAÇÃO (Precision UI, Fase 5). Funções puras que só transformam em texto/estado visual o que
// calcularAlocacaoSemanal (calculations.ts, NÃO alterado) já devolveu. Nenhuma fórmula nova: cada expressão abaixo é a cópia
// literal da expressão que estava inline em CapacidadeSemanalPage.tsx antes da Fase 5 (linhas indicadas), coberta por
// __tests__/apresentacao.test.ts, que compara com a cópia antiga.
import { classificarUsoOperacao } from "@/features/capacidade/situacaoCapacidade";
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

/**
 * Operação acima de 100% (D5, Fase 10): sobrecarga REAL. Excesso até `limiteResiduo` (o resíduo que o arredondamento do
 * próprio motor pode criar: 1e-9 peça × tempo por peça, ver situacaoCapacidade.ts) é "no limite" (100%), não sobrecarga.
 * Sem `limiteResiduo` (0), é a condição antiga `u.restante < 0`.
 */
export function emSobrecarga(u: UsoPorOperacao, limiteResiduo = 0): boolean {
  return classificarUsoOperacao(u, limiteResiduo) === "sobrecarga";
}

/** D5: capacidade totalmente usada (100%), sem excesso real — inclui o resíduo de ponto flutuante do motor. */
export function capacidadeNoLimite(u: UsoPorOperacao, limiteResiduo = 0): boolean {
  return u.total > 0 && u.usado > 0 && classificarUsoOperacao(u, limiteResiduo) === "no_limite";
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

// ---------------------------------------------------------------------------------------------------------------------------
// Fase 5b (refino): FORMATAÇÃO pt-BR. Só troca a pontuação do texto que o JavaScript já produzia (toFixed/String): o
// arredondamento é exatamente o de antes. Milhar com ponto, decimal com vírgula, horas com espaço ("34,9 h").
// __tests__/apresentacao.test.ts confere que desfazer a pontuação devolve o texto antigo, caractere por caractere.

/** Repontua um número já em texto ("-1234.5" -> "-1.234,5"). Não arredonda nada. */
export function repontuar(textoNumero: string): string {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(textoNumero);
  if (!m) return textoNumero; // "NaN", "Infinity", notação científica: mantém o texto original
  const [, sinal, inteiro, decimal] = m;
  const agrupado = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sinal}${agrupado}${decimal !== undefined ? `,${decimal}` : ""}`;
}
/** `n.toFixed(casas)` em pt-BR (mesmo arredondamento do toFixed). */
export const fixoBR = (n: number, casas: number) => repontuar(n.toFixed(casas));
/** `String(n)` em pt-BR (quantidades exibidas cruas na tela antiga). */
export const numeroBR = (n: number) => repontuar(String(n));
/** Horas: `${n.toFixed(casas)}h` -> "34,9 h". */
export const horasBR = (n: number, casas = 1) => `${fixoBR(n, casas)} h`;

/** situacaoAlocacao com o déficit em pt-BR ("Déficit 12.000"). Mesmo tom e mesma regra. */
export function situacaoAlocacaoBR(r: AlocacaoItemResultado): { texto: string; tom: TomCap } {
  const s = situacaoAlocacao(r);
  // só o ramo "Déficit N" da expressão antiga tem número; os demais textos não mudam
  return s.texto === `Déficit ${Math.ceil(r.deficit)}` ? { ...s, texto: `Déficit ${numeroBR(Math.ceil(r.deficit))}` } : s;
}
/** alocadoTexto em pt-BR. */
export function alocadoTextoBR(r: AlocacaoItemResultado): { texto: string; tom: TomCap } {
  const a = alocadoTexto(r);
  return { ...a, texto: numeroBR(Math.floor(r.quantidadeAlocada)) };
}
/** textoUsoOperacao em pt-BR: "58,1 h de 34,9 h" e "167%" (o % é inteiro, igual). */
export function textoUsoOperacaoBR(u: UsoPorOperacao): { horas: string; pct: string } {
  const t = textoUsoOperacao(u);
  return { horas: `${horasBR(u.usado)} de ${horasBR(u.total)}`, pct: t.pct };
}
/** textoDetalheOperacao em pt-BR (mesma montagem da frase). */
export function textoDetalheOperacaoBR(u: UsoPorOperacao): string {
  const inicio = u.usado <= 0.01
    ? "nenhuma máquina precisa rodar essa semana"
    : [
        u.maquinasIntegrais > 0 ? `${u.maquinasIntegrais} máquina${u.maquinasIntegrais > 1 ? "s" : ""} rodando a semana inteira` : null,
        u.horasParcial > 0.05 ? `mais 1 máquina por ${horasBR(u.horasParcial)}` : null,
      ].filter(Boolean).join(" + ");
  return `${inicio} (${u.numMaquinas} cadastrada${u.numMaquinas > 1 ? "s" : ""})${u.restante > 0.01 ? ` · ${horasBR(u.restante)} ociosas` : ""}`;
}

/**
 * Excesso da operação em sobrecarga, ESCRITO (a régua tem teto visual de 125%). Só para `emSobrecarga(u)` (critério do motor,
 * `restante < 0`, NÃO alterado).
 * - `pontos`: o % inteiro já exibido menos 100 (167% -> "+67%"), para o texto bater com o número ao lado;
 * - `horas`: horas acima da capacidade = -restante (o mesmo dado que o motor devolve; usado - total);
 * - `noLimite` (04/12): o excesso é menor do que "0,0 h" consegue mostrar (< 0,05 h). Antes a tela escrevia "+0% · 0,0 h a mais"
 *   ao lado de "100%" e do selo, sem explicar. Agora `horas` ganha a precisão necessária ("0,04 h", "12 s" ou "menos de 1 s") e a
 *   linha diz que a operação está no limite. Caso real: Etiquetar 21/12 sobra -1,78e-15 h (= -2^-49 h, ~6e-12 s): resíduo de
 *   ponto flutuante do arredondamento de peças inteiras (#34). Ver docs/precision-ui/fase5b/capacidade-refino.md §3.1.
 * `alemDoTeto`: o valor passa do que a régua desenha (125%) — a ponta "›" indica o corte.
 */
export const TETO_REGUA_PCT = 125; // geometria do CapacityMeter (100 + HEADROOM_POINTS); não é regra de negócio
/** Menor excesso que "x,x h" mostra sem virar "0,0 h" (toFixed(1) arredonda 0,05 para 0,1). Só apresentação. */
export const EXCESSO_VISIVEL_H = 0.05;
/** Excesso pequeno escrito com a precisão necessária: "0,04 h" (≥ 18 s), "12 s" (≥ 1 s) ou "menos de 1 s". */
export function horasExcessoFinas(h: number): string {
  if (h >= 0.005) return horasBR(h, 2);
  const s = h * 3600;
  return s >= 1 ? `${Math.round(s)} s` : "menos de 1 s";
}
export function excessoOperacao(u: UsoPorOperacao, limiteResiduo = 0): { pontos: string; horas: string; alemDoTeto: boolean; noLimite: boolean } | null {
  if (!emSobrecarga(u, limiteResiduo) || !(u.total > 0)) return null;
  const pctInteiro = Number(((u.usado / u.total) * 100).toFixed(0));
  const excesso = -u.restante;
  const noLimite = excesso < EXCESSO_VISIVEL_H;
  return {
    pontos: `+${Math.max(0, pctInteiro - 100)}%`,
    horas: noLimite ? horasExcessoFinas(excesso) : horasBR(excesso),
    alemDoTeto: (u.usado / u.total) * 100 > TETO_REGUA_PCT,
    noLimite,
  };
}

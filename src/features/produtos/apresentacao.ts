// Apresentação da lista de Produtos (Precision UI, Fase 4) — SÓ reorganiza em estrutura o que a tela antiga já
// mostrava como texto corrido. Nenhum cálculo novo: as metas, as máquinas e as etapas comuns saem exatamente das
// mesmas expressões usadas antes (ProdutosPage :400-405 e RotasDoProduto :14-19, :24, :37-39). A equivalência é
// provada em __tests__/apresentacao.test.tsx (o texto antigo é reconstruído destas estruturas e comparado).
import type { Maquina, Periodo, RoteiroEtapa } from "@/types/domain";
import type { MargemRota } from "@/features/produto-canonico/margemRotas";

export interface MetaPeriodo { periodoId: string; nome: string; valor: number }
export interface EtapaFluxo { id: string; operacao: string; maquinas: string[]; metas: MetaPeriodo[] }

type MaquinaNome = Pick<Maquina, "id" | "nome">;

/** Etapas do roteiro com nomes das máquinas e metas por período (mesmas expressões do texto antigo do fluxo). */
export function etapasDoFluxo(roteiro: RoteiroEtapa[], maquinas: MaquinaNome[], periodos: Pick<Periodo, "id" | "nome">[]): EtapaFluxo[] {
  return roteiro.map((e) => ({
    id: e.id,
    operacao: e.operacao,
    maquinas: maquinas.filter((m) => (e.maquinasIds || []).includes(m.id)).map((m) => m.nome),
    metas: periodos.map((per) => ({ periodoId: per.id, nome: per.nome, valor: (e.metas || {})[per.id as keyof typeof e.metas] || 0 })),
  }));
}

/** Texto antigo do fluxo do produto comum ("Op (M1:… · máquinas) → …") — usado para provar equivalência e como resumo acessível. */
export function textoFluxoProduto(etapas: EtapaFluxo[]): string {
  return etapas.map((e) => {
    const metasTexto = e.metas.map((m) => `${m.nome}:${m.valor}`).join(" ");
    return `${e.operacao} (${metasTexto}${e.maquinas.length ? " · " + e.maquinas.join(", ") : ""})`;
  }).join(" → ");
}

/** Ids das etapas presentes em TODAS as rotas (trecho comum) — mesma regra de RotasDoProduto.maquinasComuns. */
export function etapasComunsIds(rotas: MargemRota[]): Set<string> {
  if (rotas.length < 2) return new Set();
  return new Set(rotas[0].roteiro.filter((e) => rotas.every((r) => r.roteiro.some((x) => x.id === e.id))).map((e) => e.id));
}

/** Nota abaixo das rotas: "O sistema escolhe quanto produzir em cada rota; X e Y são comuns às rotas." (texto idêntico ao de RotasDoProduto). */
export function notaRotas(rotas: MargemRota[], maquinas: MaquinaNome[]): string {
  const ids = etapasComunsIds(rotas);
  const comunsEtapas = rotas.length < 2 ? [] : rotas[0].roteiro.filter((e) => ids.has(e.id));
  const comuns = [...new Set(comunsEtapas.flatMap((e) => maquinas.filter((m) => (e.maquinasIds || []).includes(m.id)).map((m) => m.nome.trim())))];
  const lista = comuns.length <= 1 ? comuns.join("") : `${comuns.slice(0, -1).join(", ")} e ${comuns[comuns.length - 1]}`;
  return `O sistema escolhe quanto produzir em cada rota${comuns.length ? `; ${lista} ${comuns.length === 1 ? "é comum" : "são comuns"} às rotas.` : "."}`;
}

/**
 * Tom de destaque a partir da COR devolvida por corPorMargemPct/corPorLucroHora (src/lib/format.ts) — não há limiar aqui:
 * só traduz a cor já decidida em glifo e nome de tom, para o destaque não depender só de cor.
 */
export function tomDaCor(cor: string | undefined): "critico" | "atencao" | "positivo" | undefined {
  if (!cor) return undefined;
  if (cor === "var(--danger)") return "critico";
  if (cor === "var(--warning)") return "atencao";
  if (cor === "var(--accent)") return "positivo";
  return undefined;
}

/** Quantidade de meta com separador de milhar pt-BR, sem arredondar (o texto antigo mostrava o número cru). */
const fmtMeta = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 6 });
export function formatarMeta(v: number): string {
  return fmtMeta.format(v);
}

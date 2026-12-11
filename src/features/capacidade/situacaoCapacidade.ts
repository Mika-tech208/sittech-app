// Fase 10 / D5 — classificação (só APRESENTAÇÃO) do uso de capacidade por operação: folga, no limite ou sobrecarga.
// O motor (calcularAlocacaoSemanal), a alocação, as horas e as quantidades NÃO mudam: aqui só se lê o resultado.
//
// Problema: o arredondamento de peças do motor (pecasInteiras, PR #34) soma TOLERANCIA_PECAS = 1e-9 peça antes do
// floor. Quando isso recupera a peça que o ponto flutuante perdia (624,9999999999999 → 625), o consumo dessa peça
// pode passar da capacidade por um resíduo de ponto flutuante (ex.: 625 × 0,016 h = 10,000000000000002 h em 10 h,
// restante = −1,78·10⁻¹⁵ h ≈ 6·10⁻¹² s). Com o critério `restante < 0`, a tela pintava "sobrecarga" em operação
// que está EXATAMENTE cheia (100%).
//
// Limite (sem tolerância operacional nova): para cada item alocado n = floor(x + 1e-9) ⇒ n − x ≤ 1e-9 peça, então
// cada etapa desse item consome no máximo 1e-9 × tempoPorPeca horas além do que cabia. Somando todas as etapas de
// todos os itens alocados, o excesso que a tolerância do próprio motor pode criar em QUALQUER operação é no máximo
//     limite = TOLERANCIA_PECAS × Σ_itens alocados Σ_etapas tempoPorPeca(etapa)
// Excesso ≤ limite → "no limite" (100%, capacidade totalmente usada). Excesso > limite → "sobrecarga" (real).
// Ordem de grandeza: com dezenas de itens e tempos de 0,0002–1,6 h/peça o limite fica abaixo de 10⁻⁷ h (< 0,4 ms),
// enquanto qualquer sobrecarga real de 1 peça custa ≥ 1 tempo por peça. Um excesso real de 0,72 s (2·10⁻⁴ h)
// continua sobrecarga.
import { tempoPorPecaEtapa } from "@/features/capacidade/calculations";
import { TOLERANCIA_PECAS } from "@/lib/calculations/pecasInteiras";
import type { AlocacaoItemResultado, UsoPorOperacao } from "@/features/capacidade/types";
import type { PeriodoComDuracao } from "@/types/domain";

export type SituacaoCapacidade = "folga" | "no_limite" | "sobrecarga";

/** maior excesso (h) que a tolerância de arredondamento do motor pode produzir neste plano */
export function limiteResiduoArredondamento(resultados: AlocacaoItemResultado[], periodosComDuracao: PeriodoComDuracao[]): number {
  let somaTempos = 0;
  for (const r of resultados) {
    if (r.quantidadeAlocada <= 0 || !r.produto) continue;
    for (const etapa of r.produto.roteiro || []) {
      const t = tempoPorPecaEtapa(etapa, periodosComDuracao);
      if (t > 0) somaTempos += t;
    }
  }
  return TOLERANCIA_PECAS * somaTempos;
}

export function classificarUsoOperacao(u: Pick<UsoPorOperacao, "restante">, limite: number): SituacaoCapacidade {
  if (u.restante > 0) return "folga";
  if (-u.restante <= limite) return "no_limite";
  return "sobrecarga";
}

// Fase 8 / Frente C — aparência dos 6 estados JÁ calculados pela Validação (estado.ts decide; aqui só rótulo, glifo e tom).
// Rótulos idênticos aos de antes; o glifo acompanha o texto para não depender de cor.
import type { EstadoValidacao } from "@/features/producao-real/validacao-previsao/types";

export type TomEstado = "positivo" | "atencao" | "critico" | "neutro";

export const ESTADOS_VALIDACAO: { key: EstadoValidacao; label: string; glifo: string; tom: TomEstado }[] = [
  { key: "concluido", label: "Concluído", glifo: "✓", tom: "positivo" },
  { key: "no_ritmo", label: "No ritmo", glifo: "✓", tom: "positivo" },
  { key: "atencao", label: "Atenção", glifo: "◆", tom: "atencao" },
  { key: "inviavel_teoricamente", label: "Inviável teoricamente", glifo: "▲", tom: "critico" },
  { key: "sem_estimativa", label: "Sem estimativa", glifo: "—", tom: "neutro" },
  { key: "indisponivel_rotas", label: "Indicador indisponível", glifo: "·", tom: "neutro" },
];

export const ESTADO_VISUAL = Object.fromEntries(ESTADOS_VALIDACAO.map((e) => [e.key, e])) as Record<EstadoValidacao, (typeof ESTADOS_VALIDACAO)[number]>;

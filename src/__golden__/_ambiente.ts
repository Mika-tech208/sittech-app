// GOLDEN MASTER — ambiente determinístico compartilhado (não é arquivo de teste).
//
// 1. FUSO: os módulos de Produção Real (janelas, tempo restante, visão geral) usam a hora LOCAL do processo
//    (getFullYear/getHours…). Para o golden não depender da máquina, fixamos o fuso da fábrica ANTES de
//    qualquer Date ser criada. O motor da Escala já converte com Intl "America/Sao_Paulo" e não depende disso.
// 2. RELÓGIO: quando uma função usa a hora atual (ou recebe `agora`), usamos SEMPRE o mesmo instante:
//    2026-12-02T13:47:00Z = quarta-feira 02/12/2026 10:47 em São Paulo.
// 3. IDs: todas as fábricas deste diretório geram ids sequenciais/fixos — nunca Math.random.
import { afterAll, vi } from "vitest";

// ISOLAMENTO DO FUSO (revisão Fase 1/Frente D):
// - na importação o fuso é trocado (antes de qualquer Date dos módulos/fixtures importados depois);
// - CADA arquivo golden chama `usarFusoDaFabrica()` no topo: ela fixa o fuso de novo (o módulo pode vir do cache
//   com `--no-isolate`, sem reexecutar o efeito da importação) e DEVOLVE o fuso original no afterAll do arquivo.
// Antes, o fuso ficava trocado para sempre no processo: com `isolate: false`/`--no-isolate` vazava para os
// arquivos seguintes do mesmo worker (prova: src/__golden__/diagnostico/tzvazamento-*.diag.ts).
export const FUSO_FABRICA = "America/Sao_Paulo";
const TZ_ORIGINAL = process.env.TZ;
process.env.TZ = FUSO_FABRICA;

export function usarFusoDaFabrica(): void {
  process.env.TZ = FUSO_FABRICA;
  afterAll(() => {
    if (TZ_ORIGINAL === undefined) delete process.env.TZ;
    else process.env.TZ = TZ_ORIGINAL;
  });
}

export const INSTANTE_GOLDEN = "2026-12-02T13:47:00Z";

/** Liga o relógio falso (só Date) no instante golden e devolve esse instante como Date. */
export function fixarRelogio(instante: string = INSTANTE_GOLDEN): Date {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(instante));
  return new Date();
}

export function soltarRelogio(): void {
  vi.useRealTimers();
}

/** Map/Set -> objetos/arrays ordenados por chave, para o snapshot não depender da ordem de inserção quando ela não é parte do contrato. */
export function plano<T>(v: T): unknown {
  if (v instanceof Map) {
    const pares: [string, unknown][] = [...v.entries()].map(([k, x]) => [String(k), plano(x)]);
    return Object.fromEntries(pares.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  }
  if (v instanceof Set) return [...v].map(plano).sort();
  if (Array.isArray(v)) return v.map(plano);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, plano(x)]));
  return v;
}

/** Gerador de ids sequenciais determinísticos por prefixo. */
export function sequencia(prefixo: string): () => string {
  let n = 0;
  return () => `${prefixo}-${String(++n).padStart(3, "0")}`;
}

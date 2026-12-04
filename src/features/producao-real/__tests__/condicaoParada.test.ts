import { describe, it, expect } from "vitest";
import { contarParadasAgora, estaParadaAgora } from "@/features/producao-real/condicaoParada";

type M = { id: string; estadoPeriodo: "pendente" | "apontado" | "sem_producao"; estadoMaquina: "operando" | "parada" };

describe("condição 'parada agora' (independente da situação do apontamento)", () => {
  const grade: M[] = [
    { id: "a", estadoPeriodo: "pendente", estadoMaquina: "parada" },
    { id: "b", estadoPeriodo: "apontado", estadoMaquina: "parada" },
    { id: "c", estadoPeriodo: "sem_producao", estadoMaquina: "parada" },
    { id: "d", estadoPeriodo: "pendente", estadoMaquina: "operando" },
    { id: "e", estadoPeriodo: "apontado", estadoMaquina: "operando" },
  ];

  it("a contagem é exatamente o número de cartões marcados como parada (mesma função)", () => {
    expect(contarParadasAgora(grade)).toBe(grade.filter((m) => estaParadaAgora(m)).length);
    expect(contarParadasAgora(grade)).toBe(3);
  });

  it("conta parada em qualquer situação: pendente, apontada e sem produção", () => {
    const situacoes = grade.filter(estaParadaAgora).map((m) => m.estadoPeriodo).sort();
    expect(situacoes).toEqual(["apontado", "pendente", "sem_producao"]);
  });

  it("só conta a lista recebida (a grade): máquina fora da grade não entra", () => {
    expect(contarParadasAgora(grade.slice(3))).toBe(0);
    expect(contarParadasAgora([])).toBe(0);
  });
});

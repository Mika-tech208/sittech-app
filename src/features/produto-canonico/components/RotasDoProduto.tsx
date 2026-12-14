"use client";

// Fluxo do produto único por ROTA (Tela de Produtos): "ROTA 1 — Convencional: A → B → C → D" e "ROTA 2 — Automática: …", com custo e margem de cada rota.
// Apresentação pura: recebe as margens já calculadas (margemRotas.ts) e os nomes das máquinas. Só é renderizada para produto canônico (escondido até o cutover).
import type { Maquina } from "@/types/domain";
import type { MargemRota } from "../margemRotas";

export interface RotasDoProdutoProps {
  rotas: MargemRota[];
  maquinas: Pick<Maquina, "id" | "nome">[];
  formatarMoeda: (v: number) => string;
  /** 04/12: perfil sem custo/margem (podeVerCustoEMargem) — não mostra "custo … · margem …%". */
  ocultarValores?: boolean;
}

/** Máquinas das etapas presentes em TODAS as rotas (trecho comum), na ordem do fluxo. */
function maquinasComuns(rotas: MargemRota[], maquinas: Pick<Maquina, "id" | "nome">[]): string[] {
  if (rotas.length < 2) return [];
  const comuns = rotas[0].roteiro.filter((e) => rotas.every((r) => r.roteiro.some((x) => x.id === e.id)));
  const nomes = comuns.flatMap((e) => maquinas.filter((m) => (e.maquinasIds || []).includes(m.id)).map((m) => m.nome.trim()));
  return [...new Set(nomes)];
}

export default function RotasDoProduto({ rotas, maquinas, formatarMoeda, ocultarValores }: RotasDoProdutoProps) {
  const comuns = maquinasComuns(rotas, maquinas);
  const listaComuns = comuns.length <= 1 ? comuns.join("") : `${comuns.slice(0, -1).join(", ")} e ${comuns[comuns.length - 1]}`;
  return (
    <div data-testid="rotas-do-produto">
      {rotas.map(({ rota, roteiro, margem }) => (
        <p className="stx-prod-fluxo" key={rota.id}>
          <strong>{rota.nome}</strong>
          {": "}
          {roteiro.map((e) => {
            const nomes = maquinas.filter((m) => (e.maquinasIds || []).includes(m.id)).map((m) => m.nome);
            return `${e.operacao}${nomes.length ? ` (${nomes.join(", ")})` : ""}`;
          }).join(" → ")}
          {ocultarValores ? "" : ` · custo ${formatarMoeda(margem.custo)} · margem ${margem.margemPct.toFixed(0)}%`}
        </p>
      ))}
      <p className="stx-prod-ref">
        O sistema escolhe quanto produzir em cada rota{comuns.length ? `; ${listaComuns} ${comuns.length === 1 ? "é comum" : "são comuns"} às rotas.` : "."}
      </p>
    </div>
  );
}

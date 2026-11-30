"use client";

// Coluna da tabela de Produtos (Custo de produção / Margem / Lucro/hora) para produto único com rotas: UMA linha por rota ("Rota 1  R$ 0,08", "Rota 2  R$ 0,06"),
// para bater o olho na aba Produtos. Os números vêm de margemPorRota (mesma fórmula de calcularMargemProduto). Apresentação pura.
import type { MargemRota } from "../margemRotas";

export type CampoRota = "custo" | "margem" | "lucroHora";

export interface ValoresPorRotaProps {
  rotas: MargemRota[];
  campo: CampoRota;
  formatarMoeda: (v: number) => string;
  /** cor do valor (ex.: corPorMargemPct / corPorLucroHora); ausente = cor neutra */
  cor?: (v: number) => string;
}

export function valorDaRota(r: MargemRota, campo: CampoRota): number {
  return campo === "custo" ? r.margem.custo : campo === "margem" ? r.margem.margemPct : r.margem.lucroHora;
}

/** Lucro/hora da MELHOR rota (para ordenar a lista de produtos); 0 sem rota. */
export function melhorLucroHora(rotas: MargemRota[]): number {
  return rotas.length ? Math.max(...rotas.map((r) => r.margem.lucroHora)) : 0;
}

export default function ValoresPorRota({ rotas, campo, formatarMoeda, cor }: ValoresPorRotaProps) {
  return (
    <span className="num" data-testid={`valores-por-rota-${campo}`}>
      {rotas.map((r) => {
        const v = valorDaRota(r, campo);
        const texto = campo === "margem" ? `${v.toFixed(0)}%` : formatarMoeda(v);
        return (
          <span key={r.rota.id} title={r.rota.nome} style={{ display: "block", whiteSpace: "nowrap" }}>
            <span style={{ fontSize: 11, color: "var(--text-3)", marginRight: 6 }}>Rota {r.rota.ordem}</span>
            <span style={cor ? { color: cor(v) } : campo === "custo" ? { color: "var(--text-2)" } : undefined}>{texto}</span>
          </span>
        );
      })}
    </span>
  );
}

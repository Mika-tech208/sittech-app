"use client";

// Faixa 3 — Principais atenções (§9, aprovado). Até 3 IncidenteDesvio já
// deduplicados e priorizados por gerarFilaDesvios (severidade → recência
// → impacto → persistência) — nenhum score novo, nenhuma reordenação
// aqui. Evidência resumida = justificativaSeveridade do desvio principal
// (já é um texto curto e defensável, nunca inventa causa nova).
//
// Precision UI (Fase 2): placa + lista (V5 `.at`). A severidade já
// calculada passa a aparecer também em texto (SeverityIndicator: glifo +
// rótulo), não só pela cor do ponto. verNaOrigem continua idêntica.

import { useRouter } from "next/navigation";
import { Button, Plate, SectionHeader, SeverityIndicator } from "@/components/precision";
import type { AttentionItem } from "@/features/producao-real/visao-geral/types";
import { rotuloContexto } from "@/features/producao-real/desvios/contexto";

const SEVERIDADE: Record<AttentionItem["severidade"], "critical" | "warning" | "info"> = {
  critico: "critical", atencao: "warning", informativo: "info",
};

export default function PrincipaisAtencoes({ incidentes }: { incidentes: AttentionItem[] }) {
  const router = useRouter();

  function verNaOrigem(inc: AttentionItem) {
    if (!inc.desvioPrincipal.linkSugerido) return;
    const rota = inc.desvioPrincipal.linkSugerido === "produtividade" ? "/producao-real/indicadores" : "/producao-real/paradas";
    const f = inc.desvioPrincipal.filtrosDrillDown;
    const qs = new URLSearchParams();
    qs.set("dataInicial", f.dataInicial);
    qs.set("dataFinal", f.dataFinal);
    if (f.produtoId) qs.set("produtoId", f.produtoId);
    if (f.maquinaId) qs.set("maquinaId", f.maquinaId);
    if (f.operacaoId) qs.set("operacaoId", f.operacaoId);
    router.push(`${rota}?${qs.toString()}`);
  }

  return (
    <Plate aria-label="Principais atenções">
      <SectionHeader
        title="Principais atenções"
        action={<Button variant="ghost" size="sm" className="pxvg-link" onClick={() => router.push("/producao-real/desvios")}>Ver desvios <span aria-hidden="true">→</span></Button>}
      />

      {incidentes.length === 0 ? (
        <p className="pxvg-empty">Nenhum desvio identificado — tudo dentro do esperado, ou amostra insuficiente pra comparar.</p>
      ) : (
        <ol className="pxvg-at">
          {incidentes.map((inc) => (
            <li key={inc.id}>
              <button
                type="button" className="pxvg-at__item" data-com-destino={inc.desvioPrincipal.linkSugerido ? "true" : "false"}
                style={{ cursor: inc.desvioPrincipal.linkSugerido ? "pointer" : "default" }}
                onClick={() => verNaOrigem(inc)}
              >
                <SeverityIndicator severity={SEVERIDADE[inc.severidade]} />
                <span className="pxvg-at__titulo">{inc.desvioPrincipal.titulo}</span>
                <span className="pxvg-at__sub">{rotuloContexto(inc.contexto)} · {inc.desvioPrincipal.justificativaSeveridade}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </Plate>
  );
}

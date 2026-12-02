"use client";

// Faixa 3 — "Agora" (§8, aprovado). Máquinas paradas neste exato momento
// — o único sinal em tempo real da tela, nunca histórico. Duração via
// formatarTempoDecorrido (helper compartilhado, mesma fórmula do modal de
// encerrar ocorrência — nunca duplicada). Sem polling novo: o valor só
// atualiza quando a página re-renderiza (mesmo comportamento já existente
// no Apontamento). Sem barra "N/M fechadas" — esse total pertence ao
// domínio do Apontamento, não é um dos 6 domínios que esta composição
// já recebe (evitaria uma nova integração cruzada só pra layout).
//
// Precision UI (Fase 2): última coluna do console grafite (V5 `.c-ag`).

import { useRouter } from "next/navigation";
import { Button } from "@/components/precision";
import type { OcorrenciaAbertaResumo } from "@/features/producao-real/visao-geral/types";

export default function OcorrenciasAbertasCard({ ocorrencias }: { ocorrencias: OcorrenciaAbertaResumo[] }) {
  const router = useRouter();

  return (
    <div className="pxvg-agora">
      <div className="pxvg-agora__head">
        <h2 className="pxvg-agora__title">Agora</h2>
        {ocorrencias.length > 0 && (
          <span className="pxvg-agora__count">{ocorrencias.length} {ocorrencias.length === 1 ? "ocorrência aberta" : "ocorrências abertas"}</span>
        )}
        <Button variant="ghost" size="sm" className="pxvg-link" onClick={() => router.push("/producao-real")}>
          Ir para apontamento →
        </Button>
      </div>

      {ocorrencias.length === 0 ? (
        <p className="pxvg-empty">Nenhuma máquina parada agora.</p>
      ) : (
        <ul className="pxvg-agora__list">
          {ocorrencias.map((o) => (
            <li key={o.id} className="pxvg-agora__item">
              <span className="pxvg-agora__maq">{o.maquinaNome}</span>
              <span className="pxvg-agora__tempo">Há {o.tempoDecorridoRotulo}</span>
              <span className="pxvg-agora__desc">{o.motivoNome}{o.descricao ? ` · ${o.descricao}` : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

"use client";

// "Histórico semanal" da Previsão — SÓ apresentação, extraído do JSX da página no refino de ergonomia (Fase 5b).
// Mesmo markup, mesmos textos, mesmas classes e o mesmo clique/teclado de antes; nenhum cálculo aqui
// (as linhas chegam prontas de calcularHistoricoSemanal).
//
// PONTO DE ENCAIXE (fix/previsao-historico-semanal, 17d1c3d — NÃO mesclada): aquela correção muda
// useApontadoRealSemanas para devolver { mapas, falhas }. Ao integrá-la, a página troca UMA linha
// (a chamada do hook) e passa `falhas` para cá; a regra de exibição da correção ("indisponível", nunca zero,
// com a explicação no title) já está implementada abaixo e fica inerte enquanto `falhas` vier vazio.

import { useEffect, useRef } from "react";
import { weekLabel } from "@/lib/date";
import { APONTADO_REAL_PROGRESSO_DESDE } from "@/features/previsao/vigencia";
import AvisoPrecoOculto from "@/components/shared/AvisoPrecoOculto";
import type { calcularHistoricoSemanal } from "@/features/previsao/progressoSemana";

type LinhaHistorico = ReturnType<typeof calcularHistoricoSemanal>[number];

const SEM_FALHAS: ReadonlySet<string> = new Set();

export interface HistoricoSemanalPrevisaoProps {
  historicoSemanas: LinhaHistorico[];
  semanaAtual: string;
  verPrecoTela: boolean;
  onSelecionarSemana: (semanaInicio: string) => void;
  formatBRL: (v: number) => string;
  /** semanas cujo apontado real não pôde ser carregado (correção 17d1c3d/c772a01, integrada na rc2) */
  falhas?: ReadonlySet<string>;
}

export default function HistoricoSemanalPrevisao({
  historicoSemanas, semanaAtual, verPrecoTela, onSelecionarSemana, formatBRL, falhas = SEM_FALHAS,
}: HistoricoSemanalPrevisaoProps) {
  // a lista tem altura limitada (rolagem própria, cabeçalho fixo): ao trocar de semana, a linha atual fica à vista DENTRO da lista,
  // sem rolar a página. Só posição de rolagem — nenhuma linha é escondida nem reordenada.
  const listaRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const lista = listaRef.current;
    const atual = lista?.querySelector<HTMLElement>("[aria-current]");
    if (!lista || !atual || lista.scrollHeight <= lista.clientHeight) return;
    lista.scrollTop = Math.max(0, atual.offsetTop - lista.clientHeight / 2 + atual.offsetHeight / 2);
  }, [semanaAtual, historicoSemanas.length]);
  return (
    <div className="stx-prev-section pxpv-placa" data-pv="historico">
      <div className="stx-prev-section-head">
        <h2 className="stx-prev-section-title">Histórico semanal</h2>
      </div>
      {historicoSemanas.length === 0 ? (
        <div className="stx-empty">Nenhuma semana lançada ainda.</div>
      ) : (
        <div ref={listaRef} className="stx-hist-table pxpv-hist" data-sem-preco={verPrecoTela ? undefined : true}>
          <div className="stx-hist-row stx-hist-head">
            <span>Semana</span>{verPrecoTela && <><span>Previsto</span><span>Realizado</span></>}<span>%</span>
          </div>
          {historicoSemanas.map((h) => {
            const falhou = h.realizado === null && falhas.has(h.semanaInicio);
            return (
              <div
                className={`stx-hist-row${h.semanaInicio === semanaAtual ? " pxpv-hist--atual" : ""}`}
                key={h.semanaInicio}
                role="button"
                tabIndex={0}
                aria-current={h.semanaInicio === semanaAtual ? "true" : undefined}
                onClick={() => onSelecionarSemana(h.semanaInicio)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelecionarSemana(h.semanaInicio); } }}
              >
                <span>{weekLabel(h.semanaInicio).replace("Semana de ", "")}</span>
                {verPrecoTela && <>
                <span>{formatBRL(h.previsto)}</span>
                <span title={falhou ? "Não foi possível carregar o apontado real desta semana. Nova tentativa automática em até 60 s." : h.metodologia === "apontado_real" ? "Apontado real × preço congelado da Previsão" : "Realizado manual (metodologia histórica)"}>{h.realizado === null ? (falhou ? "indisponível" : "—") : formatBRL(h.realizado)}{h.metodologia === "apontado_real" ? " *" : ""}</span>
                </>}
                <span className={h.pct === null ? "" : h.pct >= 100 ? "positivo" : h.pct >= 70 ? "" : "negativo"}>{h.pct === null ? "—" : `${h.pct.toFixed(0)}%`}</span>
              </div>
            );
          })}
        </div>
      )}
      {!verPrecoTela && historicoSemanas.length > 0 && <AvisoPrecoOculto />}
      {verPrecoTela && historicoSemanas.some((h) => h.metodologia === "apontado_real") && (
        <p className="stx-prev-ref pxpv-hist__nota">* A partir da semana de {APONTADO_REAL_PROGRESSO_DESDE.split("-").reverse().join("/")} o realizado vem do Apontado real (preço congelado da Previsão). Semanas anteriores seguem o Realizado manual, como sempre foram.</p>
      )}
    </div>
  );
}

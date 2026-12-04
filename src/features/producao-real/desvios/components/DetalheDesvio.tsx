"use client";

// Detalhe expansível (§19-D) — separa explicitamente DESVIO / COMPARAÇÃO
// / EVIDÊNCIAS / IMPACTOS / POSSÍVEIS FATORES / CONFIANÇA (§11), e nunca
// afirma causalidade (§11/§12: "possível fator associado", "coincidiu
// com", "vale investigar" — nunca "foi causado por").
// Fase 8 / Frente C (só apresentação): hierarquia Situação → Comparação →
// Evidência → Confiança → Ações. Menos repetição sem perder informação:
// o título do desvio principal já está no card; a janela só aparece de novo
// num efeito quando for diferente; cada ressalva ("não prova causa",
// "nunca causa confirmada"…) aparece, com o mesmo texto, na 1ª seção daquele tipo.

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import type { DesvioDetectado, IncidenteDesvio } from "@/features/producao-real/desvios/types";
import { formatarBRLIndicador, formatarPecas, formatarMinutos } from "@/features/producao-real/indicadores/format";
import { percentualPtBR, variacaoPtBR, percentuaisDoTextoPtBR, ouIndisponivel } from "@/features/producao-real/apresentacao";

function formatarValor(valor: number, unidade: DesvioDetectado["unidade"]): string {
  if (unidade === "%") return percentualPtBR(valor) ?? "—";
  if (unidade === "min") return ouIndisponivel(formatarMinutos(valor)) ?? "—";
  if (unidade === "R$") return ouIndisponivel(formatarBRLIndicador(valor)) ?? "—";
  return ouIndisponivel(formatarPecas(valor)) ?? "—";
}

const JANELA: Record<DesvioDetectado["origemJanela"], string> = {
  operacional: "semana atual até agora vs. mesmo trecho da semana anterior",
  estrutural: "últimos 28 dias vs. 28 dias anteriores",
};

type Ressalvas = { evidencias: boolean; impactos: boolean; fatores: boolean };

function Campo({ rotulo, ressalva, children, className }: { rotulo: string; ressalva?: string | null; children: ReactNode; className?: string }) {
  return (
    <div className={`pxdv-campo${className ? ` ${className}` : ""}`}>
      <dt className="pxdv-campo__rotulo">
        {rotulo}
        {ressalva ? <span className="pxdv-campo__ressalva"> ({ressalva})</span> : null}
      </dt>
      <dd className="pxdv-campo__valor">{children}</dd>
    </div>
  );
}

function BlocoDesvio({ d, principal, janelaPrincipal, ressalvas }: { d: DesvioDetectado; principal: boolean; janelaPrincipal: DesvioDetectado["origemJanela"]; ressalvas: Ressalvas }) {
  const mostrarJanela = principal || d.origemJanela !== janelaPrincipal;
  return (
    <section className={`pxdv-bloco${principal ? " pxdv-bloco--principal" : ""}`} data-desvio-bloco>
      {!principal && <h4 className="pxdv-bloco__titulo" data-campo="bloco-titulo">{percentuaisDoTextoPtBR(d.titulo)}</h4>}
      <dl className="pxdv-campos">
        <Campo rotulo="Comparação" className="pxdv-campo--comparacao">
          {mostrarJanela && <p className="pxdv-janela" data-campo="bloco-janela">{JANELA[d.origemJanela]}</p>}
          <p className="pxdv-valores" data-campo="valores">
            <span className="pxdv-valores__ref">{formatarValor(d.valorReferencia, d.unidade)}</span>
            {" → "}
            <span className="pxdv-valores__atual">{formatarValor(d.valorAtual, d.unidade)}</span>
            {d.deltaPercentual !== null && <span className="pxdv-valores__delta"> ({variacaoPtBR(d.deltaPercentual) ?? "—"})</span>}
          </p>
          <p className="pxdv-sub" data-campo="magnitude">
            Magnitude: {d.magnitude} · Persistência: {d.persistente ? "sim" : "não"}
            {d.percentualPeriodosAfetados !== null && ` (${d.percentualPeriodosAfetados.toFixed(0)}% dos períodos)`}
          </p>
          <p className="pxdv-sub" data-campo="justificativa">{percentuaisDoTextoPtBR(d.justificativaSeveridade)}</p>
        </Campo>

        {d.evidencias.length > 0 && (
          <Campo rotulo="Evidências relacionadas" ressalva={ressalvas.evidencias ? "mesmo contexto e janela — não prova causa" : null}>
            <ul className="pxdv-lista">
              {d.evidencias.map((e, i) => (
                <li key={i} data-campo="evid">
                  {percentuaisDoTextoPtBR(e.descricao)} — <strong className="pxdv-lista__valor">{percentuaisDoTextoPtBR(e.valor)}</strong> <span className="pxdv-lista__fonte">({e.fonte})</span>
                </li>
              ))}
            </ul>
          </Campo>
        )}

        {d.impactos.length > 0 && (
          <Campo rotulo="Impactos" ressalva={ressalvas.impactos ? "só métricas já defensáveis — nunca faturamento perdido" : null}>
            <ul className="pxdv-lista">
              {d.impactos.map((imp, i) => (
                <li key={i} data-campo="imp">{imp.metrica}: <strong className="pxdv-lista__valor">{formatarValor(imp.valor, imp.unidade)}</strong></li>
              ))}
            </ul>
          </Campo>
        )}

        {d.possiveisFatores.length > 0 && (
          <Campo rotulo="Possíveis fatores" ressalva={ressalvas.fatores ? "hipóteses para investigação, nunca causa confirmada" : null}>
            <ul className="pxdv-lista">
              {d.possiveisFatores.map((f, i) => (
                <li key={i} data-campo="fat">{f.fator} — {percentuaisDoTextoPtBR(f.descricao)}</li>
              ))}
            </ul>
          </Campo>
        )}

        <Campo rotulo="Confiança" className="pxdv-campo--confianca">
          <span data-campo="confianca" data-confianca={d.confianca}>
            {d.confianca === "estimativa" ? "Estimativa (nunca gargalo/causa confirmada)" : "Calculado a partir dos snapshots oficiais"}
          </span>
        </Campo>
      </dl>
    </section>
  );
}

export default function DetalheDesvio({ incidente }: { incidente: IncidenteDesvio }) {
  const router = useRouter();

  function verNaOrigem() {
    if (!incidente.desvioPrincipal.linkSugerido) return;
    const rota = incidente.desvioPrincipal.linkSugerido === "produtividade" ? "/producao-real/indicadores" : "/producao-real/paradas";
    const f = incidente.desvioPrincipal.filtrosDrillDown;
    const qs = new URLSearchParams();
    qs.set("dataInicial", f.dataInicial);
    qs.set("dataFinal", f.dataFinal);
    if (f.produtoId) qs.set("produtoId", f.produtoId);
    if (f.maquinaId) qs.set("maquinaId", f.maquinaId);
    if (f.operacaoId) qs.set("operacaoId", f.operacaoId);
    router.push(`${rota}?${qs.toString()}`);
  }

  // Funcionários V1 (§18 daquela análise): sempre disponível, preservando
  // produto/operação/máquina/janela — NUNCA um funcionarioId específico
  // (um Desvio nunca isola uma pessoa como causa, só evidência de que
  // houve troca de operador no contexto — quem foi, a tela de
  // Funcionários mostra sem concluir causalidade).
  function verEmFuncionarios() {
    const f = incidente.desvioPrincipal.filtrosDrillDown;
    const qs = new URLSearchParams();
    qs.set("dataInicial", f.dataInicial);
    qs.set("dataFinal", f.dataFinal);
    if (f.produtoId) qs.set("produtoId", f.produtoId);
    if (f.maquinaId) qs.set("maquinaId", f.maquinaId);
    if (f.operacaoId) qs.set("operacaoId", f.operacaoId);
    router.push(`/producao-real/funcionarios?${qs.toString()}`);
  }

  // Ressalva de cada tipo de seção: mostrada (texto idêntico) na 1ª seção daquele tipo dentro do incidente.
  const todos = [incidente.desvioPrincipal, ...incidente.efeitos];
  const primeiro = (k: "evidencias" | "impactos" | "possiveisFatores") => todos.findIndex((d) => d[k].length > 0);
  const pEvid = primeiro("evidencias"), pImp = primeiro("impactos"), pFat = primeiro("possiveisFatores");
  const ressalvas = (i: number): Ressalvas => ({ evidencias: i === pEvid, impactos: i === pImp, fatores: i === pFat });
  const janelaPrincipal = incidente.desvioPrincipal.origemJanela;

  return (
    <div className="pxdv-det" data-campo="detalhe">
      {incidente.chaveFatorDominante && (
        <p className="pxdv-det__nota" data-campo="nota">
          <strong>Incidente principal:</strong> agrupado por fator dominante confiável (&quot;{incidente.chaveFatorDominante}&quot;) — {incidente.efeitos.length} efeito(s) observado(s) do mesmo fenômeno, listados abaixo.
        </p>
      )}
      <BlocoDesvio d={incidente.desvioPrincipal} principal janelaPrincipal={janelaPrincipal} ressalvas={ressalvas(0)} />
      {incidente.efeitos.length > 0 && (
        <div className="pxdv-det__efeitos">
          <h4 className="pxdv-det__grupo">Efeitos observados no mesmo incidente</h4>
          {incidente.efeitos.map((e, i) => <BlocoDesvio key={e.id} d={e} principal={false} janelaPrincipal={janelaPrincipal} ressalvas={ressalvas(i + 1)} />)}
        </div>
      )}
      <div className="pxdv-det__acoes">
        {incidente.desvioPrincipal.linkSugerido && (
          <button type="button" className="stx-btn-secondary" onClick={verNaOrigem}>
            {incidente.desvioPrincipal.linkSugerido === "produtividade" ? "Ver na Produtividade" : "Ver em Paradas"}
          </button>
        )}
        <button type="button" className="stx-btn-secondary" onClick={verEmFuncionarios}>Ver em Funcionários</button>
      </div>
    </div>
  );
}

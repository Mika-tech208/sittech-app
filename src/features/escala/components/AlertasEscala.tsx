"use client";

import type { AlertaEscala } from "@/features/escala/types";
import type { AlocacaoLinha, Nomes } from "@/hooks/useEscalaProducao";

function rotuloSlot(data?: string, periodoId?: string): string {
  if (!data) return "";
  const [, m, d] = data.split("-");
  return `${d}/${m}${periodoId ? ` ${periodoId.toUpperCase()}` : ""}`;
}

export default function AlertasEscala({ alocacoes, alertas, nomes }: { alocacoes: AlocacaoLinha[]; alertas: AlertaEscala[]; nomes: Nomes }) {
  const semPosto = alocacoes.filter((a) => !a.maquinaId);
  const porMotivo = new Map<string, number>();
  semPosto.forEach((a) => porMotivo.set(a.motivoSemPosto || "", (porMotivo.get(a.motivoSemPosto || "") ?? 0) + 1));
  const excecoes = alocacoes.filter((a) => a.excecaoRevezamento);

  const naoAtendida = alertas.filter((a) => a.tipo === "demanda_nao_atendida");
  const gargalos = alertas.filter((a) => a.tipo === "gargalo_sem_operador");
  const risco = alertas.filter((a) => a.tipo === "risco_falta_material");
  const semFunc = alertas.filter((a) => a.tipo === "sem_funcionarios");
  const acimaLimite = alertas.filter((a) => a.tipo === "wip_acima_do_limite");
  const rotacao = alertas.filter((a) => a.tipo === "rotacao_sem_solucao");
  const invalidas = alertas.filter((a) => a.tipo === "selecao_maquina_invalida");
  const planejadorFalhou = alertas.filter((a) => a.tipo === "planejador_corte_falhou");

  const vazio = semPosto.length === 0 && excecoes.length === 0 && alertas.length === 0;
  // Precision UI (Fase 6) — SÓ apresentação: mesmos filtros, contagens e textos; cada linha ganhou um tom semântico
  // (crítico = falta gente/peça ou plano não aplicado · atenção = previsão a revisar · informação = registro) e a marca visual dele.
  const linhas = [semPosto.length > 0, gargalos.length > 0, naoAtendida.length > 0, risco.length > 0, rotacao.length > 0, planejadorFalhou.length > 0, invalidas.length > 0, acimaLimite.length > 0, semFunc.length > 0, excecoes.length > 0].filter(Boolean).length;
  return (
    <section className="px-plate pxesc-painel pxesc-alertas" data-testid="esc-alertas" aria-labelledby="esc-alertas-titulo">
      <div className="pxesc-painel__cab">
        <h2 id="esc-alertas-titulo" className="pxesc-painel__titulo">Alertas gerenciais</h2>
        {!vazio && <span className="pxesc-contador" data-decorativo aria-hidden="true">{linhas} {linhas === 1 ? "tipo" : "tipos"}</span>}
      </div>
      {vazio && <p className="pxesc-muted" data-testid="esc-alerta" data-tom="ok">Nenhum alerta no último cálculo.</p>}
      <ul className="pxesc-alertas__lista">
        {semPosto.length > 0 && (
          <li className="pxesc-alerta pxesc-alerta--atencao" data-testid="esc-alerta" data-tom="atencao">
            <span className="pxesc-alerta__txt">
              <b>Possível subcarga da Previsão:</b> {semPosto.length} funcionário-período sem posto.
              <div className="pxesc-alerta__det">{[...porMotivo.entries()].map(([m, n]) => `${m} (${n})`).join(" · ")}</div>
            </span>
          </li>
        )}
        {gargalos.length > 0 && (
          <li className="pxesc-alerta pxesc-alerta--critico" data-testid="esc-alerta" data-tom="critico">
            <span className="pxesc-alerta__txt"><b>Gargalo sem operador:</b> {gargalos.length} período(s) com posto de gargalo descoberto por falta de funcionários (primeiro: {rotuloSlot(gargalos[0].data, gargalos[0].periodoId)}, {nomes.produtos.get(gargalos[0].produtoId || "") || "produto"}).</span>
          </li>
        )}
        {naoAtendida.length > 0 && (
          <li className="pxesc-alerta pxesc-alerta--critico" data-testid="esc-alerta" data-tom="critico">
            <span className="pxesc-alerta__txt">
              <b>Demanda da Previsão não atendida pela escala:</b>
              <div className="pxesc-alerta__det">{naoAtendida.map((a) => `${nomes.produtos.get(a.produtoId || "") || "Produto"}: ${Math.round(a.pecas || 0).toLocaleString("pt-BR")} peças`).join(" · ")}</div>
            </span>
          </li>
        )}
        {risco.length > 0 && (
          <li className="pxesc-alerta pxesc-alerta--atencao" data-testid="esc-alerta" data-tom="atencao">
            <span className="pxesc-alerta__txt"><b>Risco de falta de material:</b> {risco.length} etapa(s) seguinte(s) processariam mais peças do que a anterior já produziu ({risco.map((a) => nomes.produtos.get(a.produtoId || "") || "produto").join(", ")}). Estoque intermediário inicial é desconhecido — é alerta, não bloqueio.</span>
          </li>
        )}
        {rotacao.length > 0 && (
          <li className="pxesc-alerta pxesc-alerta--critico" data-testid="esc-alerta" data-tom="critico">
            <span className="pxesc-alerta__txt">
              <b>Sem escala válida sem repetir a operação (revezamento):</b> {rotacao.length} período(s) com posto sem operador por causa do revezamento obrigatório (regra ergonômica, sem exceção).
              <div className="pxesc-alerta__det">{rotacao.slice(0, 5).map((a) => `${rotuloSlot(a.data, a.periodoId)}: ${a.motivo ?? ""}`).join(" | ")}{rotacao.length > 5 ? ` … e mais ${rotacao.length - 5}` : ""}</div>
              <div className="pxesc-alerta__det">Alternativas: habilitar mais pessoas nessa operação; selecionar máquina de outra operação; reduzir ou redistribuir os postos dessa operação; ou aceitar o posto vazio.</div>
            </span>
          </li>
        )}
        {planejadorFalhou.length > 0 && (
          <li className="pxesc-alerta pxesc-alerta--critico" data-testid="esc-alerta" data-tom="critico">
            <span className="pxesc-alerta__txt">
              <b>Replanejamento automático NÃO aplicado:</b> o plano anterior foi mantido porque o novo plano não passou nas verificações de segurança (cadeia, material, pessoas, máquinas, revezamento).
              <div className="pxesc-alerta__det">{planejadorFalhou.map((a) => a.motivo ?? "").join(" | ")}</div>
              <div className="pxesc-alerta__det">Confira o plano manualmente; o sistema tenta de novo no próximo evento.</div>
            </span>
          </li>
        )}
        {invalidas.length > 0 && (
          <li className="pxesc-alerta pxesc-alerta--atencao" data-testid="esc-alerta" data-tom="atencao">
            <span className="pxesc-alerta__txt">
              <b>Previsão com máquina que o roteiro atual não permite:</b> {invalidas.length} seleção(ões) ignorada(s) pela Escala (nenhum posto é gerado com máquina de outra operação).
              <div className="pxesc-alerta__det">{[...new Set(invalidas.map((a) => `${nomes.produtos.get(a.produtoId || "") || "Produto"} — ${nomes.maquinas.get(a.maquinaId || "") || a.maquinaId?.slice(0, 8) || "máquina"}`))].slice(0, 8).join(" · ")}</div>
              <div className="pxesc-alerta__det">Revise a Previsão (editar o item) — a Escala não corrige a Previsão sozinha.</div>
            </span>
          </li>
        )}
        {acimaLimite.length > 0 && (
          <li className="pxesc-alerta pxesc-alerta--atencao" data-testid="esc-alerta" data-tom="atencao">
            <span className="pxesc-alerta__txt">
              <b>Estoque intermediário acima do limite definido:</b> novo WIP impedido; o previsto continua podendo consumir o saldo.
              <div className="pxesc-alerta__det">{acimaLimite.map((a) => `${nomes.produtos.get(a.produtoId || "") || "Produto"}: ${Math.round(a.pecas || 0).toLocaleString("pt-BR")} confirmadas, limite ${Math.round(a.quantidade || 0).toLocaleString("pt-BR")}`).join(" · ")}</div>
            </span>
          </li>
        )}
        {semFunc.length > 0 && (
          <li className="pxesc-alerta pxesc-alerta--critico" data-testid="esc-alerta" data-tom="critico"><span className="pxesc-alerta__txt"><b>Sem funcionários disponíveis</b> em {semFunc.length} período(s).</span></li>
        )}
        {excecoes.length > 0 && (
          <li className="pxesc-alerta pxesc-alerta--info" data-testid="esc-alerta" data-tom="info">
            <span className="pxesc-alerta__txt">
              <b>Exceções de revezamento ({excecoes.length}):</b>
              <div className="pxesc-alerta__det">
                {excecoes.slice(0, 6).map((a) => `${nomes.funcionarios.get(a.funcionarioId) || "Funcionário"} — ${rotuloSlot(a.data, a.periodoId)}: ${a.motivoExcecao}`).join(" | ")}
                {excecoes.length > 6 ? ` … e mais ${excecoes.length - 6}` : ""}
              </div>
            </span>
          </li>
        )}
      </ul>
    </section>
  );
}

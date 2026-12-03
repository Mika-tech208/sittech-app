"use client";

// Cobertura da equipe na Previsão Semanal.
//
// Pergunta que responde ANTES de gerar a Escala: "a carga programada é suficiente para manter
// 100% da equipe produtiva ocupada?". A resposta vem do MESMO motor que depois gera a Escala
// (rota /api/escala/simular-cobertura) — aqui não existe nenhuma fórmula paralela.
//
// - Previsto = compromisso da semana e NUNCA muda por causa desta tela.
// - Adicional = carga extra (produto acabado) só para ocupar capacidade ociosa. É uma camada
//   separada: o usuário aplica a sugestão (revisável) ou digita; ao editar, a consequência é
//   recalculada na hora. Nada é salvo sem o clique em "Salvar carga adicional".
// - Nenhuma comparação entre funcionários.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { analisarCoberturaNoServidor } from "@/lib/escala/disparar";
import type { SimulacaoCobertura } from "@/lib/escala/simularCobertura";
import { resumirConfirmacaoSugestao } from "@/features/previsao/confirmacaoSugestao";
import type { CoberturaSemana, CausaOciosidade } from "@/features/escala/cobertura";
import { formatBRL, formatQtd, toNumber } from "@/lib/format";
import type { Produto, PrevisaoItem } from "@/types/domain";
import Recolhivel from "@/features/previsao/components/Recolhivel";
import CargaAdicionalEtapas from "@/features/previsao/components/CargaAdicionalEtapas";
import { CartoesCoberturaAtingibilidade, DetalheAtingibilidade, ESTILOS_ATINGIBILIDADE, RecomendacaoMaquinaGlobal } from "@/features/previsao/components/AtingibilidadePrevisto";
import { ROTULO_STATUS } from "@/features/previsao/atingibilidadeTexto";
import { useWipModo } from "@/hooks/useWipModo";
import { algumProdutoComRotasAlternativas } from "@/features/produto-canonico/indicadores";
import IndicadorIndisponivel from "@/features/produto-canonico/components/IndicadorIndisponivel";
import type { ModeloCanonico } from "@/features/produto-canonico/tipos";
import {
  acabadoDe,
  alterado as rascunhoEtapasAlterado,
  numerosDeEtapas,
  payloadEtapas,
  preencherComSugestao,
  rascunhoSalvo,
  resumirConfirmacaoWip,
  temErro as rascunhoEtapasComErro,
  type EtapaRef,
  type RascunhoEtapas,
} from "@/features/previsao/adicionalEtapas";

const ESTILOS = `
.stx-cob-topo { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; }
.stx-cob-acoes { display:flex; gap:8px; flex-wrap:wrap; }
.stx-cob-hero { margin:14px 0 6px; }
.stx-cob-pct { font-size:30px; font-weight:800; line-height:1.1; }
.stx-cob-sub { color:var(--text-muted); font-size:13px; margin:2px 0; }
.stx-cob-alerta { margin:8px 0; padding:10px 12px; border-radius:10px; font-size:13px; background:rgba(240,173,78,.14); color:var(--warning); }
.stx-cob-ok { margin:8px 0; padding:10px 12px; border-radius:10px; font-size:13px; background:rgba(60,200,140,.12); color:var(--accent); }
.stx-cob-bloco { margin-top:16px; }
.stx-cob-bloco h3 { font-size:13px; font-weight:700; margin:0 0 6px; text-transform:uppercase; letter-spacing:.04em; color:var(--text-muted); }
.stx-cob-linha { display:flex; justify-content:space-between; gap:12px; padding:7px 0; border-bottom:1px solid var(--border, rgba(255,255,255,.08)); font-size:13px; flex-wrap:wrap; }
.stx-cob-linha small { display:block; color:var(--text-muted); }
.stx-cob-tabela { width:100%; border-collapse:collapse; font-size:13px; }
.stx-cob-tabela th { text-align:right; font-weight:600; color:var(--text-muted); padding:6px 6px; border-bottom:1px solid var(--border, rgba(255,255,255,.12)); white-space:nowrap; }
.stx-cob-tabela th:first-child, .stx-cob-tabela td:first-child { text-align:left; }
.stx-cob-tabela td { text-align:right; padding:7px 6px; border-bottom:1px solid var(--border, rgba(255,255,255,.08)); vertical-align:top; }
.stx-cob-input { width:96px; text-align:right; }
.stx-cob-dica { color:var(--text-muted); font-size:12px; margin:4px 0 0; }
.stx-cob-grade { display:grid; gap:4px; font-size:12px; overflow-x:auto; }
.stx-cob-cel { padding:4px 6px; border-radius:6px; text-align:center; min-width:46px; }
.stx-cob-rolagem { overflow-x:auto; }
.stx-cob-neg { color:var(--danger); }
.stx-cob-rec { margin:8px 0; padding:10px 12px; border-radius:10px; background:rgba(255,255,255,.04); font-size:13px; }
.stx-cob-rec ul { margin:4px 0 0 18px; padding:0; }
.stx-cob-nota { color:var(--text-muted); font-size:12px; margin:6px 0 0; }
${ESTILOS_ATINGIBILIDADE}
`;

const ROTULO_CAUSA: Record<CausaOciosidade, { titulo: string; explica: string }> = {
  carga: { titulo: "Falta de carga", explica: "Existe máquina selecionada livre, mas a quantidade programada acabou." },
  maquina_nao_selecionada: { titulo: "Falta de máquina/posto selecionado", explica: "Há recurso compatível do roteiro que não foi selecionado na Previsão." },
  recurso_indisponivel: { titulo: "Recurso indisponível", explica: "A máquina que a etapa usaria está indisponível." },
  sem_recurso_compativel: { titulo: "Sem recurso possível", explica: "Não há máquina livre nem compatível para ocupar essas pessoas." },
  limite_estoque: { titulo: "Limite de estoque intermediário", explica: "A máquina está livre e há adicional programado, mas o estoque entre as etapas já está no limite." },
  aguardando_etapa_anterior: { titulo: "Aguardando a etapa anterior", explica: "A máquina está livre e há adicional programado, mas a etapa anterior ainda não produziu o material (pipeline)." },
  revezamento_obrigatorio: { titulo: "Revezamento obrigatório", explica: "Há posto livre, mas ninguém pode ocupá-lo sem repetir a mesma operação em períodos consecutivos (regra ergonômica, sem exceção). O posto fica sem operador." },
};
const ORDEM_CAUSAS: CausaOciosidade[] = ["carga", "maquina_nao_selecionada", "recurso_indisponivel", "sem_recurso_compativel", "limite_estoque", "aguardando_etapa_anterior", "revezamento_obrigatorio"];
const NOMES_PERIODO: Record<string, string> = { m1: "M1", m2: "M2", m3: "M3", t1: "T1", t2: "T2", t3: "T3" };

function pct(v: number): string {
  return `${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}
function horas(min: number): string {
  return `${(min / 60).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`;
}
// "14h 20min" (ou "50min", "3h") a partir de minutos — usado no resumo do cabeçalho recolhido.
function duracao(min: number): string {
  const total = Math.round(min);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}min`;
  return m === 0 ? `${h}h` : `${h}h ${m}min`;
}
function dataCurta(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

export interface CoberturaEquipeProps {
  semanaInicio: string;
  itens: PrevisaoItem[]; // previstos (salvos ou, em modo simulação, os simulados)
  modoSimulacao: boolean;
  salvando: boolean;
  onSalvarAdicional: (adicionalPorItemId: Record<string, number>, adicionalPorEtapaPorItemId?: Record<string, Record<string, number>>) => Promise<boolean>;
  produtos?: Produto[]; // roteiro de cada produto (etapas do adicional por etapa)
  /** modelos canônicos vigentes: com produto de rotas alternativas nos itens a simulação (motor linear) NÃO é consultada e a tela mostra a mensagem de indicador indisponível */
  modelosRotas?: ModeloCanonico[];
}

export default function CoberturaEquipe({ semanaInicio, itens, modoSimulacao, salvando, onSalvarAdicional, produtos = [], modelosRotas = [] }: CoberturaEquipeProps) {
  // Adicional por etapa (acabado + estoque intermediário): só quando o parâmetro wip_modo está "ativo". Desligado = tela anterior.
  const modoWip = useWipModo(true);
  const etapasDe = useCallback(
    (produtoId: string): EtapaRef[] => (produtos.find((p) => p.id === produtoId)?.roteiro ?? []).map((e) => ({ id: e.id, nome: e.operacao })),
    [produtos]
  );
  const salvos = useMemo(() => Object.fromEntries(itens.map((i) => [i.id, String(i.quantidadeAdicional ?? 0)])), [itens]);
  const salvosEtapas = useMemo(() => rascunhoSalvo(itens, etapasDe), [itens, etapasDe]);
  const assinatura = useMemo(
    () => `${semanaInicio}|${modoWip}|${itens.map((i) => `${i.id}:${i.quantidade}:${i.quantidadeAdicional ?? 0}:${JSON.stringify(i.adicionalPorEtapa ?? {})}:${JSON.stringify(i.maquinasPorEtapa ?? {})}`).join(",")}`,
    [semanaInicio, itens, modoWip]
  );

  const [rascunho, setRascunho] = useState<Record<string, string>>(salvos);
  const [rascunhoEtapas, setRascunhoEtapas] = useState<RascunhoEtapas>(salvosEtapas);
  const [sugestaoWip, setSugestaoWip] = useState<SimulacaoCobertura["sugestaoWip"]>(null);
  const [analise, setAnalise] = useState<SimulacaoCobertura | null>(null);
  const [sugestao, setSugestao] = useState<SimulacaoCobertura["sugestao"]>(null);
  const [recGlobal, setRecGlobal] = useState<SimulacaoCobertura["recomendacaoGlobal"]>(null);
  const [analisouComSugestao, setAnalisouComSugestao] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [expandido, setExpandido] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [indisponivelServidor, setIndisponivelServidor] = useState(false); // a rota respondeu "indisponível" (semana no modo produto único)
  const seq = useRef(0);
  const jaAnalisou = useRef(false);

  // Mudou a semana/itens salvos: volta ao que está gravado e descarta análise e sugestão antigas.
  useEffect(() => {
    setRascunho(salvos);
    setRascunhoEtapas(salvosEtapas);
    setSugestaoWip(null);
    setRecGlobal(null);
    setAnalisouComSugestao(false);
    setAnalise(null);
    setSugestao(null);
    setConfirmando(false);
    setErro(null);
    setAviso(null);
    setIndisponivelServidor(false);
    jaAnalisou.current = false;
  }, [assinatura, salvos, salvosEtapas]);

  const itensPayload = useCallback(
    (r: Record<string, string>, re: RascunhoEtapas) =>
      itens.map((i) => {
        const etapas = etapasDe(i.produtoId);
        return {
          produto_id: i.produtoId,
          quantidade: i.quantidade,
          valor_unitario: i.precoOculto ? undefined : i.valorUnitario, // V15: sem preço visível, o servidor usa o gravado
          quantidade_adicional: modoWip ? acabadoDe(etapas, re[i.id] ?? {}) : Math.max(0, toNumber(r[i.id] ?? 0) || 0),
          ...(modoWip ? { adicional_etapas: numerosDeEtapas(etapas, re[i.id] ?? {}) } : {}),
          maquinas_por_etapa: i.maquinasPorEtapa ?? {},
        };
      }),
    [itens, modoWip, etapasDe]
  );

  const executar = useCallback(
    async (r: Record<string, string>, re: RascunhoEtapas, comSugestao: boolean) => {
      const minha = ++seq.current;
      setCarregando(true);
      setErro(null);
      const resp = await analisarCoberturaNoServidor(semanaInicio, { sugerir: comSugestao, itens: itensPayload(r, re) });
      if (minha !== seq.current) return; // chegou uma análise mais nova
      setCarregando(false);
      if (!resp.ok) {
        setErro(resp.erro);
        return;
      }
      if ("indisponivel" in resp) {
        // sem números: nada de análise/sugestão (nunca zero); o bloco passa a mostrar só a mensagem, como no caso decidido pelos itens
        setAnalise(null);
        setSugestao(null);
        setSugestaoWip(null);
        setRecGlobal(null);
        setIndisponivelServidor(true);
        return;
      }
      jaAnalisou.current = true;
      setAnalise(resp.dados);
      if (comSugestao) {
        // a sugestão e as recomendações (máquina + carga) partem SÓ do previsto — independem do adicional digitado
        setSugestao(resp.dados.sugestao);
        setSugestaoWip(resp.dados.sugestaoWip ?? null);
        setRecGlobal(resp.dados.recomendacaoGlobal ?? null);
        setAnalisouComSugestao(true);
      }
    },
    [semanaInicio, itensPayload]
  );

  // edição manual: recalcula a cobertura e mostra a consequência (depois da 1ª análise)
  useEffect(() => {
    if (!jaAnalisou.current) return;
    const t = setTimeout(() => void executar(rascunho, rascunhoEtapas, false), 700);
    return () => clearTimeout(t);
  }, [rascunho, rascunhoEtapas, executar]);

  const nomeMaq = (id: string) => analise?.nomes.maquinas[id] ?? "máquina";
  const nomeProd = (id: string) => (analise?.nomes.produtos[id] ?? itens.find((i) => i.produtoId === id)?.produtoNome ?? "produto").trim();
  const nomeEtapa = (id: string | null) => (id ? analise?.nomes.etapas[id] ?? "etapa" : "—");

  const alterado = modoWip
    ? rascunhoEtapasAlterado(itens, etapasDe, rascunhoEtapas)
    : itens.some((i) => (toNumber(rascunho[i.id] ?? 0) || 0) !== (i.quantidadeAdicional ?? 0));
  const comErroEtapas = modoWip && rascunhoEtapasComErro(itens, etapasDe, rascunhoEtapas);

  // "Aplicar sugestão" abre uma confirmação simples; confirmar apenas PREENCHE os valores para revisão.
  function aplicarSugestao() {
    if (!(modoWip ? sugestaoWip : sugestao) || !analise) return;
    setConfirmando(true);
  }

  function preencherSugestao() {
    if (modoWip) {
      if (!sugestaoWip) return;
      setConfirmando(false);
      setRascunhoEtapas(preencherComSugestao(itens, etapasDe, sugestaoWip));
      setAviso("Sugestão preenchida por etapa para você revisar. Nada foi salvo ainda.");
      return;
    }
    if (!sugestao) return;
    setConfirmando(false);
    const novo: Record<string, string> = { ...rascunho };
    const primeiroPorProduto = new Map<string, string>();
    itens.forEach((i) => {
      if (!primeiroPorProduto.has(i.produtoId)) primeiroPorProduto.set(i.produtoId, i.id);
      novo[i.id] = "0";
    });
    sugestao.porProduto.forEach((p) => {
      const itemId = primeiroPorProduto.get(p.produtoId);
      if (itemId) novo[itemId] = String(p.adicionalSugerido);
    });
    setRascunho(novo);
    setAviso("Sugestão preenchida na coluna Adicional para você revisar. Nada foi salvo ainda.");
  }

  async function salvar() {
    if (modoSimulacao || gravando) return;
    setGravando(true);
    setAviso(null);
    if (modoWip && comErroEtapas) {
      setGravando(false);
      setAviso("Corrija os valores por etapa antes de salvar.");
      return;
    }
    const ok = modoWip
      ? await onSalvarAdicional(Object.fromEntries(itens.map((i) => [i.id, acabadoDe(etapasDe(i.produtoId), rascunhoEtapas[i.id] ?? {})])), payloadEtapas(itens, etapasDe, rascunhoEtapas))
      : await onSalvarAdicional(Object.fromEntries(itens.map((i) => [i.id, Math.max(0, toNumber(rascunho[i.id] ?? 0) || 0)])));
    setGravando(false);
    setAviso(ok ? "Carga adicional salva. O previsto não foi alterado." : "Não foi possível salvar a carga adicional.");
  }

  const cob: CoberturaSemana | null = analise?.atual ?? null;
  const c = cob?.porCausa;
  const horasDeCausa = (k: CausaOciosidade) => (c ? c[k].minutos : 0);
  const pessoasDeCausa = (k: CausaOciosidade) => (c ? c[k].pessoasPeriodo : 0);
  const cargaMin = horasDeCausa("carga");
  const maqMin = horasDeCausa("maquina_nao_selecionada");

  let conclusao: string | null = null;
  if (cob && cob.minutosSemPosto > 0) {
    if (cargaMin > 0 && maqMin === 0) conclusao = "Falta de PEÇAS: existe capacidade ociosa nas máquinas já selecionadas. Programar mais produção (carga adicional) pode ocupar a equipe.";
    else if (maqMin > 0 && cargaMin === 0) conclusao = "Aumentar a quantidade NÃO resolve: faltam postos/máquinas selecionados na Previsão.";
    else if (maqMin > 0 && cargaMin > 0) conclusao = `Parte é falta de peças (${horas(cargaMin)}) e parte é falta de postos/máquinas (${horas(maqMin)}): só programar mais quantidade não resolve tudo.`;
  }

  // Resumo mostrado no cabeçalho com o bloco recolhido (só leitura do que já foi calculado).
  let resumoCab: string;
  if (carregando && !cob) resumoCab = "analisando…";
  else if (erro && !cob) resumoCab = "não foi possível analisar";
  else if (!cob) resumoCab = "ainda não analisada";
  else if (cob.minutosDisponiveis === 0) resumoCab = "nenhum funcionário disponível nos períodos restantes";
  else if (cob.minutosSemPosto === 0) resumoCab = "100% ✓";
  else resumoCab = `${pct(cob.percentual)} · ${duracao(cob.minutosSemPosto)} sem posto`;
  if (cob && analise && cob.minutosDisponiveis > 0) resumoCab += ` · Previsto: ${ROTULO_STATUS[analise.atingibilidade.status]}`;

  // Produto com rotas alternativas: a simulação (gerarEscala por ordem) e as sugestões de adicional/WIP/máquina não valem. Nada é consultado; o bloco só mostra a mensagem.
  // O servidor decide também pela SEMANA (modo produto único), mesmo sem item de rotas alternativas: a resposta "indisponível" tem o mesmo tratamento.
  if (indisponivelServidor || algumProdutoComRotasAlternativas(itens.map((i) => i.produtoId), modelosRotas)) {
    return (
      <div className="stx-panel" data-testid="cobertura-indisponivel">
        <p className="stx-panel-title">Cobertura da equipe</p>
        <IndicadorIndisponivel />
      </div>
    );
  }

  return (
    <div className="stx-panel">
      <style>{ESTILOS}</style>
      <Recolhivel id="previsao-cobertura-equipe" titulo="Cobertura da equipe" resumo={`· ${resumoCab}`}>
      <div className="stx-cob-topo">
        <div>
          <p className="stx-panel-sub">
            Simula a Escala desta semana com o mesmo motor que a gera, para saber se a programação ocupa toda a equipe produtiva.
            Considera dias produtivos, equipe selecionada e ausências já registradas, nos períodos ainda não iniciados.
          </p>
        </div>
        <div className="stx-cob-acoes">
          <button className="stx-prev-pill-btn" disabled={carregando || salvando} onClick={() => void executar(rascunho, rascunhoEtapas, true)} title="Simula a Escala com o mesmo motor e já calcula a sugestão de carga adicional">
            {carregando && !cob ? "Analisando…" : "Analisar cobertura"}
          </button>
        </div>
      </div>

      <p className="stx-cob-nota" title="Cobertura da equipe = simulação da Escala (responde se os funcionários terão posto ao longo dos períodos). Uso estimado em horas-máquina = leitura anterior, baseada na carga produtiva e nas máquinas.">
        <b>Cobertura da equipe</b> é a simulação da Escala: responde se os funcionários terão posto ao longo dos períodos. Não é o mesmo que o <b>Uso estimado em horas-máquina</b> (leitura anterior, baseada na carga produtiva/máquinas) — os dois percentuais medem coisas diferentes.
      </p>

      {erro && <p className="stx-save-error">{erro}</p>}
      {aviso && <p className="stx-cob-sub">{aviso}</p>}

      {!cob && !erro && <p className="stx-cob-dica">Clique em “Analisar cobertura” para ver a situação da semana e a sugestão de carga adicional.</p>}

      {cob && analise && (
        <>
          {cob.minutosDisponiveis === 0 ? (
            <p className="stx-cob-alerta">Nenhum funcionário disponível nos períodos ainda não iniciados desta semana (verifique equipe produtiva, dias produtivos e se a semana já passou).</p>
          ) : (
            <>
              <CartoesCoberturaAtingibilidade cob={cob} pessoas={analise.pessoasComPosto} ating={analise.atingibilidade} />
              {cob.minutosSemPosto > 0 ? <p className="stx-cob-alerta">Programação insuficiente para ocupar toda a equipe.</p> : <p className="stx-cob-ok">A programação ocupa toda a equipe.</p>}
              {analise.somentePrevisto.minutosSemPosto !== cob.minutosSemPosto && (
                <p className="stx-cob-sub">
                  Só com o previsto: {pct(analise.somentePrevisto.percentual)} ({horas(analise.somentePrevisto.minutosSemPosto)} sem posto). Com a carga adicional informada: {pct(cob.percentual)}.
                </p>
              )}

              {cob.minutosSemPosto > 0 && (
                <div className="stx-cob-bloco">
                  <h3>Por que a equipe fica sem posto?</h3>
                  {ORDEM_CAUSAS.filter((k) => pessoasDeCausa(k) > 0).map((k) => (
                    <div className="stx-cob-linha" key={k}>
                      <span>
                        <b>{ROTULO_CAUSA[k].titulo}</b>
                        <small>{ROTULO_CAUSA[k].explica}</small>
                      </span>
                      <span>{pessoasDeCausa(k)} períodos-pessoa · {horas(horasDeCausa(k))}</span>
                    </div>
                  ))}
                  {conclusao && <p className="stx-cob-sub" style={{ marginTop: 8 }}><b>{conclusao}</b></p>}
                </div>
              )}

              <DetalheAtingibilidade ating={analise.atingibilidade} nomeProd={nomeProd} nomeEtapa={nomeEtapa} nomeMaq={nomeMaq} />

              {analise.etapasSemMaquina.length > 0 && (
                <div className="stx-cob-bloco">
                  <h3>Etapas sem máquina selecionada</h3>
                  {analise.etapasSemMaquina.map((e) => (
                    <div className="stx-cob-linha" key={`${e.produtoId}|${e.etapaId}`}>
                      <span><b>{nomeProd(e.produtoId)} › {nomeEtapa(e.etapaId)}</b><small>Etapa de produto previsto sem nenhuma máquina selecionada — o produto não fecha. Compatíveis do roteiro: {e.compativeis.map(nomeMaq).join(", ") || "nenhuma cadastrada"}</small></span>
                    </div>
                  ))}
                </div>
              )}

              <RecomendacaoMaquinaGlobal g={recGlobal} nomeProd={nomeProd} nomeEtapa={nomeEtapa} nomeMaq={nomeMaq} jaAnalisouComSugestao={analisouComSugestao} />

              <div className="stx-cob-bloco">
                <button className="stx-prev-pill-btn" onClick={() => setExpandido((v) => !v)}>{expandido ? "Ocultar" : "Ver"} por dia/período</button>
                {expandido && (
                  <div className="stx-cob-rolagem" style={{ marginTop: 8 }}>
                    <table className="stx-cob-tabela">
                      <thead>
                        <tr><th>Dia</th><th>Cobertura</th>{["m1", "m2", "m3", "t1", "t2", "t3"].map((p) => <th key={p}>{NOMES_PERIODO[p]}</th>)}</tr>
                      </thead>
                      <tbody>
                        {cob.dias.map((d) => (
                          <tr key={d.data}>
                            <td>{dataCurta(d.data)}</td>
                            <td>{pct(d.percentual)}</td>
                            {["m1", "m2", "m3", "t1", "t2", "t3"].map((pid) => {
                              const p = d.periodos.find((x) => x.periodoId === pid);
                              if (!p) return <td key={pid}>—</td>;
                              const causas = ORDEM_CAUSAS.filter((k) => p.causas[k] > 0).map((k) => `${ROTULO_CAUSA[k].titulo}: ${p.causas[k]}`).join(" · ");
                              return (
                                <td key={pid} title={causas || "equipe toda ocupada"} style={{ color: p.semPosto > 0 ? "var(--warning)" : "var(--text-muted)" }}>
                                  {p.semPosto > 0 ? `${p.semPosto} sem posto` : "ok"}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="stx-cob-dica">Passe o mouse (ou toque) numa célula para ver a causa. Números são pessoas sem posto no período — sem identificar funcionários.</p>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}

      {modoWip ? (
        <CargaAdicionalEtapas
          itens={itens}
          etapasDe={etapasDe}
          rascunho={rascunhoEtapas}
          onEditar={(itemId, etapaId, valor) => setRascunhoEtapas((r) => ({ ...r, [itemId]: { ...(r[itemId] ?? {}), [etapaId]: valor } }))}
          analise={analise}
          sugestao={sugestaoWip}
          nomeProd={nomeProd}
          nomeEtapa={nomeEtapa}
          nomeMaq={nomeMaq}
          carregando={carregando}
          salvandoOuSimulando={modoSimulacao || salvando}
          modoSimulacao={modoSimulacao}
          gravando={gravando}
          alterado={alterado}
          temErro={comErroEtapas}
          onAplicar={aplicarSugestao}
          onSalvar={() => void salvar()}
          onDesfazer={() => setRascunhoEtapas(salvosEtapas)}
        />
      ) : (
        <>
      <div className="stx-cob-bloco">
        <h3>Previsto × Adicional × Total programado</h3>
        <div className="stx-cob-rolagem">
          <table className="stx-cob-tabela">
            <thead>
              <tr><th>Produto</th><th>Previsto</th><th>Adicional</th><th>Total programado</th>{analise && <th>Absorvido</th>}{sugestao && <th>Sugerido</th>}</tr>
            </thead>
            <tbody>
              {itens.map((i) => {
                const adic = Math.max(0, toNumber(rascunho[i.id] ?? 0) || 0);
                const linha = analise?.adicional.find((a) => a.produtoId === i.produtoId);
                const sug = sugestao?.porProduto.find((p) => p.produtoId === i.produtoId);
                return (
                  <tr key={i.id}>
                    <td>{i.produtoNome}</td>
                    <td>{formatQtd(i.quantidade)}</td>
                    <td>
                      <input
                        className="stx-input stx-cob-input"
                        type="number"
                        min={0}
                        inputMode="numeric"
                        aria-label={`Quantidade adicional de ${i.produtoNome}`}
                        value={rascunho[i.id] ?? "0"}
                        onChange={(e) => setRascunho((r) => ({ ...r, [i.id]: e.target.value }))}
                      />
                    </td>
                    <td>{formatQtd(i.quantidade + adic)}</td>
                    {analise && (
                      <td className={linha && adic > 0 && linha.adicionalAbsorvido < adic ? "stx-cob-neg" : undefined} title="O que a capacidade ociosa realmente absorve (todas as etapas do produto)">
                        {adic > 0 && linha ? formatQtd(linha.adicionalAbsorvido) : "—"}
                      </td>
                    )}
                    {sugestao && <td>{sug ? (sug.adicionalSugerido > 0 ? formatQtd(sug.adicionalSugerido) : "0") : "—"}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {analise && itens.some((i) => {
          const adic = Math.max(0, toNumber(rascunho[i.id] ?? 0) || 0);
          const l = analise.adicional.find((a) => a.produtoId === i.produtoId);
          return adic > 0 && l && l.adicionalAbsorvido < adic;
        }) && <p className="stx-cob-dica stx-cob-neg">Parte do adicional programado não cabe na capacidade ociosa (em vermelho): essa parte não ocupará ninguém.</p>}
        <p className="stx-cob-dica">
          O adicional é uma camada separada e só ocupa quem ficaria sem posto; o previsto, o atingimento e o faturamento previsto continuam exatamente como estão.
        </p>
        <div className="stx-cob-acoes" style={{ marginTop: 10 }}>
          {sugestao && sugestao.totalPecas > 0 && (
            <button className="stx-prev-pill-btn" onClick={aplicarSugestao} disabled={carregando}>Aplicar sugestão</button>
          )}
          <button className="stx-prev-pill-btn-primary" disabled={!alterado || modoSimulacao || gravando || salvando} onClick={() => void salvar()}>
            {gravando ? "Salvando…" : "Salvar carga adicional"}
          </button>
          {alterado && <button className="stx-prev-pill-btn" onClick={() => setRascunho(salvos)} disabled={gravando}>Desfazer edição</button>}
        </div>
        {modoSimulacao && <p className="stx-cob-dica">Em modo simulação a carga adicional só pode ser analisada — saia da simulação para salvar.</p>}
      </div>

      {sugestao && (
        <div className="stx-cob-bloco">
          <h3>Sugestão de carga adicional (produto acabado)</h3>
          {sugestao.totalPecas > 0 ? (
            <p className="stx-cob-sub">
              <b>+{formatQtd(sugestao.totalPecas)} peças</b> de produto acabado. Cobertura sobe de {pct(analise?.somentePrevisto.percentual ?? 0)} para <b>{pct(sugestao.coberturaApos.percentual)}</b>;
              ainda sem posto: {sugestao.coberturaApos.pessoasPeriodoSemPosto} períodos-pessoa / {horas(sugestao.coberturaApos.minutosSemPosto)}.
              {typeof sugestao.valorPotencial === "number" && <>{" "}Faturamento potencial do adicional (indicador à parte, <u>não</u> soma ao previsto): <b>{formatBRL(sugestao.valorPotencial)}</b>.</>}
            </p>
          ) : (
            <p className="stx-cob-alerta">Nenhuma carga adicional fecha produto acabado com as máquinas atualmente selecionadas — veja abaixo o que limita cada produto.</p>
          )}
          {sugestao.porProduto.map((p) => (
            <div className="stx-cob-linha" key={p.produtoId}>
              <span>
                <b>{nomeProd(p.produtoId)}</b>
                <small>
                  {p.adicionalSugerido > 0
                    ? "todas as etapas do produto absorvem o mesmo adicional (fecha produto acabado, sem estoque intermediário)"
                    : p.motivoSemSugestao === "etapa_sem_maquina"
                      ? "há etapa sem máquina selecionada: o produto não fecha"
                      : `a etapa ${nomeEtapa(p.etapaLimitanteId)} não tem capacidade ociosa para absorver adicional${p.recursosEtapaLimitante.length > 0 ? ` — para fechar produto acabado, selecione: ${p.recursosEtapaLimitante.map(nomeMaq).join(" ou ")}` : ""}`}
                </small>
                {p.adicionalSugerido === 0 && p.motivoSemSugestao !== "etapa_sem_maquina" && (
                  <small>capacidade ociosa por etapa: {p.porEtapa.map((e) => `${nomeEtapa(e.etapaId)} ${formatQtd(e.absorveria)}`).join(" · ")}</small>
                )}
              </span>
              <span>{p.adicionalSugerido > 0 ? `+${formatQtd(p.adicionalSugerido)}` : "0"}</span>
            </div>
          ))}
        </div>
      )}

        </>
      )}

      </Recolhivel>

      {confirmando && modoWip && sugestaoWip && analise && (() => {
        const resumo = resumirConfirmacaoWip(sugestaoWip, nomeProd);
        return (
          <div className="stx-modal-backdrop" onClick={() => setConfirmando(false)}>
            <div className="stx-modal-card" role="dialog" aria-label={resumo.titulo} onClick={(e) => e.stopPropagation()}>
              <p className="stx-modal-titulo">{resumo.titulo}</p>
              {resumo.linhas.map((l, k) => <p key={k} className="stx-cob-sub" style={k === 0 ? { fontWeight: 700, color: "inherit" } : undefined}>{l}</p>)}
              <p className="stx-analise-secao-titulo">Produtos afetados</p>
              {resumo.produtos.map((pp) => (
                <div className="stx-tabela-producao-linha" key={pp.produtoId} style={{ gridTemplateColumns: "2fr 1fr 1fr" }}>
                  <span>{pp.nome}</span>
                  <span>+{formatQtd(pp.acabado)} acabado</span>
                  <span>{formatQtd(pp.estoque)} estoque</span>
                </div>
              ))}
              <p className="stx-cob-dica">Confirmar apenas <b>preenche</b> a coluna Adicional de cada etapa para você revisar. Nada é salvo automaticamente e o previsto não muda.</p>
              <div className="stx-form-actions" style={{ marginTop: 16, justifyContent: "flex-end" }}>
                <button type="button" className="stx-btn-secondary" onClick={() => setConfirmando(false)}>Cancelar</button>
                <button type="button" className="stx-btn-primary" onClick={preencherSugestao}>Preencher para revisão</button>
              </div>
            </div>
          </div>
        );
      })()}

      {confirmando && !modoWip && sugestao && analise && (() => {
        const resumo = resumirConfirmacaoSugestao(sugestao, analise.atual, nomeProd);
        return (
          <div className="stx-modal-backdrop" onClick={() => setConfirmando(false)}>
            <div className="stx-modal-card" role="dialog" aria-label={resumo.titulo} onClick={(e) => e.stopPropagation()}>
              <p className="stx-modal-titulo">{resumo.titulo}</p>
              {resumo.linhas.map((l, i) => <p key={i} className="stx-cob-sub" style={i === 0 ? { fontWeight: 700, color: "inherit" } : undefined}>{l}</p>)}
              <p className="stx-analise-secao-titulo">Produtos afetados</p>
              {resumo.produtos.map((p) => (
                <div className="stx-tabela-producao-linha" key={p.produtoId} style={{ gridTemplateColumns: "2fr 1fr" }}>
                  <span>{p.nome}</span>
                  <span>+{formatQtd(p.pecas)} peças</span>
                </div>
              ))}
              <p className="stx-cob-dica">Confirmar apenas <b>preenche</b> a coluna Adicional para você revisar. Nada é salvo automaticamente e o previsto não muda.</p>
              <div className="stx-form-actions" style={{ marginTop: 16, justifyContent: "flex-end" }}>
                <button type="button" className="stx-btn-secondary" onClick={() => setConfirmando(false)}>Cancelar</button>
                <button type="button" className="stx-btn-primary" onClick={preencherSugestao}>Preencher para revisão</button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

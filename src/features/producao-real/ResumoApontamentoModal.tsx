"use client";

// Resumo completo de um apontamento realizado + edição — máquina, data e
// período NUNCA são editáveis nesta V1 (mostrados só como texto).
//
// Conversão sem_producao -> produzindo: só quando `podeConverterStatus`
// (permissão producao_real_apontamentos_realizados ou admin — a MESMA
// permissão que já gateia esta tela inteira, ver ApontamentosRealizadosPage.tsx
// e ProducaoRealPainelPage.tsx; ver migration 20260917120000 pra por quê
// não é mais producao_real_historico) e só nesse sentido (produzindo ->
// sem_producao continua impossível, não foi pedido). Ao converter, o
// formulário de "produzindo" é reaproveitado por inteiro (mesmos campos,
// mesma validação) — só troca qual RPC é chamada no salvar.
//
// "Motivo da alteração" é obrigatório em toda edição de um apontamento já
// finalizado (produzindo, sem_producao ou conversão) — auditoria
// (apontamento_producao_historico.motivo) obrigatória no backend, não só
// aqui; ver migration 20260917100000.
import { useEffect, useState } from "react";
import { supabase } from "@/services/supabase-client";
import { useProdutosElegiveisPorMaquina } from "@/hooks/useProdutosElegiveisPorMaquina";
import { useMotivosParada } from "@/hooks/useMotivosParada";
import { MOTIVOS, LABEL_MOTIVO_SEM_PRODUCAO } from "./SemProducaoModal";
import { mensagemErroRegistrarLancamento, mensagemErroExcluirApontamento, mensagemErroConverterApontamento, calcularPerformance } from "./calculations";
import ParadasManuaisEditor, { type ParadaManual, type ParadaAutomatica } from "./ParadasManuaisEditor";
import PerformanceIndicador from "./components/PerformanceIndicador";
import ReabrirPeriodo, { erroDePeriodoConfirmado } from "./fechamento/ReabrirPeriodo";
import type { ApontamentoRealizado } from "@/hooks/useApontamentosRealizados";

interface ParadaRow {
  motivo_id: string;
  minutos: number;
  descricao: string | null;
  ocorrencia_id: string | null;
  motivos_parada: { nome: string } | null;
}

interface FuncionarioSimples {
  id: string;
  nome: string;
}

export interface ResumoApontamentoModalProps {
  apontamento: ApontamentoRealizado;
  funcionariosAtivos: FuncionarioSimples[];
  podeConverterStatus: boolean;
  /** Mesmo critério da RPC excluir_apontamento_producao: admin ou producao_real_historico. */
  podeExcluir?: boolean;
  /** Mesmo critério da rota /api/escala/fechamento/reabrir: admin ou escala_fechamento. */
  podeReabrirPeriodo?: boolean;
  onFechar: () => void;
  onEditado: (id: string, patch: Partial<ApontamentoRealizado>) => void;
  onExcluido: (id: string) => void;
}

type Modo = "resumo" | "editando" | "salvo" | "confirmando_exclusao" | "excluido";

const LABEL_STATUS: Record<string, string> = { produzindo: "Apontado", sem_producao: "Sem produção" };

export default function ResumoApontamentoModal({ apontamento, funcionariosAtivos, podeConverterStatus, podeExcluir = false, podeReabrirPeriodo = false, onFechar, onEditado, onExcluido }: ResumoApontamentoModalProps) {
  const [modo, setModo] = useState<Modo>("resumo");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState(false);
  const [erroExclusao, setErroExclusao] = useState<string | null>(null);
  // "Motivo da exclusão" — obrigatório (auditoria: o banco recusa a exclusão sem motivo e o grava no histórico).
  const [motivoExclusao, setMotivoExclusao] = useState("");
  const motivoExclusaoPreenchido = motivoExclusao.trim().length > 0;
  // edição/exclusão recusada porque o período já está CONFIRMADO → oferece REABRIR PERÍODO (janela de correção auditada)
  const [periodoConfirmado, setPeriodoConfirmado] = useState(false);

  // Conversão sem_producao -> produzindo (só quando podeConverterStatus).
  // Reseta pra false sempre que o modal reabre em modo edição, pra nunca
  // "vazar" um estado de conversão de uma abertura anterior do modal.
  const [convertendo, setConvertendo] = useState(false);
  const mostrandoFormularioProducao = apontamento.status === "produzindo" || convertendo;

  // campos de edição — produzindo (e conversão, que reaproveita os mesmos)
  const [produtoId, setProdutoId] = useState(apontamento.produtoId || "");
  const [funcionarioId, setFuncionarioId] = useState(apontamento.funcionarioId || "");
  const [quantidadeProduzida, setQuantidadeProduzida] = useState(String(apontamento.quantidadeProduzida));
  const [quantidadeRefugo, setQuantidadeRefugo] = useState(String(apontamento.quantidadeRefugo));
  const [observacao, setObservacao] = useState(apontamento.observacao || "");

  // campos de edição — sem_producao
  const [motivo, setMotivo] = useState(apontamento.motivoSemProducao || "");
  const [descricao, setDescricao] = useState(apontamento.descricaoSemProducao || "");

  // "Motivo da alteração" — obrigatório em qualquer salvamento desta tela
  // (auditoria, ver comentário no topo do arquivo).
  const [motivoAlteracao, setMotivoAlteracao] = useState("");

  const { produtos, loading: produtosCarregando } = useProdutosElegiveisPorMaquina(
    modo === "editando" && mostrandoFormularioProducao ? apontamento.maquinaId : null,
    apontamento.data
  );
  const { motivos: motivosParada } = useMotivosParada(mostrandoFormularioProducao);

  // Paradas do período (manuais + automáticas de ocorrência) — só faz
  // sentido pra "produzindo"; "sem_producao" não é tocado nesta etapa (ver
  // calculations.ts / decisão pendente reportada ao final). Carregada uma
  // vez na abertura do modal, independente do modo, pra já alimentar o
  // "Tempo parado" no resumo.
  const [paradasAutomaticas, setParadasAutomaticas] = useState<ParadaAutomatica[]>([]);
  const [paradasManuais, setParadasManuais] = useState<ParadaManual[]>([]);
  useEffect(() => {
    if (apontamento.status !== "produzindo") return;
    let montado = true;
    (async () => {
      const { data } = await supabase
        .from("apontamento_paradas")
        .select("motivo_id, minutos, descricao, ocorrencia_id, motivos_parada(nome)")
        .eq("apontamento_id", apontamento.id)
        .returns<ParadaRow[]>();
      if (!montado || !data) return;
      setParadasAutomaticas(
        data.filter((p) => p.ocorrencia_id !== null).map((p) => ({ motivoNome: p.motivos_parada?.nome || "Motivo", minutos: Number(p.minutos) }))
      );
      setParadasManuais(
        data.filter((p) => p.ocorrencia_id === null).map((p) => ({ motivoId: p.motivo_id, minutos: Number(p.minutos), descricao: p.descricao }))
      );
    })();
    return () => { montado = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apontamento.id, apontamento.status]);

  const tempoParadoTotal =
    paradasAutomaticas.reduce((soma, p) => soma + p.minutos, 0) + paradasManuais.reduce((soma, p) => soma + p.minutos, 0);

  // garante que o funcionário atual do apontamento apareça na lista mesmo
  // que hoje esteja inativo — senão a edição "perderia" a seleção original
  const funcionariosParaSelecionar =
    !apontamento.funcionarioId || funcionariosAtivos.some((f) => f.id === apontamento.funcionarioId)
      ? funcionariosAtivos
      : [...funcionariosAtivos, { id: apontamento.funcionarioId, nome: apontamento.funcionarioNome || "Funcionário" }];

  const precisaDescricao = motivo === "outro";

  const motivoAlteracaoPreenchido = motivoAlteracao.trim().length > 0;

  const podeSalvarProducao =
    !salvando && !!produtoId && !!funcionarioId && quantidadeProduzida !== "" &&
    !Number.isNaN(Number(quantidadeProduzida)) && Number(quantidadeProduzida) >= 0 &&
    !Number.isNaN(Number(quantidadeRefugo || 0)) && Number(quantidadeRefugo || 0) >= 0 &&
    Number(quantidadeRefugo || 0) <= Number(quantidadeProduzida) && motivoAlteracaoPreenchido;

  const podeSalvarSemProducao = !salvando && !!motivo && (!precisaDescricao || descricao.trim().length > 0) && motivoAlteracaoPreenchido;

  async function salvarProducao() {
    if (!podeSalvarProducao) return;
    setSalvando(true);
    setErro(null);
    const paradas = paradasManuais.map((p) => ({ motivo_id: p.motivoId, minutos: p.minutos, descricao: p.descricao }));
    const { data, error } = convertendo
      ? await supabase.rpc("converter_apontamento_sem_producao_para_producao", {
          p_apontamento_id: apontamento.id,
          p_produto_id: produtoId,
          p_funcionario_id: funcionarioId,
          p_quantidade_produzida: Number(quantidadeProduzida),
          p_quantidade_refugo: Number(quantidadeRefugo || 0),
          p_motivo: motivoAlteracao.trim(),
          p_observacao: observacao.trim() || null,
          p_paradas: paradas,
        })
      : await supabase.rpc("editar_apontamento_producao", {
          p_apontamento_id: apontamento.id,
          p_produto_id: produtoId,
          p_funcionario_id: funcionarioId,
          p_quantidade_produzida: Number(quantidadeProduzida),
          p_quantidade_refugo: Number(quantidadeRefugo || 0),
          p_motivo: motivoAlteracao.trim(),
          p_observacao: observacao.trim() || null,
          p_paradas: paradas,
        });
    if (error || !data) {
      if (erroDePeriodoConfirmado(error?.message)) setPeriodoConfirmado(true);
      setErro(convertendo ? mensagemErroConverterApontamento(error?.message) : mensagemErroRegistrarLancamento(error?.message));
      setSalvando(false);
      return;
    }
    const produtoSelecionado = produtos.find((p) => p.id === produtoId);
    const funcionarioSelecionado = funcionariosParaSelecionar.find((f) => f.id === funcionarioId);
    // Meta vigente: na conversão, vem de graça (não existia antes — era
    // null em sem_producao); numa edição normal, só muda se o produto
    // mudar, então cai no mesmo lugar — usar sempre o valor DEVOLVIDO pela
    // RPC (nunca o antigo apontamento.metaPeriodoVigente) evita essa
    // distinção e cobre os dois casos com a mesma conta. Duração do
    // período é sempre a mesma (snapshot de início/fim, nunca muda).
    const metaPeriodoVigente = data.meta_periodo_vigente === null ? null : Number(data.meta_periodo_vigente);
    const performancePct =
      metaPeriodoVigente !== null && apontamento.duracaoPeriodoHorasVigente !== null
        ? calcularPerformance({
            quantidadeProduzida: Number(quantidadeProduzida),
            metaPeriodoVigente,
            duracaoPeriodoHorasVigente: apontamento.duracaoPeriodoHorasVigente,
            somaParadasMinutos: tempoParadoTotal,
          })
        : null;
    onEditado(apontamento.id, {
      status: "produzindo",
      produtoId,
      produtoNome: produtoSelecionado?.nome || apontamento.produtoNome,
      funcionarioId,
      funcionarioNome: funcionarioSelecionado?.nome || apontamento.funcionarioNome,
      quantidadeProduzida: Number(quantidadeProduzida),
      quantidadeRefugo: Number(quantidadeRefugo || 0),
      observacao: observacao.trim() || null,
      motivoSemProducao: null,
      descricaoSemProducao: null,
      metaPeriodoVigente,
      performancePct,
    });
    setSalvando(false);
    setModo("salvo");
  }

  async function salvarSemProducao() {
    if (!podeSalvarSemProducao) return;
    setSalvando(true);
    setErro(null);
    const { data, error } = await supabase.rpc("editar_apontamento_sem_producao", {
      p_apontamento_id: apontamento.id,
      p_motivo_sem_producao: motivo,
      p_motivo: motivoAlteracao.trim(),
      p_descricao_sem_producao: precisaDescricao ? descricao.trim() : null,
    });
    if (error || !data) {
      if (erroDePeriodoConfirmado(error?.message)) setPeriodoConfirmado(true);
      setErro(mensagemErroRegistrarLancamento(error?.message));
      setSalvando(false);
      return;
    }
    onEditado(apontamento.id, {
      motivoSemProducao: motivo,
      descricaoSemProducao: precisaDescricao ? descricao.trim() : null,
    });
    setSalvando(false);
    setModo("salvo");
  }

  async function excluirApontamento() {
    if (!motivoExclusaoPreenchido) return;
    setExcluindo(true);
    setErroExclusao(null);
    let { error } = await supabase.rpc("excluir_apontamento_producao", {
      p_apontamento_id: apontamento.id,
      p_motivo: motivoExclusao.trim(),
    });
    // Transição da D3: se o banco ainda não tem a versão com motivo (PGRST202 = função com esses parâmetros não existe),
    // exclui como hoje. Com o banco novo isso nunca ocorre; com o cache antigo do PostgREST, o banco novo recusa sem motivo.
    if (error?.code === "PGRST202") {
      ({ error } = await supabase.rpc("excluir_apontamento_producao", { p_apontamento_id: apontamento.id }));
    }
    if (error) {
      if (erroDePeriodoConfirmado(error.message)) setPeriodoConfirmado(true);
      setErroExclusao(mensagemErroExcluirApontamento(error.message));
      setExcluindo(false);
      return;
    }
    onExcluido(apontamento.id);
    setExcluindo(false);
    setModo("excluido");
  }

  const dataFormatada = apontamento.data.split("-").reverse().join("/");

  return (
    <div className="stx-modal-backdrop" onClick={!salvando ? onFechar : undefined}>
      <div className="stx-ap-modal-card" onClick={(e) => e.stopPropagation()}>
        {modo === "salvo" ? (
          <div className="stx-ap-confirm">
            <p className="stx-ap-confirm-check">✓ Apontamento atualizado</p>
            <div className="stx-ap-confirm-actions">
              <button type="button" className="stx-ap-btn-primary" onClick={onFechar}>Fechar</button>
            </div>
          </div>
        ) : modo === "resumo" ? (
          <>
            <div className="stx-ap-modal-head">
              <p className="stx-ap-modal-title" style={{ margin: 0 }}>{apontamento.maquinaNome}</p>
              <button type="button" className="stx-ap-modal-close" onClick={onFechar} aria-label="Fechar">✕</button>
            </div>
            <p className="stx-ap-modal-eyebrow" style={{ marginTop: 8 }}>
              {dataFormatada} · {apontamento.periodoNome}
            </p>
            <div className="stx-ap-resumo-linhas">
              <div className="stx-ap-resumo-linha">
                <span>Status</span>
                <b>{LABEL_STATUS[apontamento.status]} <PerformanceIndicador performancePct={apontamento.performancePct} /></b>
              </div>
              {apontamento.status === "produzindo" ? (
                <>
                  <div className="stx-ap-resumo-linha"><span>Produto</span><b>{apontamento.produtoNome}</b></div>
                  <div className="stx-ap-resumo-linha"><span>Funcionário</span><b>{apontamento.funcionarioNome}</b></div>
                  <div className="stx-ap-resumo-linha"><span>Produzido</span><b>{apontamento.quantidadeProduzida} un.</b></div>
                  <div className="stx-ap-resumo-linha"><span>Refugo</span><b>{apontamento.quantidadeRefugo} un.</b></div>
                  {tempoParadoTotal > 0 && <div className="stx-ap-resumo-linha"><span>Tempo parado</span><b>{tempoParadoTotal} min</b></div>}
                  {apontamento.observacao && <div className="stx-ap-resumo-linha"><span>Observação</span><b>{apontamento.observacao}</b></div>}
                </>
              ) : (
                <>
                  <div className="stx-ap-resumo-linha">
                    <span>Motivo</span>
                    <b>{LABEL_MOTIVO_SEM_PRODUCAO[apontamento.motivoSemProducao || ""] || apontamento.motivoSemProducao}</b>
                  </div>
                  {apontamento.descricaoSemProducao && (
                    <div className="stx-ap-resumo-linha"><span>Descrição</span><b>{apontamento.descricaoSemProducao}</b></div>
                  )}
                </>
              )}
            </div>
            <div className="stx-ap-actions">
              <button type="button" className="stx-ap-btn-primary" onClick={() => setModo("editando")}>Editar apontamento</button>
              {apontamento.status === "sem_producao" && podeConverterStatus && (
                <button type="button" className="stx-ap-btn-primary" onClick={() => { setConvertendo(true); setModo("editando"); }}>
                  Transformar em produção realizada
                </button>
              )}
              {podeExcluir && <button type="button" className="stx-ap-btn-danger" onClick={() => setModo("confirmando_exclusao")}>Excluir apontamento</button>}
              <button type="button" className="stx-ap-btn-secondary" onClick={onFechar}>Fechar</button>
            </div>
          </>
        ) : modo === "confirmando_exclusao" ? (
          <>
            <p className="stx-ap-modal-title" style={{ margin: 0 }}>{apontamento.maquinaNome}</p>
            <p className="stx-ap-modal-eyebrow" style={{ marginTop: 8, marginBottom: 16 }}>
              {dataFormatada} · {apontamento.periodoNome}
            </p>
            <p className="stx-ap-error" style={{ margin: 0 }}>
              Tem certeza que deseja excluir este apontamento? Esta ação removerá os dados de produção e paradas vinculados a ele.
            </p>
            <p className="stx-ap-modal-eyebrow" style={{ marginTop: 8 }}>Essa ação não pode ser desfeita.</p>
            <div className="stx-ap-field">
              <label className="stx-ap-field-label">Motivo da exclusão (obrigatório)</label>
              <input
                type="text"
                className="stx-ap-input"
                value={motivoExclusao}
                onChange={(e) => setMotivoExclusao(e.target.value)}
                placeholder="Ex: apontamento lançado em duplicidade"
              />
            </div>
            {!motivoExclusaoPreenchido && !excluindo && (
              <p className="stx-ap-modal-eyebrow">Preencha &quot;Motivo da exclusão&quot; para poder excluir.</p>
            )}
            {erroExclusao && <p className="stx-ap-error">{erroExclusao}</p>}
            {periodoConfirmado && (podeReabrirPeriodo ? <ReabrirPeriodo data={apontamento.data} periodoId={apontamento.periodoId} rotuloPeriodo={apontamento.periodoNome} onReaberto={() => { setPeriodoConfirmado(false); setErro(null); setErroExclusao(null); }} /> : <p className="stx-ap-error">Este período já está confirmado. Para corrigir, peça a quem faz o fechamento do período (ou a um administrador) para reabri-lo.</p>)}
            <div className="stx-ap-actions">
              <button type="button" className="stx-ap-btn-danger solido" disabled={excluindo || !motivoExclusaoPreenchido} onClick={excluirApontamento}>
                {excluindo ? "Excluindo…" : "Sim, excluir apontamento"}
              </button>
              <button type="button" className="stx-ap-btn-secondary" disabled={excluindo} onClick={() => { setErroExclusao(null); setModo("resumo"); }}>Cancelar</button>
            </div>
          </>
        ) : modo === "excluido" ? (
          <div className="stx-ap-confirm">
            <p className="stx-ap-confirm-check">✓ Apontamento excluído</p>
            <div className="stx-ap-confirm-actions">
              <button type="button" className="stx-ap-btn-primary" onClick={onFechar}>Fechar</button>
            </div>
          </div>
        ) : mostrandoFormularioProducao ? (
          <>
            <div className="stx-ap-modal-head">
              <p className="stx-ap-modal-title" style={{ margin: 0 }}>{apontamento.maquinaNome}</p>
              <button type="button" className="stx-ap-modal-close" onClick={() => { setConvertendo(false); setModo("resumo"); }} aria-label="Cancelar edição">✕</button>
            </div>
            <p className="stx-ap-modal-eyebrow" style={{ marginTop: 8, marginBottom: 16 }}>
              {dataFormatada} · {apontamento.periodoNome} — máquina/data/período não são editáveis
            </p>
            {convertendo && (
              <p className="stx-ap-modal-eyebrow" style={{ marginBottom: 16 }}>
                Convertendo de &quot;Sem produção&quot; para produção realizada.{" "}
                <button type="button" className="stx-ap-link" onClick={() => setConvertendo(false)}>Cancelar conversão</button>
              </p>
            )}

            <div className="stx-ap-field">
              <label className="stx-ap-field-label">Produto</label>
              <select className="stx-ap-select" value={produtoId} onChange={(e) => setProdutoId(e.target.value)} disabled={produtosCarregando}>
                <option value="">{produtosCarregando ? "Carregando…" : "Selecione…"}</option>
                {produtos.map((p) => (
                  <option key={p.id} value={p.id}>{p.nome}</option>
                ))}
              </select>
            </div>

            <div className="stx-ap-field">
              <label className="stx-ap-field-label">Funcionário</label>
              <select className="stx-ap-select" value={funcionarioId} onChange={(e) => setFuncionarioId(e.target.value)}>
                <option value="">Selecione…</option>
                {funcionariosParaSelecionar.map((f) => (
                  <option key={f.id} value={f.id}>{f.nome}</option>
                ))}
              </select>
            </div>

            <div className="stx-ap-grid-2">
              <div className="stx-ap-field">
                <label className="stx-ap-field-label">Quantidade produzida</label>
                <input type="number" inputMode="numeric" min={0} className="stx-ap-input" value={quantidadeProduzida} onChange={(e) => setQuantidadeProduzida(e.target.value)} />
              </div>
              <div className="stx-ap-field">
                <label className="stx-ap-field-label">Refugo</label>
                <input type="number" inputMode="numeric" min={0} className="stx-ap-input" value={quantidadeRefugo} onChange={(e) => setQuantidadeRefugo(e.target.value)} />
              </div>
            </div>

            <ParadasManuaisEditor
              paradasManuais={paradasManuais}
              onChange={setParadasManuais}
              motivosParada={motivosParada}
              paradasAutomaticas={paradasAutomaticas}
            />

            <div className="stx-ap-field">
              <label className="stx-ap-field-label">Observação (opcional)</label>
              <input type="text" className="stx-ap-input" value={observacao} onChange={(e) => setObservacao(e.target.value)} />
            </div>

            <div className="stx-ap-field">
              <label className="stx-ap-field-label">Motivo da alteração (obrigatório)</label>
              <input
                type="text"
                className="stx-ap-input"
                value={motivoAlteracao}
                onChange={(e) => setMotivoAlteracao(e.target.value)}
                placeholder="Ex: balança estava com defeito, quantidade conferida posteriormente"
              />
            </div>

            {erro && <p className="stx-ap-error">{erro}</p>}
            {periodoConfirmado && (podeReabrirPeriodo ? <ReabrirPeriodo data={apontamento.data} periodoId={apontamento.periodoId} rotuloPeriodo={apontamento.periodoNome} onReaberto={() => { setPeriodoConfirmado(false); setErro(null); setErroExclusao(null); }} /> : <p className="stx-ap-error">Este período já está confirmado. Para corrigir, peça a quem faz o fechamento do período (ou a um administrador) para reabri-lo.</p>)}
            {!podeSalvarProducao && !salvando && !motivoAlteracaoPreenchido && (
              <p className="stx-ap-modal-eyebrow">Preencha &quot;Motivo da alteração&quot; para poder salvar.</p>
            )}

            <div className="stx-ap-actions">
              <button type="button" className="stx-ap-btn-primary" disabled={!podeSalvarProducao} onClick={salvarProducao}>
                {salvando ? "Salvando…" : "Salvar alterações"}
              </button>
              <button type="button" className="stx-ap-btn-secondary" onClick={() => { setConvertendo(false); setModo("resumo"); }} disabled={salvando}>Cancelar</button>
            </div>
          </>
        ) : (
          <>
            <div className="stx-ap-modal-head">
              <p className="stx-ap-modal-title" style={{ margin: 0 }}>{apontamento.maquinaNome}</p>
              <button type="button" className="stx-ap-modal-close" onClick={() => setModo("resumo")} aria-label="Cancelar edição">✕</button>
            </div>
            <p className="stx-ap-modal-eyebrow" style={{ marginTop: 8, marginBottom: 16 }}>
              {dataFormatada} · {apontamento.periodoNome} — máquina/data/período não são editáveis
            </p>

            {podeConverterStatus && (
              <p className="stx-ap-modal-eyebrow" style={{ marginBottom: 16 }}>
                <button type="button" className="stx-ap-link" onClick={() => setConvertendo(true)}>Na verdade houve produção neste período →</button>
              </p>
            )}

            <label className="stx-ap-field-label">Motivo</label>
            <div className="stx-ap-motivo-grid" style={{ marginTop: 8 }}>
              {MOTIVOS.map((m) => (
                <button
                  key={m.valor}
                  type="button"
                  className={`stx-ap-motivo-btn ${motivo === m.valor ? "selecionado" : ""}`}
                  onClick={() => setMotivo(m.valor)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {precisaDescricao && (
              <div className="stx-ap-field" style={{ marginTop: 14 }}>
                <label className="stx-ap-field-label">Descrição</label>
                <input type="text" className="stx-ap-input" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Descreva o motivo" />
              </div>
            )}

            <div className="stx-ap-field" style={{ marginTop: 14 }}>
              <label className="stx-ap-field-label">Motivo da alteração (obrigatório)</label>
              <input
                type="text"
                className="stx-ap-input"
                value={motivoAlteracao}
                onChange={(e) => setMotivoAlteracao(e.target.value)}
                placeholder="Ex: motivo lançado errado na hora, corrigido após verificação"
              />
            </div>

            {erro && <p className="stx-ap-error">{erro}</p>}
            {periodoConfirmado && (podeReabrirPeriodo ? <ReabrirPeriodo data={apontamento.data} periodoId={apontamento.periodoId} rotuloPeriodo={apontamento.periodoNome} onReaberto={() => { setPeriodoConfirmado(false); setErro(null); setErroExclusao(null); }} /> : <p className="stx-ap-error">Este período já está confirmado. Para corrigir, peça a quem faz o fechamento do período (ou a um administrador) para reabri-lo.</p>)}
            {!podeSalvarSemProducao && !salvando && !motivoAlteracaoPreenchido && (
              <p className="stx-ap-modal-eyebrow">Preencha &quot;Motivo da alteração&quot; para poder salvar.</p>
            )}

            <div className="stx-ap-actions">
              <button type="button" className="stx-ap-btn-primary" disabled={!podeSalvarSemProducao} onClick={salvarSemProducao}>
                {salvando ? "Salvando…" : "Salvar alterações"}
              </button>
              <button type="button" className="stx-ap-btn-secondary" onClick={() => setModo("resumo")} disabled={salvando}>Cancelar</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

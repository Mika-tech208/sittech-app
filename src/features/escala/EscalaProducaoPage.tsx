"use client";

// Escala de Produção — tela da supervisão. Mostra a escala gerada no
// servidor (funcionário × período), alertas gerenciais, troca manual de
// funcionários em períodos futuros e indisponibilidade de recursos. A tela
// NÃO calcula escala: gerar/recalcular acontece em /api/escala/*.

import SeloFechamento from "@/features/escala/fechamento/SeloFechamento";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useSidebarState } from "@/hooks/useSidebarState";
import { useMetaSemanalShell } from "@/hooks/useMetaSemanalShell";
import { useEscalaProducao } from "@/hooks/useEscalaProducao";
import { usePreChecagemEscala } from "@/hooks/usePreChecagemEscala";
import { useModoProdutoUnico } from "@/hooks/useModoProdutoUnico";
import { useModelosCanonicos } from "@/hooks/useModelosCanonicos";
import PlanoFuturoSelo from "@/features/produto-canonico/components/PlanoFuturoSelo";
import DivisaoEntreRotas from "@/features/produto-canonico/components/DivisaoEntreRotas";
import LoginScreen from "@/components/shell/LoginScreen";
import RecoveryPasswordScreen from "@/components/shell/RecoveryPasswordScreen";
import Sidebar from "@/components/shell/Sidebar";
import TopBarActions from "@/components/shell/TopBarActions";
import AccountModal from "@/components/shell/AccountModal";
import AcessoNegado from "@/components/shell/AcessoNegado";
import GlobalStyles from "@/components/shell/GlobalStyles";
import { THEMES } from "@/lib/constants";
import { useTema } from "@/hooks/useTema";
import { temPermissao } from "@/lib/permissoes";
import { formatBRL, setModoPrivadoAtivo } from "@/lib/format";
import { mondayOf, shiftWeek, toISODate, weekLabel, formatarDataHoraBR } from "@/lib/date";
import { AVISO_PRIMEIRA_GERACAO } from "@/features/escala/types";
import GradeEscala from "./components/GradeEscala";
import AlertasEscala from "./components/AlertasEscala";
import { BloquearModal, TrocaModal, MOTIVOS_INDISPONIBILIDADE } from "./components/ModaisEscala";
import { validarTroca } from "./rotacao";
import { primeiroPeriodoAfetado } from "./disponibilidade";
import { epochMsNoFuso } from "./tempo";
import { useLiberacaoDia } from "./fechamento/useLiberacaoDia";
import RelatoriosEscalaModal from "./components/RelatoriosEscalaModal";
import { buscarLista, finalAutomaticoDisponivel } from "./relatoriosApi";
import { FileText, RefreshCw } from "lucide-react";
import { Alert, Button, PageHeader, PrecisionRoot, Spinner, WeekSelector } from "@/components/precision";
import { archivo } from "@/components/precision/fonts";
import "./escala.css";

function rotuloDia(data: string): string {
  return new Date(data + "T00:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
}

export default function EscalaProducaoPage() {
  const router = useRouter();
  const [tema, setTema] = useTema();
  const cores = THEMES[tema];
  const [modoPrivado, setModoPrivado] = useState(false);
  function toggleModoPrivado() {
    const next = !modoPrivado;
    setModoPrivadoAtivo(next);
    setModoPrivado(next);
  }
  const shell = useSidebarState("escalaProducao");
  const auth = useAuthSession();
  const meta = useMetaSemanalShell(auth.autenticado);

  const [semana, setSemana] = useState(() => toISODate(mondayOf(new Date())));
  const podeOperar = temPermissao(auth.usuarioLogado, "escala_producao");
  const podeRelatorios = temPermissao(auth.usuarioLogado, "escala_relatorios");
  const [relatoriosAberto, setRelatoriosAberto] = useState(false);
  const [relatoriosVersao, setRelatoriosVersao] = useState(0);
  const [finalDisponivel, setFinalDisponivel] = useState<{ versao: number } | null>(null);
  const escala = useEscalaProducao(auth.autenticado && podeOperar, semana);
  const { estado } = escala;
  const modoUnico = useModoProdutoUnico(auth.autenticado && podeOperar);
  const planoFuturo = modoUnico.modoDe(semana) === "PLANEJAMENTO"; // semana em PLANEJAMENTO do produto único: a Escala interna só VISUALIZA o plano futuro (também no modo manual: é planejamento, não chão)
  const modelosCanonicos = useModelosCanonicos(auth.autenticado && podeOperar);
  const modeloUnico = modelosCanonicos.find((m) => m.rotas.length >= 2) ?? null;
  usePreChecagemEscala(auth.autenticado && podeOperar ? estado.dias[0]?.periodos : undefined); // revalida a disponibilidade das máquinas 5 min antes de cada período

  // Aviso "FINAL DISPONÍVEL": só consulta a lista (somente leitura) da semana exibida; atualiza ao fechar o modal de relatórios
  const consultarFinal = podeRelatorios && !!estado.previsaoId;
  useEffect(() => {
    if (!consultarFinal) return;
    let vivo = true;
    void (async () => {
      const r = await buscarLista(semana);
      if (!vivo) return;
      const f = r.ok ? finalAutomaticoDisponivel(r.dados) : null;
      setFinalDisponivel(f ? { versao: f.versao } : null);
    })();
    return () => { vivo = false; };
  }, [consultarFinal, semana, relatoriosVersao]);

  // Ao abrir a tela, retoma eventos pendentes/falhados (retry simples). O
  // recálculo NÃO depende desta tela: ela só ajuda a drenar a fila.
  const pendentes = estado.eventosPendentes + estado.eventosComErro;
  const [drenou, setDrenou] = useState(false);
  useEffect(() => {
    if (!drenou && !escala.loading && pendentes > 0) {
      setDrenou(true);
      escala.processarPendentes();
    }
  }, [drenou, escala, pendentes]);

  const [diaSel, setDiaSel] = useState<string | null>(null);
  const [agoraMs, setAgoraMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgoraMs(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const [mensagem, setMensagem] = useState<{ tipo: "ok" | "erro" | "info"; texto: string } | null>(null);
  const [edicao, setEdicao] = useState<{ data: string; periodoId: string; funcionarioId: string } | null>(null);
  const [erroModal, setErroModal] = useState<string | null>(null);
  const [bloqueando, setBloqueando] = useState<string | null>(null);

  const diaAtual = useMemo(() => estado.dias.find((d) => d.data === diaSel) ?? estado.dias.find((d) => d.data >= toISODate(new Date())) ?? estado.dias[0] ?? null, [estado.dias, diaSel]);
  const liberacaoDia = useLiberacaoDia(diaAtual?.data);   // períodos não liberados = PLANO INTERNO/ESTIMADO (marcado na grade)
  const funcionariosOrdenados = useMemo(() => {
    const ids = [...new Set(estado.alocacoes.map((a) => a.funcionarioId))];
    return ids.sort((a, b) => (estado.nomes.funcionarios.get(a) || "").localeCompare(estado.nomes.funcionarios.get(b) || "", "pt-BR"));
  }, [estado.alocacoes, estado.nomes.funcionarios]);
  const alocacoesDoDia = useMemo(() => estado.alocacoes.filter((a) => a.data === diaAtual?.data), [estado.alocacoes, diaAtual]);

  const periodosCronologicos = useMemo(
    () => estado.dias.flatMap((d) => d.periodos.map((p) => ({ data: d.data, periodoId: p.id, nome: p.nome, inicioMs: epochMsNoFuso(d.data, p.inicio), fimMs: epochMsNoFuso(d.data, p.fim) }))).sort((a, b) => a.inicioMs - b.inicioMs),
    [estado.dias]
  );
  const maquinasPainel = useMemo(() => {
    const ids = new Set([...estado.postosDaPrevisao, ...estado.indisponibilidades.map((i) => i.maquinaId)]);
    return [...ids].sort((a, b) => (estado.nomes.maquinas.get(a) || "").localeCompare(estado.nomes.maquinas.get(b) || "", "pt-BR", { numeric: true }));
  }, [estado.postosDaPrevisao, estado.indisponibilidades, estado.nomes.maquinas]);

  async function onGerar() {
    setMensagem(null);
    const msg = await escala.gerar();
    if (msg) setMensagem({ tipo: "erro", texto: msg });
    else setMensagem({ tipo: "ok", texto: "Escala calculada no servidor." });
  }

  async function onTrocar(outroId: string, motivo: string) {
    if (!edicao) return;
    setErroModal(null);
    const msg = await escala.trocar(edicao.data, edicao.periodoId, edicao.funcionarioId, outroId, motivo);
    if (msg) setErroModal(msg);
    else { setEdicao(null); setMensagem({ tipo: "ok", texto: "Troca salva." }); }
  }

  async function onBloquear(motivo: string, obs: string) {
    if (!bloqueando) return;
    setErroModal(null);
    const msg = await escala.bloquear(bloqueando, motivo, obs);
    if (msg) setErroModal(msg);
    else { setBloqueando(null); setMensagem({ tipo: "ok", texto: "Recurso indisponível — períodos futuros recalculados." }); }
  }

  async function onLiberar(id: string) {
    const msg = await escala.liberar(id);
    setMensagem(msg ? { tipo: "erro", texto: msg } : { tipo: "ok", texto: "Recurso liberado — volta a participar do próximo período não iniciado." });
  }

  if (auth.emModoRecovery) {
    return (
      <div className="stx-root">
        <GlobalStyles cores={cores} />
        <RecoveryPasswordScreen
          tema={tema}
          novaSenha={auth.novaSenhaRecovery} setNovaSenha={auth.setNovaSenhaRecovery}
          confirmarSenha={auth.confirmarSenhaRecovery} setConfirmarSenha={auth.setConfirmarSenhaRecovery}
          mensagem={auth.recoveryMsg} salvando={auth.recoverySalvando} sucesso={auth.recoverySucesso}
          onSubmit={auth.definirNovaSenhaRecovery} onContinuar={auth.concluirRecovery}
        />
      </div>
    );
  }

  if (meta.loading || auth.restaurandoSessao || !auth.autenticado) {
    return (
      <div className="stx-root">
        <GlobalStyles cores={cores} />
        <LoginScreen
          loading={auth.restaurandoSessao || (auth.autenticado && meta.loading)}
          tema={tema}
          loginUsuario={auth.loginUsuario} setLoginUsuario={auth.setLoginUsuario}
          loginSenha={auth.loginSenha} setLoginSenha={auth.setLoginSenha}
          loginErro={auth.loginErro} loginCarregando={auth.loginCarregando}
          onSubmit={auth.handleLogin} campoLogin="email"
        />
      </div>
    );
  }

  const sidebar = (
    <Sidebar
      tema={tema}
      abaAtiva="escalaProducao"
      onNavigateTab={(key) => { router.push(`/?aba=${key}`); }}
      gruposAbertos={shell.gruposAbertos}
      toggleGrupo={shell.toggleGrupo}
      usuarioLogado={auth.usuarioLogado}
      metaSemanalUsaPrevisto={meta.metaSemanalUsaPrevisto}
      metaInvalida={meta.metaInvalida}
      metaSemanalFinal={meta.metaSemanalFinal}
      formatBRL={formatBRL}
      onMetaClick={() => { router.push("/"); }}
      onAbrirMinhaConta={auth.abrirMinhaConta}
      onSair={() => auth.handleLogout()}
      recolhida={shell.recolhida}
      onToggleRecolhida={shell.toggleRecolhida}
      gavetaAberta={shell.gavetaAberta}
      onFecharGaveta={shell.fecharGaveta}
    />
  );

  if (!podeOperar) {
    return (
      <div className="stx-root">
        <GlobalStyles cores={cores} />
        <div className="stx-layout">{sidebar}<AcessoNegado /></div>
      </div>
    );
  }

  const ordemPeriodosDoDia = (diaAtual?.periodos ?? []).map((p) => p.id);
  const opcoesTroca = edicao
    ? alocacoesDoDia.filter((a) => a.periodoId === edicao.periodoId && a.funcionarioId !== edicao.funcionarioId).map((a) => ({
        id: a.funcionarioId,
        rotulo: `${estado.nomes.funcionarios.get(a.funcionarioId) || "Funcionário"} — ${a.maquinaId ? estado.nomes.maquinas.get(a.maquinaId) || "posto" : "sem posto"}`,
        // revezamento duro: a troca que repetiria a operação (em períodos consecutivos, ou na mesma manhã/tarde no escopo bloco) é bloqueada já aqui (o servidor aplica a mesma regra)
        bloqueio: (() => {
          const r = validarTroca(alocacoesDoDia, ordemPeriodosDoDia, edicao.periodoId, edicao.funcionarioId, a.funcionarioId, estado.regrasRevezamento);
          return r.ok ? undefined : r.mensagem;
        })(),
      }))
    : [];
  const aEditar = edicao ? alocacoesDoDia.find((a) => a.periodoId === edicao.periodoId && a.funcionarioId === edicao.funcionarioId) : null;
  const ultimaAtualizacao = estado.dias.reduce((m, d) => (d.atualizadoEm > m ? d.atualizadoEm : m), "");

  const hojeIso = toISODate(new Date(agoraMs));
  const indisponiveisNoPainel = maquinasPainel.filter((mid) => estado.indisponibilidades.some((i) => i.maquinaId === mid)).length;

  return (
    <div className="stx-root">
      <GlobalStyles cores={cores} />
      <div className="stx-layout">
        {sidebar}
        <div className="stx-content-wrapper">
          <TopBarActions
            modoPrivado={modoPrivado} onToggleModoPrivado={toggleModoPrivado}
            tema={tema} onToggleTema={() => setTema((t) => (t === "dark" ? "light" : "dark"))}
            usuarioLogado={auth.usuarioLogado} abaAtiva="escalaProducao" onAbrirMenu={shell.abrirGaveta}
          />
          {/* Precision UI (Fase 6): só o conteúdo da Escala fica no escopo do design system; dados, ações e textos são os mesmos. */}
          <PrecisionRoot theme={tema} fontClassName={archivo.variable} className="pxesc-root">
          <div className="pxesc-page" data-testid="escala-pagina">
          <PageHeader
            title="Escala de Produção"
            extra={<WeekSelector label={<span data-testid="esc-semana">{weekLabel(semana)}</span>} onPrevious={() => setSemana(shiftWeek(semana, -1))} onNext={() => setSemana(shiftWeek(semana, 1))} />}
            actions={
              <>
                <span className="pxesc-selo" data-testid="esc-selo"><SeloFechamento /></span>
                {podeRelatorios && (
                  <Button data-testid="esc-acao" icon={<FileText size={17} />} onClick={() => setRelatoriosAberto(true)} disabled={!estado.previsaoId}>GERAR PDF{finalDisponivel ? ` · FINAL DISPONÍVEL (v${finalDisponivel.versao})` : ""}</Button>
                )}
                <Button data-testid="esc-acao" variant="primary" icon={<RefreshCw size={17} />} onClick={onGerar} disabled={escala.acaoEmAndamento || !estado.previsaoId}>
                  {escala.acaoEmAndamento ? "Processando…" : estado.dias.length === 0 ? "Gerar escala" : "Regerar a partir do próximo período"}
                </Button>
              </>
            }
          />

          <div className="pxesc-avisos">
            {planoFuturo && <div className="pxesc-aviso-plano" data-testid="esc-aviso"><PlanoFuturoSelo /></div>}
            {mensagem && <div data-testid="esc-aviso"><Alert tone={mensagem.tipo === "erro" ? "critical" : mensagem.tipo === "ok" ? "success" : "info"} live={mensagem.tipo === "erro" ? "assertive" : "polite"}>{mensagem.texto}</Alert></div>}
            {escala.erro && <div data-testid="esc-aviso"><Alert tone="critical">{escala.erro}</Alert></div>}
            {estado.primeiraGeracaoEmAndamento && <div data-testid="esc-aviso"><Alert tone="warning">{AVISO_PRIMEIRA_GERACAO}</Alert></div>}
            {estado.eventosEsgotados > 0 && (
              <div data-testid="esc-aviso">
                <Alert tone="critical" action={
                  <Button size="sm" onClick={async () => {
                    const msg = await escala.tentarNovamente();
                    setMensagem(msg ? { tipo: "erro", texto: msg } : { tipo: "ok", texto: "Atualização reenviada para processamento." });
                  }} disabled={escala.acaoEmAndamento}>Tentar novamente</Button>
                }>
                  Uma atualização automática da escala não pôde ser processada.{" "}
                </Alert>
              </div>
            )}
            {(estado.eventosPendentes > 0 || estado.eventosComErro > 0) && (
              <div data-testid="esc-aviso">
                <Alert tone="warning" action={<Button size="sm" onClick={() => escala.processarPendentes()} disabled={escala.acaoEmAndamento}>Processar agora</Button>}>
                  {estado.eventosPendentes > 0 && `${estado.eventosPendentes} alteração(ões) aguardando recálculo. `}
                  {estado.eventosComErro > 0 && `${estado.eventosComErro} com erro (nova tentativa automática). `}
                </Alert>
              </div>
            )}
          </div>

          <div className={`pxesc-corpo${estado.previsaoId ? " pxesc-corpo--com-recursos" : ""}`}>
          <div className="pxesc-principal">
          {escala.loading ? (
            <div className="px-plate pxesc-estado" data-testid="esc-vazio" role="status"><Spinner />Carregando…</div>
          ) : !estado.previsaoId ? (
            <div className="px-plate pxesc-estado" data-testid="esc-vazio">Não existe Previsão Semanal para esta semana. Crie a Previsão (itens, máquinas, dias e equipe produtiva) para poder gerar a escala.</div>
          ) : estado.dias.length === 0 ? (
            <div className="px-plate pxesc-estado" data-testid="esc-vazio">Nenhuma escala gerada para esta semana. Use “Gerar escala” — ela distribui a equipe produtiva entre os postos selecionados na Previsão.</div>
          ) : (
            <>
              <div className="pxesc-barra">
                <div className="pxesc-dias" role="group" aria-label="Dia da semana">
                  {estado.dias.map((d) => (
                    <button key={d.data} type="button" data-testid="esc-dia" aria-pressed={d.data === diaAtual?.data} className={`pxesc-dia${d.data === diaAtual?.data ? " pxesc-dia--ativo" : ""}`} onClick={() => setDiaSel(d.data)}>
                      {rotuloDia(d.data)}
                      {d.data === hojeIso && <span className="pxesc-dia__hoje" data-decorativo> · hoje</span>}
                    </button>
                  ))}
                </div>
                <ul className="pxesc-legenda" data-decorativo aria-label="Legenda da grade">
                  <li><i className="pxesc-legenda__m pxesc-legenda__m--passado" aria-hidden="true" />Concluído</li>
                  <li><i className="pxesc-legenda__m pxesc-legenda__m--atual" aria-hidden="true" />Em andamento (congelado)</li>
                  <li><i className="pxesc-legenda__m pxesc-legenda__m--futuro" aria-hidden="true" />{planoFuturo ? "Futuro" : "Futuro — clique para trocar"}</li>
                  <li><i className="pxesc-legenda__m pxesc-legenda__m--nl" aria-hidden="true" />{planoFuturo ? "Plano futuro — não liberado" : "Estimado — não liberado"}</li>
                </ul>
              </div>
              <p className="pxesc-status" data-testid="esc-status">
                Atualizada em {ultimaAtualizacao ? formatarDataHoraBR(ultimaAtualizacao) : "—"} · períodos em andamento e concluídos ficam congelados; só os futuros são recalculados.
              </p>
              {diaAtual && (
                <GradeEscala
                  dia={diaAtual}
                  alocacoes={alocacoesDoDia}
                  funcionarios={funcionariosOrdenados}
                  nomes={estado.nomes}
                  agoraMs={agoraMs}
                  liberacao={liberacaoDia}
                  planoFuturo={planoFuturo}
                  onEditar={(periodoId, funcionarioId) => { setErroModal(null); setEdicao({ data: diaAtual.data, periodoId, funcionarioId }); }}
                />
              )}
              <AlertasEscala alocacoes={estado.alocacoes} alertas={estado.alertas} nomes={estado.nomes} />
              <div className="pxesc-divisao">
                <DivisaoEntreRotas linhas={estado.alocacoes} modelo={modeloUnico} nomeEtapa={(etapaId) => { const op = estado.alocacoes.find((a) => a.etapaId === etapaId)?.operacaoId; return op ? estado.nomes.operacoes.get(op) ?? null : null; }} />
              </div>
            </>
          )}
          </div>

          {estado.previsaoId && (
            <section className="px-plate pxesc-painel pxesc-recursos" data-testid="esc-recursos" aria-labelledby="esc-recursos-titulo">
              <div className="pxesc-painel__cab">
                <h2 id="esc-recursos-titulo" className="pxesc-painel__titulo">Recursos (postos da Previsão)</h2>
                {indisponiveisNoPainel > 0 && <span className="pxesc-contador pxesc-contador--critico" data-decorativo aria-hidden="true">{indisponiveisNoPainel} {indisponiveisNoPainel === 1 ? "indisponível" : "indisponíveis"}</span>}
              </div>
              <p className="pxesc-muted" data-testid="esc-recursos-nota">Indisponível = não recebe funcionário nos períodos futuros. Parada de máquina (Produção Real) bloqueia sozinha e libera ao ser encerrada; o bloqueio manual só sai com «Liberar».</p>
              <ul className="pxesc-recursos__lista">
                {maquinasPainel.length === 0 && <li className="pxesc-muted">Nenhuma máquina selecionada na Previsão desta semana.</li>}
                {maquinasPainel.map((mid) => {
                  // várias causas simultâneas: a máquina só fica disponível quando NENHUMA estiver ativa
                  const causas = estado.indisponibilidades.filter((i) => i.maquinaId === mid);
                  const manual = causas.find((i) => i.origemTipo === "manual");
                  const parada = causas.some((c) => c.origemTipo === "ocorrencia_maquina");
                  return (
                    <li className={`pxesc-recurso${causas.length > 0 ? (parada ? " pxesc-recurso--parada" : " pxesc-recurso--bloqueio") : ""}`} key={mid} data-testid="esc-recurso">
                      <div className="pxesc-recurso__info">
                        <span className="pxesc-recurso__nome" data-testid="esc-recurso-nome">{estado.nomes.maquinas.get(mid) || "Máquina"}</span>
                        {causas.length > 0 ? (
                          <span className="pxesc-recurso__sit pxesc-recurso__sit--indisp" data-testid="esc-recurso-situacao">
                            <span className="pxesc-recurso__rotulo">INDISPONÍVEL —</span>{" "}
                            {causas.map((c, k) => (
                              <span className="pxesc-recurso__causa" key={c.id}>
                                {k > 0 ? <span className="pxesc-recurso__sep"> · </span> : ""}
                                <b className={c.origemTipo === "ocorrencia_maquina" ? "pxesc-recurso__tipo--parada" : "pxesc-recurso__tipo--manual"}>{c.origemTipo === "ocorrencia_maquina" ? "Parada" : "Bloqueio manual"}</b>: {MOTIVOS_INDISPONIBILIDADE.find((m) => m.valor === c.motivo)?.rotulo || c.motivo} desde {formatarDataHoraBR(c.desde)}
                                {c.origemTipo === "manual" && c.observacao ? ` (${c.observacao})` : ""}
                                {(() => { const a = primeiroPeriodoAfetado(Date.parse(c.desde), periodosCronologicos); return a ? ` — afeta a partir de ${a.nome} ${a.data.slice(8)}/${a.data.slice(5, 7)}${a.emAndamentoNoInicio ? " (já em andamento: não é reescrito)" : ""}` : ""; })()}
                              </span>
                            ))}
                            {parada ? <span className="pxesc-recurso__nota"> — a Parada é encerrada em Produção Real (a máquina volta sozinha)</span> : ""}
                          </span>
                        ) : <span className="pxesc-recurso__sit pxesc-recurso__sit--ok" data-testid="esc-recurso-situacao">disponível</span>}
                      </div>
                      {manual ? (
                        <Button size="sm" disabled={escala.acaoEmAndamento} onClick={() => onLiberar(manual.id)}>Liberar bloqueio manual</Button>
                      ) : (
                        <Button size="sm" variant="ghost" disabled={escala.acaoEmAndamento} onClick={() => { setErroModal(null); setBloqueando(mid); }}>Tornar indisponível</Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          </div>
          </div>

          {relatoriosAberto && podeRelatorios && <RelatoriosEscalaModal semanaInicio={semana} onFechar={() => { setRelatoriosAberto(false); setRelatoriosVersao((v) => v + 1); }} />}
          {edicao && aEditar && (
            <TrocaModal
              titulo={`${estado.nomes.funcionarios.get(edicao.funcionarioId) || "Funcionário"} — ${aEditar.maquinaId ? estado.nomes.maquinas.get(aEditar.maquinaId) || "posto" : "sem posto"} (${edicao.periodoId.toUpperCase()} de ${rotuloDia(edicao.data)})`}
              opcoes={opcoesTroca}
              onConfirmar={onTrocar}
              onFechar={() => setEdicao(null)}
              salvando={escala.acaoEmAndamento}
              erro={erroModal}
            />
          )}
          {bloqueando && (
            <BloquearModal
              maquinaNome={estado.nomes.maquinas.get(bloqueando) || "Máquina"}
              onConfirmar={onBloquear}
              onFechar={() => setBloqueando(null)}
              salvando={escala.acaoEmAndamento}
              erro={erroModal}
            />
          )}
          </PrecisionRoot>
        </div>
      </div>

      <AccountModal
        usuarioLogado={auth.usuarioLogado}
        aberta={auth.minhaContaAberta}
        onFechar={() => auth.setMinhaContaAberta(false)}
        minhaSenhaAtual={auth.minhaSenhaAtual} setMinhaSenhaAtual={auth.setMinhaSenhaAtual}
        minhaSenhaNova={auth.minhaSenhaNova} setMinhaSenhaNova={auth.setMinhaSenhaNova}
        minhaSenhaConfirma={auth.minhaSenhaConfirma} setMinhaSenhaConfirma={auth.setMinhaSenhaConfirma}
        minhaContaMsg={auth.minhaContaMsg} onSalvar={auth.alterarMinhaSenha}
      />
    </div>
  );
}

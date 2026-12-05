"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useCadastrosBase } from "@/hooks/useCadastrosBase";
import { useFuncionarios } from "@/hooks/useFuncionarios";
import { usePrevisoes } from "@/hooks/usePrevisoes";
import { useCustos } from "@/hooks/useCustos";
import { useSidebarState } from "@/hooks/useSidebarState";
import LoginScreen from "@/components/shell/LoginScreen";
import RecoveryPasswordScreen from "@/components/shell/RecoveryPasswordScreen";
import Sidebar from "@/components/shell/Sidebar";
import TopBarActions from "@/components/shell/TopBarActions";
import AccountModal from "@/components/shell/AccountModal";
import AcessoNegado from "@/components/shell/AcessoNegado";
import GlobalStyles from "@/components/shell/GlobalStyles";
import { temPermissao } from "@/lib/permissoes";
import { THEMES } from "@/lib/constants";
import { useTema } from "@/hooks/useTema";
import { formatBRL, toNumber, setModoPrivadoAtivo } from "@/lib/format";
import { toISODate, mondayOf } from "@/lib/date";
import {
  calcularPeriodosComDuracao, filtrarPeriodosValidos, calcularHorasPorDia, calcularDuracaoMediaPeriodo, duracaoPeriodoHorasCalc,
} from "@/lib/calculations/periodos";
import {
  calcularTotalFixoAtivo, calcularCustoMensalFuncionario, calcularTotalCustoFuncionariosAtivos,
  calcularCustoHoraEOperacoes, calcularCustoHoraIndividual, calcularCustoHoraSittech, calcularMetaFaturamento,
} from "@/features/custo-hora/calculations";
import { selecionarSemana, calcularResumoSemana } from "@/features/capacidade/selectors";
import type { Funcionario } from "@/types/domain";
// Precision UI (Fase 7, Frente C): só apresentação (JSX) — mesmos hooks, cálculos e gravações; ver docs/precision-ui/fase7/frente-c-financeiro.md.
import { PageHeader, PrecisionRoot, Input } from "@/components/precision";
import { archivo } from "@/components/precision/fonts";
import { Leitura, LinhaValor, Secao } from "@/features/financeiro-ui/componentes";
import "@/features/financeiro-ui/financeiro.css";
import { fixoBR } from "@/features/capacidade/apresentacao"; // Fase 9 (G2): mesmo toFixed, vírgula pt-BR

export default function CustoHoraPage() {
  const router = useRouter();
  const [tema, setTema] = useTema();
  const cores = THEMES[tema];
  const [modoPrivado, setModoPrivado] = useState(false);
  function toggleModoPrivado() {
    const next = !modoPrivado;
    setModoPrivadoAtivo(next);
    setModoPrivado(next);
  }
  const shell = useSidebarState("horaEmpresa");

  const auth = useAuthSession();
  // periodos/diasUteis são cadastro-base — já vêm do Supabase, mesma fonte
  // usada em /produtos, /maquinas, /previsao, /capacidade e na rota "/".
  const cadastrosBase = useCadastrosBase(auth.autenticado);
  // Funcionários dependem dos cadastros-base já carregados (ordem exigida).
  const funcionariosHook = useFuncionarios(auth.autenticado && !cadastrosBase.loading);
  const { funcionarios } = funcionariosHook;
  // Esta tela não usa máquinas nem produtos — previsões/custos só dependem
  // do último hook que ela realmente tem, mantendo a ordem relativa
  // exigida sem introduzir hooks não usados aqui.
  const previsoesHook = usePrevisoes(auth.autenticado && !cadastrosBase.loading && !funcionariosHook.loading);
  const { previsoes } = previsoesHook;
  const custosHook = useCustos(auth.autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !previsoesHook.loading);
  const { fixedCosts } = custosHook;

  const periodosComDuracao = useMemo(() => calcularPeriodosComDuracao(cadastrosBase.periodos), [cadastrosBase.periodos]);
  const periodosValidos = useMemo(() => filtrarPeriodosValidos(periodosComDuracao), [periodosComDuracao]);
  const horasPorDiaCalc = useMemo(() => calcularHorasPorDia(periodosValidos), [periodosValidos]);
  const duracaoMediaPeriodo = calcularDuracaoMediaPeriodo(periodosValidos, horasPorDiaCalc);

  const funcionariosAtivos = useMemo(() => funcionarios.filter((f) => f.ativo), [funcionarios]);
  const totalFixo = useMemo(() => calcularTotalFixoAtivo(fixedCosts), [fixedCosts]);
  const totalCustoFuncionariosAtivos = useMemo(
    () => calcularTotalCustoFuncionariosAtivos(funcionariosAtivos),
    [funcionariosAtivos]
  );
  const horasProdutivasFuncionario = useMemo(() => horasPorDiaCalc * toNumber(cadastrosBase.diasUteis), [horasPorDiaCalc, cadastrosBase.diasUteis]);
  const totalHorasProdutivasEmpresa = useMemo(
    () => horasProdutivasFuncionario * funcionariosAtivos.length,
    [horasProdutivasFuncionario, funcionariosAtivos]
  );
  const custoMedioFuncionarioMensal = funcionariosAtivos.length ? totalCustoFuncionariosAtivos / funcionariosAtivos.length : 0;

  const { custoHoraEmpresa, rateioPorHora, resumoPorOperacao } = useMemo(
    () => calcularCustoHoraEOperacoes(funcionarios, fixedCosts, horasPorDiaCalc, cadastrosBase.diasUteis),
    [funcionarios, fixedCosts, horasPorDiaCalc, cadastrosBase.diasUteis]
  );
  const custoMensalFunc = calcularCustoMensalFuncionario;
  function custoHoraSittech(f: Funcionario) {
    const individual = calcularCustoHoraIndividual(custoMensalFunc(f), horasProdutivasFuncionario);
    return calcularCustoHoraSittech(individual, rateioPorHora);
  }

  // ---- card "Meta semanal" da sidebar — mesma fórmula usada em Previsão/Capacidade ----
  const [semanaAtual] = useState(() => toISODate(mondayOf(new Date())));
  const semanaAtualRec = useMemo(() => selecionarSemana(previsoes, semanaAtual), [previsoes, semanaAtual]);
  const resumoSemana = useMemo(() => calcularResumoSemana(semanaAtualRec), [semanaAtualRec]);
  const custoTotalMensalAtual = totalFixo + totalCustoFuncionariosAtivos;
  const { metaInvalida, faturamentoSemanalNecessario } = useMemo(
    () => calcularMetaFaturamento(custoTotalMensalAtual, 20),
    [custoTotalMensalAtual]
  );
  const metaSemanalUsaPrevisto = resumoSemana.valorPrevisto > 0;
  const metaSemanalFinal = metaSemanalUsaPrevisto ? resumoSemana.valorPrevisto : faturamentoSemanalNecessario;

  if (auth.emModoRecovery) {
    return (
      <div className="stx-root">
        <GlobalStyles cores={cores} />
        <RecoveryPasswordScreen
          tema={tema}
          novaSenha={auth.novaSenhaRecovery}
          setNovaSenha={auth.setNovaSenhaRecovery}
          confirmarSenha={auth.confirmarSenhaRecovery}
          setConfirmarSenha={auth.setConfirmarSenhaRecovery}
          mensagem={auth.recoveryMsg}
          salvando={auth.recoverySalvando}
          sucesso={auth.recoverySucesso}
          onSubmit={auth.definirNovaSenhaRecovery}
          onContinuar={auth.concluirRecovery}
        />
      </div>
    );
  }

  if (cadastrosBase.loading || funcionariosHook.loading || previsoesHook.loading || custosHook.loading || auth.restaurandoSessao || !auth.autenticado) {
    return (
      <div className="stx-root">
        <GlobalStyles cores={cores} />
        <LoginScreen
          loading={auth.restaurandoSessao || (auth.autenticado && (cadastrosBase.loading || funcionariosHook.loading || previsoesHook.loading || custosHook.loading))}
          tema={tema}
          loginUsuario={auth.loginUsuario}
          setLoginUsuario={auth.setLoginUsuario}
          loginSenha={auth.loginSenha}
          setLoginSenha={auth.setLoginSenha}
          loginErro={auth.loginErro}
          loginCarregando={auth.loginCarregando}
          onSubmit={auth.handleLogin}
          campoLogin="email"
        />
      </div>
    );
  }

  if (!temPermissao(auth.usuarioLogado, "custo_hora")) {
    return (
      <div className="stx-root">
        <GlobalStyles cores={cores} />
        <div className="stx-layout">
          <Sidebar
            tema={tema}
            abaAtiva="horaEmpresa"
            onNavigateTab={(key) => { router.push(`/?aba=${key}`); }}
            gruposAbertos={shell.gruposAbertos}
            toggleGrupo={shell.toggleGrupo}
            usuarioLogado={auth.usuarioLogado}
            metaSemanalUsaPrevisto={metaSemanalUsaPrevisto}
            metaInvalida={metaInvalida}
            metaSemanalFinal={metaSemanalFinal}
            formatBRL={formatBRL}
            onMetaClick={() => { router.push("/"); }}
            onAbrirMinhaConta={auth.abrirMinhaConta}
            onSair={() => auth.handleLogout()}
            recolhida={shell.recolhida}
            onToggleRecolhida={shell.toggleRecolhida}
            gavetaAberta={shell.gavetaAberta}
            onFecharGaveta={shell.fecharGaveta}
          />
          <AcessoNegado />
        </div>
      </div>
    );
  }

  return (
    <div className="stx-root">
      <GlobalStyles cores={cores} />
      <div className="stx-layout">
        <Sidebar
          tema={tema}
          abaAtiva="horaEmpresa"
          onNavigateTab={(key) => { router.push(`/?aba=${key}`); }}
          gruposAbertos={shell.gruposAbertos}
          toggleGrupo={shell.toggleGrupo}
          usuarioLogado={auth.usuarioLogado}
          metaSemanalUsaPrevisto={metaSemanalUsaPrevisto}
          metaInvalida={metaInvalida}
          metaSemanalFinal={metaSemanalFinal}
          formatBRL={formatBRL}
          onMetaClick={() => { router.push("/"); }}
          onAbrirMinhaConta={auth.abrirMinhaConta}
          onSair={() => auth.handleLogout()}
          recolhida={shell.recolhida}
          onToggleRecolhida={shell.toggleRecolhida}
          gavetaAberta={shell.gavetaAberta}
          onFecharGaveta={shell.fecharGaveta}
        />

        <div className="stx-content-wrapper">
          <TopBarActions
            modoPrivado={modoPrivado}
            onToggleModoPrivado={toggleModoPrivado}
            tema={tema}
            onToggleTema={() => setTema((t) => (t === "dark" ? "light" : "dark"))}
            usuarioLogado={auth.usuarioLogado}
            abaAtiva="horaEmpresa"
            onAbrirMenu={shell.abrirGaveta}
          />
          {/* Precision UI (Fase 7, Frente C): Custo por hora. Mesmos campos (grava a cada mudança, como antes), cálculos e textos. */}
          <PrecisionRoot theme={tema} fontClassName={archivo.variable} className="pxf-root">
            <div className="pxf-page" data-f7-tela="custo-hora">
              <PageHeader
                title={<span data-f7="titulo">Custo por hora</span>}
                subtitle={<span data-f7="subtitulo">derivado dos períodos de trabalho e do custo total do mês</span>}
              />

              <div className="pxf-colunas">
                <div className="pxf-coluna">
                  <Secao
                    titulo="Períodos de trabalho"
                    descricao="Horário real de cada período (3 no turno da manhã, 3 no da tarde). É a partir daqui que o sistema calcula as horas produtivas."
                    campo="periodos"
                    id="pxf-ch-periodos"
                  >
                    <div className="pxf-periodos">
                      {cadastrosBase.periodos.map((p) => (
                        <div className="pxf-periodo" key={p.id} data-f7-periodo="">
                          <span className="pxf-periodo__nome" data-f7-l="" id={`pxf-periodo-${p.id}`}>{p.nome}</span>
                          <input
                            type="time"
                            className="px-input pxf-periodo__hora"
                            aria-label={`${p.nome} — início`}
                            value={p.inicio}
                            onChange={(e) => cadastrosBase.atualizarPeriodo(p.id, "inicio", e.target.value)}
                          />
                          <span className="pxf-periodo__ate" data-f7-ate="">até</span>
                          <input
                            type="time"
                            className="px-input pxf-periodo__hora"
                            aria-label={`${p.nome} — fim`}
                            value={p.fim}
                            onChange={(e) => cadastrosBase.atualizarPeriodo(p.id, "fim", e.target.value)}
                          />
                          <span className="pxf-periodo__duracao" data-f7-v="">
                            {duracaoPeriodoHorasCalc(p.inicio, p.fim) > 0 ? `${fixoBR(duracaoPeriodoHorasCalc(p.inicio, p.fim), 2)}h` : "—"}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="pxf-dias" data-f7="dias-uteis">
                      <Input
                        label="Dias úteis no mês"
                        value={cadastrosBase.diasUteis}
                        onChange={(e) => cadastrosBase.atualizarConfiguracoesEmpresa({ diasUteis: e.target.value })}
                        placeholder="22"
                        inputMode="decimal"
                      />
                    </div>
                    {cadastrosBase.erro && <p className="pxf-erro">{cadastrosBase.erro}</p>}
                    {funcionariosHook.erro && <p className="pxf-erro">{funcionariosHook.erro}</p>}
                    {previsoesHook.erro && <p className="pxf-erro">{previsoesHook.erro}</p>}
                    {custosHook.erro && <p className="pxf-erro">{custosHook.erro}</p>}
                    <div className="pxf-linhas" data-f7="horas">
                      <LinhaValor label="Horas produtivas por dia (soma dos períodos)" valor={`${fixoBR(horasPorDiaCalc, 2)}h`} />
                      <LinhaValor label="Duração média de um período" valor={`${fixoBR(duracaoMediaPeriodo, 2)}h`} />
                      <LinhaValor label="Horas produtivas por funcionário/mês" valor={`${fixoBR(horasProdutivasFuncionario, 1)}h`} />
                      <LinhaValor label="Funcionários ativos" valor={funcionariosAtivos.length} />
                      <LinhaValor label="Total horas produtivas da empresa/mês" valor={`${fixoBR(totalHorasProdutivasEmpresa, 1)}h`} destaque />
                    </div>
                  </Secao>

                  <Secao titulo="Indicadores principais" campo="indicadores" id="pxf-ch-indicadores">
                    <div className="pxf-dupla">
                      {/* Fase 9 (H3): sem base = "—" com o motivo, nunca "R$ 0,00". Com base, o valor é exatamente o de antes. (A tela só aparece depois de carregar.) */}
                      <Leitura stat size="lg" label="Custo médio / funcionário" valor={funcionariosAtivos.length === 0 ? "—" : formatBRL(custoMedioFuncionarioMensal)} sub={funcionariosAtivos.length === 0 ? "sem funcionários ativos" : `por mês, entre os ${funcionariosAtivos.length} ativos`} />
                      <Leitura stat size="lg" label="Custo/hora empresa" valor={totalHorasProdutivasEmpresa <= 0 ? "—" : formatBRL(custoHoraEmpresa)} sub={totalHorasProdutivasEmpresa <= 0 ? "sem horas produtivas (períodos, dias úteis ou funcionários ativos)" : "mão de obra + fixos ÷ horas produtivas"} />
                    </div>
                  </Secao>
                </div>

                <Secao titulo="Custo por operação" campo="operacoes" id="pxf-ch-operacoes" className="pxf-coluna-lateral">
                  {resumoPorOperacao.length === 0 ? (
                    <p className="pxf-vazio" data-f7-vazio="">Sem funcionários cadastrados.</p>
                  ) : (
                    <div className="pxf-grupos">
                      {resumoPorOperacao.map((r) => (
                        <div className="pxf-grupo" key={r.operacao} data-f7-grupo="">
                          <h3 className="pxf-grupo__titulo" data-f7-grupo-titulo="">{r.operacao} · {r.ativosGrupo.length} ativo{r.ativosGrupo.length !== 1 ? "s" : ""}</h3>
                          <div className="pxf-grupo__resumo">
                            <div data-f7-resumo=""><span data-f7-l="">Custo médio / funcionário</span><strong data-f7-v="">{formatBRL(r.mediaMensal)}/mês · {formatBRL(r.mediaHora)}/h</strong></div>
                            <div data-f7-resumo="" className="pxf-grupo__total"><span data-f7-l="">Total do grupo</span><strong data-f7-v="">{formatBRL(r.totalMensalGrupo)}/mês · {formatBRL(r.totalHoraGrupo)}/h</strong></div>
                            <div data-f7-resumo=""><span data-f7-l="">Horas produtivas do grupo</span><strong data-f7-v="">{r.totalHorasGrupo}h/mês</strong></div>
                          </div>
                          <ul className="pxf-grupo__funcs">
                            {r.funcionarios.map((f) => (
                              <li className={`pxf-grupo__func ${!f.ativo ? "pxf-grupo__func--inativo" : ""}`} key={f.id} data-f7-func="" data-inativo={!f.ativo ? "" : undefined}>
                                <span data-f7-l="">{f.nome}{!f.ativo ? " (inativo)" : ""}</span>
                                <span data-f7-v="">{formatBRL(custoHoraSittech(f))}/h</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </Secao>
              </div>
            </div>
          </PrecisionRoot>
        </div>
      </div>

      <AccountModal
        usuarioLogado={auth.usuarioLogado}
        aberta={auth.minhaContaAberta}
        onFechar={() => auth.setMinhaContaAberta(false)}
        minhaSenhaAtual={auth.minhaSenhaAtual}
        setMinhaSenhaAtual={auth.setMinhaSenhaAtual}
        minhaSenhaNova={auth.minhaSenhaNova}
        setMinhaSenhaNova={auth.setMinhaSenhaNova}
        minhaSenhaConfirma={auth.minhaSenhaConfirma}
        setMinhaSenhaConfirma={auth.setMinhaSenhaConfirma}
        minhaContaMsg={auth.minhaContaMsg}
        onSalvar={auth.alterarMinhaSenha}
      />
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useCadastrosBase } from "@/hooks/useCadastrosBase";
import { useFuncionarios } from "@/hooks/useFuncionarios";
import { useMaquinas } from "@/hooks/useMaquinas";
import { useProdutos } from "@/hooks/useProdutos";
import { useModelosRotasAlternativas } from "@/hooks/useModelosRotasAlternativas";
import { ehIndisponivel, INDISPONIVEL } from "@/features/produto-canonico/indicadores";
import IndicadorIndisponivel from "@/features/produto-canonico/components/IndicadorIndisponivel";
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
import { podeVerCustoEMargem, podeVerPrecoVenda } from "@/lib/precoVenda";
import AvisoPrecoOculto from "@/components/shared/AvisoPrecoOculto";
import { THEMES } from "@/lib/constants";
import { useTema } from "@/hooks/useTema";
import { formatBRL, toNumber, setModoPrivadoAtivo } from "@/lib/format";
import { weekLabel, shiftWeek, toISODate, mondayOf } from "@/lib/date";
import {
  calcularPeriodosComDuracao, filtrarPeriodosValidos, calcularHorasPorDia,
} from "@/lib/calculations/periodos";
import {
  calcularTotalFixoAtivo, calcularTotalCustoFuncionariosAtivos, calcularCustoHoraEOperacoes, calcularMargemProduto, calcularMetaFaturamento,
} from "@/features/custo-hora/calculations";
import { resolverDiasProdutivos } from "@/features/capacidade/diasEEquipe";
import { selecionarSemana, calcularResumoSemana } from "@/features/capacidade/selectors";
import { calcularItensSemanaAgregados } from "@/features/capacidade/calculations";
import { calcularAlocacaoDaSemana } from "@/features/capacidade/planoAlocacao";
import { remontarAlocacao } from "@/features/capacidade/alocacaoProtegida";
import { useAlocacaoProtegida } from "@/features/capacidade/useAlocacaoProtegida";
import { limiteResiduoArredondamento } from "@/features/capacidade/situacaoCapacidade";
import { fixoBR, maquinasDaSemanaPorOperacao } from "@/features/capacidade/apresentacao";
import { NumerosDaSemana, ResumoDaSemana } from "@/features/capacidade/components/LeituraDaSemana";
import AlocacaoPorProduto from "@/features/capacidade/components/AlocacaoPorProduto";
import CapacidadePorOperacao, { AvisoSobrecarga } from "@/features/capacidade/components/CapacidadePorOperacao";
import { CadastroPermanente, MaquinasDaSemana } from "@/features/capacidade/components/ConfiguracaoDaSemana";
import type { Produto } from "@/types/domain";
import { Alert, EmptyState, PageHeader, PrecisionRoot, WeekSelector } from "@/components/precision";
import { archivo } from "@/components/precision/fonts";
import "@/features/capacidade/capacidade.css";

export default function CapacidadeSemanalPage() {
  const router = useRouter();
  const [tema, setTema] = useTema();
  const cores = THEMES[tema];
  const [modoPrivado, setModoPrivado] = useState(false);
  function toggleModoPrivado() {
    const next = !modoPrivado;
    setModoPrivadoAtivo(next);
    setModoPrivado(next);
  }
  const shell = useSidebarState("capacidade");

  const auth = useAuthSession();
  // V15: sem autorização, a coluna Lucro/hora fica oculta. 04/12: lucro/hora depende também do CUSTO (salários e custos
  // fixos, RLS de Financeiro/Custo por hora); quem vê o preço sem ver o custo (ex.: Previsão + Capacidade sem Financeiro)
  // veria receita/hora rotulada de lucro => mesma regra de custo/margem. Admin e Financeiro + Custo por hora: sem mudança.
  const verPreco = podeVerPrecoVenda(auth.usuarioLogado) && podeVerCustoEMargem(auth.usuarioLogado);
  // periodos/diasUteis/diasUteisSemana/operacoes são cadastro-base — vêm do
  // Supabase, mesma fonte usada em /produtos, /maquinas, /custo-hora, /previsao.
  const cadastrosBase = useCadastrosBase(auth.autenticado);
  const { periodos, diasUteis, diasUteisSemana, operacoes } = cadastrosBase;
  // Ordem exigida: auth -> cadastros-base -> funcionários -> máquinas -> produtos -> previsões -> custos.
  const funcionariosHook = useFuncionarios(auth.autenticado && !cadastrosBase.loading);
  const { funcionarios } = funcionariosHook;
  const maquinasHook = useMaquinas(auth.autenticado && !cadastrosBase.loading && !funcionariosHook.loading);
  const { maquinas } = maquinasHook;
  const produtosHook = useProdutos(auth.autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading);
  const { produtos } = produtosHook;
  const modelosRotas = useModelosRotasAlternativas(auth.autenticado && !produtosHook.loading); // vigentes (planejamento OU cutover); [] = tela de hoje
  const previsoesHook = usePrevisoes(
    auth.autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading && !produtosHook.loading
  );
  const { previsoes } = previsoesHook;
  const custosHook = useCustos(
    auth.autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading && !produtosHook.loading && !previsoesHook.loading
  );
  const { fixedCosts } = custosHook;

  const periodosComDuracao = useMemo(() => calcularPeriodosComDuracao(periodos), [periodos]);
  const periodosValidos = useMemo(() => filtrarPeriodosValidos(periodosComDuracao), [periodosComDuracao]);
  const horasPorDiaCalc = useMemo(() => calcularHorasPorDia(periodosValidos), [periodosValidos]);

  const funcionariosAtivos = useMemo(() => funcionarios.filter((f) => f.ativo), [funcionarios]);
  const totalFixo = useMemo(() => calcularTotalFixoAtivo(fixedCosts), [fixedCosts]);
  const totalCustoFuncionariosAtivos = useMemo(
    () => calcularTotalCustoFuncionariosAtivos(funcionariosAtivos),
    [funcionariosAtivos]
  );
  const { custoHoraPorOperacao, custoHoraEmpresa } = useMemo(
    () => calcularCustoHoraEOperacoes(funcionarios, fixedCosts, horasPorDiaCalc, diasUteis),
    [funcionarios, fixedCosts, horasPorDiaCalc, diasUteis]
  );
  const getLucroHora = (produto: Produto) => calcularMargemProduto(produto, custoHoraPorOperacao, custoHoraEmpresa, periodosComDuracao).lucroHora;
  // Apresentação (integração 03/12): sem Financeiro os custos chegam vazios (RLS) e o lucro/hora exibido seria o preço/hora,
  // sem custo => a COLUNA some com o aviso. A ordem da alocação (motor) não muda.
  // Fase 9 (rc2, sec/v15-ajustes integrada): admin ou Financeiro + Custo por hora. podeVerCustoEMargem fica em @/lib/precoVenda
  // e não depende do mock de @/lib/permissoes do teste protegido paginaRotasAlternativas.
  const verMargem = podeVerCustoEMargem(auth.usuarioLogado);

  const [semanaAtual, setSemanaAtual] = useState(() => toISODate(mondayOf(new Date())));
  const semanaAtualRec = useMemo(() => selecionarSemana(previsoes, semanaAtual), [previsoes, semanaAtual]);
  // Dias produtivos DESTA semana (definidos na Previsão Semanal); o padrão
  // global só vale para semana sem snapshot.
  const diasProdutivosSemana = useMemo(
    () => resolverDiasProdutivos(semanaAtualRec, toNumber(diasUteisSemana)),
    [semanaAtualRec, diasUteisSemana]
  );
  const resumoSemana = useMemo(() => calcularResumoSemana(semanaAtualRec), [semanaAtualRec]);

  const custoTotalMensalAtual = totalFixo + totalCustoFuncionariosAtivos;
  const { metaInvalida, faturamentoSemanalNecessario } = useMemo(
    () => calcularMetaFaturamento(custoTotalMensalAtual, 20),
    [custoTotalMensalAtual]
  );
  const metaSemanalUsaPrevisto = resumoSemana.valorPrevisto > 0;
  const metaSemanalFinal = metaSemanalUsaPrevisto ? resumoSemana.valorPrevisto : faturamentoSemanalNecessario;

  const itensSemanaAgregados = useMemo(() => calcularItensSemanaAgregados(semanaAtualRec.itens), [semanaAtualRec]);
  // A3 (Capacidade protegida): "as permissões determinam o que o usuário vê, não o resultado do planejamento".
  // O administrador calcula aqui, com a função única calcularAlocacaoDaSemana (prioridade por lucro/hora).
  // Qualquer outro perfil recebe do SERVIDOR o resultado dessa MESMA função sobre os MESMOS dados, só com a parte
  // operacional (sem preço, custo, margem, lucro/hora e sem a ordem de prioridade: linhas por código do produto).
  const calculoLocal = auth.usuarioLogado?.papel === "admin";
  const alocacaoLocal = useMemo(
    () => (calculoLocal
      ? calcularAlocacaoDaSemana({ operacoes, periodos, diasUteis, diasUteisSemana, maquinas, funcionarios, fixedCosts, produtos, previsoes, modelosRotas }, semanaAtual)
      : null),
    [calculoLocal, operacoes, periodos, diasUteis, diasUteisSemana, maquinas, funcionarios, fixedCosts, produtos, previsoes, modelosRotas, semanaAtual]
  );
  const dadosCarregados = !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading && !produtosHook.loading && !previsoesHook.loading && !custosHook.loading;
  // muda sempre que o planejamento da semana muda nesta tela => o servidor recalcula
  const chaveSemana = useMemo(
    () => JSON.stringify([semanaAtualRec.itens.map((i) => [i.id, i.produtoId, i.quantidade, i.maquinasPorEtapa]), semanaAtualRec.maquinasIndisponiveis ?? [], semanaAtualRec.diasProdutivos ?? null, diasUteisSemana]),
    [semanaAtualRec, diasUteisSemana]
  );
  const protegida = useAlocacaoProtegida(
    auth.autenticado && !calculoLocal && dadosCarregados && temPermissao(auth.usuarioLogado, "capacidade"),
    semanaAtual, chaveSemana
  );
  const alocacaoPendente = !calculoLocal && protegida.estado !== "ok";
  const alocacaoSemanal = useMemo(() => {
    if (alocacaoLocal) return alocacaoLocal;
    if (protegida.estado !== "ok") return INDISPONIVEL; // não exibido: a tela mostra "calculando"/erro (alocacaoPendente)
    return protegida.resposta.indisponivel ? INDISPONIVEL : remontarAlocacao(protegida.resposta, produtos);
  }, [alocacaoLocal, protegida, produtos]);
  const avisoAlocacao = protegida.estado === "erro" ? "Não foi possível calcular a alocação agora. Tente novamente em instantes." : "Calculando a alocação…";

  // ---- estatísticas do resumo — puras contagens/somas sobre alocacaoSemanal
  // já calculada acima (calcularAlocacaoSemanal), nenhuma fórmula nova.
  // "Fora da alocação" = itens previstos que não conseguiram nenhuma peça
  // alocada (subconjunto mais severo de comDeficit, mesmo dado já presente
  // em resultados[].quantidadeAlocada/quantidade). "Horas ociosas" = soma
  // do restante>0 de usoPorOperacao, já calculado por operação.
  const capAtendidosCount = ehIndisponivel(alocacaoSemanal) ? 0 : alocacaoSemanal.resumo.atendidos.length;
  const capComDeficitCount = ehIndisponivel(alocacaoSemanal) ? 0 : alocacaoSemanal.resumo.comDeficit.length;
  const capForaDaAlocacaoCount = useMemo(
    () => (ehIndisponivel(alocacaoSemanal) ? 0 : alocacaoSemanal.resultados.filter((r) => r.quantidade > 0 && r.quantidadeAlocada === 0).length),
    [alocacaoSemanal]
  );
  // D5 (Fase 10): limite do resíduo de arredondamento do próprio motor (1e-9 peça × tempo por peça) — só apresentação.
  const limiteResiduo = useMemo(
    () => (ehIndisponivel(alocacaoSemanal) ? 0 : limiteResiduoArredondamento(alocacaoSemanal.resultados, periodosComDuracao)),
    [alocacaoSemanal, periodosComDuracao]
  );
  const capHorasOciosas = useMemo(
    () => (ehIndisponivel(alocacaoSemanal) ? 0 : alocacaoSemanal.usoPorOperacao.reduce((s, u) => s + Math.max(0, u.restante), 0)),
    [alocacaoSemanal]
  );

  async function toggleMaquinaIndisponivelSemana(maquinaId: string) {
    const atuais = semanaAtualRec.maquinasIndisponiveisManuais ?? semanaAtualRec.maquinasIndisponiveis ?? []; // só o gravado na Previsão (a Parada nunca é regravada aqui)
    const novos = atuais.includes(maquinaId) ? atuais.filter((id) => id !== maquinaId) : [...atuais, maquinaId];
    await previsoesHook.upsertSemana(semanaAtual, { maquinasIndisponiveis: novos });
  }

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

  if (cadastrosBase.loading || funcionariosHook.loading || maquinasHook.loading || produtosHook.loading || previsoesHook.loading || custosHook.loading || auth.restaurandoSessao || !auth.autenticado) {
    return (
      <div className="stx-root">
        <GlobalStyles cores={cores} />
        <LoginScreen
          loading={auth.restaurandoSessao || (auth.autenticado && (cadastrosBase.loading || funcionariosHook.loading || maquinasHook.loading || produtosHook.loading || previsoesHook.loading || custosHook.loading))}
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

  if (!temPermissao(auth.usuarioLogado, "capacidade")) {
    return (
      <div className="stx-root">
        <GlobalStyles cores={cores} />
        <div className="stx-layout">
          <Sidebar
            tema={tema}
            abaAtiva="capacidade"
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
          abaAtiva="capacidade"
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
            abaAtiva="capacidade"
            onAbrirMenu={shell.abrirGaveta}
          />
          {/* Precision UI (Fase 5): só o conteúdo da Capacidade fica no escopo do design system; o tema é o mesmo do app. */}
          <PrecisionRoot theme={tema} fontClassName={archivo.variable} className="pxcap-root">
          <div className="pxcap-page" data-testid="capacidade-pagina">
          <PageHeader
            title="Capacidade semanal"
            extra={
              <WeekSelector
                label={<span data-testid="cap-semana">{weekLabel(semanaAtual)}</span>}
                onPrevious={() => setSemanaAtual(shiftWeek(semanaAtual, -1))}
                onNext={() => setSemanaAtual(shiftWeek(semanaAtual, 1))}
              />
            }
            subtitle="100% = todas as horas de máquina disponíveis na semana. Acima de 100% é sobrecarga, não produção concluída."
          />

          {[cadastrosBase.erro, funcionariosHook.erro, maquinasHook.erro, produtosHook.erro, previsoesHook.erro, custosHook.erro].map((erro, i) =>
            erro ? <Alert key={i} tone="critical" className="pxcap-alert"><span data-testid="cap-erro">{erro}</span></Alert> : null
          )}

          {itensSemanaAgregados.length === 0 ? (
            <div className="px-plate pxcap-plate pxcap-vazia">
              <EmptyState
                title={<span data-testid="cap-vazio">Nenhum item previsto pra {weekLabel(semanaAtual).replace("Semana de ", "")} ainda. Lance em &quot;Previsão semanal&quot;.</span>}
              />
            </div>
          ) : (
            <>
              {alocacaoPendente ? (
                <div className="px-plate pxcap-plate pxcap-indisp">
                  <p role="status" data-testid="capacidade-alocacao-status">{avisoAlocacao}</p>
                </div>
              ) : ehIndisponivel(alocacaoSemanal) ? (
                <div className="px-plate pxcap-plate pxcap-indisp">
                  <IndicadorIndisponivel titulo="Capacidade semanal" />
                </div>
              ) : (
                <>
                <AvisoSobrecarga usoPorOperacao={alocacaoSemanal.usoPorOperacao} limiteResiduo={limiteResiduo} />
                <div className="pxcap-topo">
                  <ResumoDaSemana resumo={alocacaoSemanal.resumo} verPreco={verPreco} />
                  <NumerosDaSemana atendidos={capAtendidosCount} comDeficit={capComDeficitCount} foraDaAlocacao={capForaDaAlocacaoCount} horasOciosas={capHorasOciosas} />
                </div>
                </>
              )}

              <div className="pxcap-grid">
                {alocacaoPendente ? (
                  <div className="pxcap-primary px-plate pxcap-plate pxcap-indisp"><p role="status">{avisoAlocacao}</p></div>
                ) : ehIndisponivel(alocacaoSemanal) ? (
                  <div className="pxcap-primary px-plate pxcap-plate pxcap-indisp" data-testid="capacidade-indisponivel"><IndicadorIndisponivel titulo="Alocação por produto e capacidade por operação" /></div>
                ) : (
                <div className="pxcap-primary">
                  {/* V15: sem autorização de preço, a coluna Lucro/hora fica AUSENTE (nunca "R$ 0") e o aviso fica acima da tabela;
                      produto com preço oculto (quem vê preço) mostra "—". A3: fora do admin, as linhas vêm do servidor por código do produto. */}
                  <AlocacaoPorProduto
                    resultados={alocacaoSemanal.resultados}
                    refOrdenacao={calculoLocal ? "ordenado pelo maior lucro/hora" : "por código do produto"}
                    rotuloLucroHora={verPreco && verMargem ? "Lucro/hora" : ""}
                    lucroHoraTexto={(r) => (!verPreco ? "" : r.produto && !r.produto.precoOculto ? (modoPrivado ? "R$ ••••" : `R$ ${fixoBR(getLucroHora(r.produto), 0)}`) : "—")}
                    aviso={!verPreco || !verMargem ? <AvisoPrecoOculto style={{ margin: "0 0 10px" }} /> : undefined}
                  />
                  <CapacidadePorOperacao usoPorOperacao={alocacaoSemanal.usoPorOperacao} limiteResiduo={limiteResiduo} />
                </div>
                )}

                <div className="pxcap-context">
                  <MaquinasDaSemana
                    grupos={maquinasDaSemanaPorOperacao(operacoes, maquinas, semanaAtualRec, previsoesHook.maquinasEmParada)}
                    semMaquinaAtiva={maquinas.filter((m) => m.ativo).length === 0}
                    onAlternar={(id) => { toggleMaquinaIndisponivelSemana(id); }}
                    diasProdutivos={diasProdutivosSemana.length}
                    explicacao={`Cruza o previsto com as máquinas marcadas em cada etapa dos produtos, ${verPreco ? "priorizando maior lucro/hora" : "pela regra de prioridade do planejamento"}.`}
                  />
                  <CadastroPermanente
                    diasUteisSemana={diasUteisSemana}
                    onAlterar={(valor) => cadastrosBase.atualizarConfiguracoesEmpresa({ diasUteisSemana: valor })}
                  />
                </div>
              </div>
            </>
          )}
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

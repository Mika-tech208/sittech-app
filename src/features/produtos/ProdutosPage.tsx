"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useCadastrosBase } from "@/hooks/useCadastrosBase";
import { useFuncionarios } from "@/hooks/useFuncionarios";
import { useMaquinas } from "@/hooks/useMaquinas";
import { useProdutos } from "@/hooks/useProdutos";
import { useModelosCanonicos } from "@/hooks/useModelosCanonicos";
import RotasDoProduto from "@/features/produto-canonico/components/RotasDoProduto";
import ValoresPorRota, { melhorLucroHora } from "@/features/produto-canonico/components/ValoresPorRota";
import ImagemProduto from "@/features/produtos/components/ImagemProduto";
import CampoImagemProduto, { type EscolhaImagem } from "@/features/produtos/components/CampoImagemProduto";
import { useImagensProdutos } from "@/hooks/useImagensProdutos";
import { margemPorRota } from "@/features/produto-canonico/margemRotas";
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
import { THEMES } from "@/lib/constants";
import { useTema } from "@/hooks/useTema";
import { temPermissao } from "@/lib/permissoes";
import AvisoPrecoOculto from "@/components/shared/AvisoPrecoOculto";
import { AVISO_CUSTO_MARGEM_OCULTOS, podeVerCustoEMargem } from "@/lib/precoVenda";
import { formatBRL, toNumber, setModoPrivadoAtivo, corPorMargemPct, corPorLucroHora } from "@/lib/format";
import { toISODate, mondayOf } from "@/lib/date";
import { calcularPeriodosComDuracao, filtrarPeriodosValidos, calcularHorasPorDia } from "@/lib/calculations/periodos";
import {
  calcularTotalFixoAtivo, calcularTotalCustoFuncionariosAtivos, calcularCustoHoraEOperacoes,
  calcularMargemProduto, calcularMetaFaturamento,
} from "@/features/custo-hora/calculations";
import { selecionarSemana, calcularResumoSemana } from "@/features/capacidade/selectors";
import {
  roteiroParaFormulario, roteiroParaPersistencia, adicionarEtapa, removerEtapa,
  trocarOperacaoEtapa, definirOperacaoEtapa, atualizarMetaEtapa, alternarMaquinaNaEtapa,
  ordenarProdutosPorLucroHora, produtoTemRoteiro,
} from "@/features/produtos/calculations";
import { EMPTY_PRODUTO_FORM, type ProdutoForm as ProdutoFormState, type RoteiroEtapaForm } from "@/features/produtos/types";
import ProdutoForm from "@/features/produtos/components/ProdutoForm";
import type { Produto } from "@/types/domain";

// Produto PAUSADO: linha inteira em vermelho acinzentado (derivado do --danger do tema, misturado a um cinza neutro), com um fundo levemente avermelhado.
// As variáveis de texto do tema são sobrescritas só dentro da linha, para nome, referência, fluxo e números herdarem a mesma cor.
const COR_PAUSADO = "color-mix(in srgb, var(--danger) 40%, #8a8a8a)";
const ESTILO_PAUSADO = {
  background: "color-mix(in srgb, var(--danger) 7%, transparent)",
  color: COR_PAUSADO,
  "--text": COR_PAUSADO,
  "--text-2": COR_PAUSADO,
  "--text-3": COR_PAUSADO,
  "--label": COR_PAUSADO,
} as CSSProperties;

export default function ProdutosPage() {
  const router = useRouter();
  const [tema, setTema] = useTema();
  const cores = THEMES[tema];
  const [modoPrivado, setModoPrivado] = useState(false);
  function toggleModoPrivado() {
    const next = !modoPrivado;
    setModoPrivadoAtivo(next);
    setModoPrivado(next);
  }
  const shell = useSidebarState("produtos");

  const auth = useAuthSession();
  // periodos/diasUteis/operacoes são cadastro-base — vêm do Supabase, mesma
  // fonte usada em /maquinas, /custo-hora, /previsao, /capacidade e "/".
  const cadastrosBase = useCadastrosBase(auth.autenticado);
  const { periodos, diasUteis, operacoes } = cadastrosBase;
  // Ordem exigida: auth -> cadastros-base -> funcionários -> máquinas -> produtos -> previsões -> custos.
  const funcionariosHook = useFuncionarios(auth.autenticado && !cadastrosBase.loading);
  const { funcionarios } = funcionariosHook;
  const maquinasHook = useMaquinas(auth.autenticado && !cadastrosBase.loading && !funcionariosHook.loading);
  const { maquinas } = maquinasHook;
  const produtosHook = useProdutos(auth.autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading);
  const { produtos } = produtosHook;
  const modelosCanonicos = useModelosCanonicos(auth.autenticado && !produtosHook.loading); // [] antes do cutover/backfill: a tela fica idêntica
  const imagensHook = useImagensProdutos(auth.autenticado && !produtosHook.loading); // fotos dos produtos (sem a migration: nenhuma foto, tela igual)
  const previsoesHook = usePrevisoes(
    auth.autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading && !produtosHook.loading
  );
  const { previsoes } = previsoesHook;
  const custosHook = useCustos(
    auth.autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading && !produtosHook.loading && !previsoesHook.loading
  );
  const { fixedCosts } = custosHook;

  // ---- derivações compartilhadas (mesmas fórmulas do resto do app) ----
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
  // margem/lucro-hora de um produto vêm sempre daqui — nunca duplicar a
  // fórmula dentro do domínio de Produtos.
  function modeloDe(produtoId: string) {
    return modelosCanonicos.find((m) => m.produtoCanonicoId === produtoId);
  }

  function calcularMargem(produto: Produto) {
    return calcularMargemProduto(produto, custoHoraPorOperacao, custoHoraEmpresa, periodosComDuracao);
  }

  // ---- card "Meta semanal" da sidebar — mesma fórmula usada nas outras rotas ----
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

  // ---- listagem ----
  // Segurança 04/12: sem Financeiro + Custo por hora o custo chega incompleto (RLS) => custo/margem/lucro-hora ocultos
  // e a lista fica na ordem carregada (a ordem por lucro/hora seria calculada com custo 0). Quem vê: sem mudança.
  const verMargem = podeVerCustoEMargem(auth.usuarioLogado);
  // produto único com rotas entra na ordenação pelo lucro/hora da MELHOR rota (o roteiro inteiro em série não é um caminho real)
  const produtosOrdenados = useMemo(
    () => !verMargem ? produtos : ordenarProdutosPorLucroHora(produtos, (p) => {
      const modelo = modelosCanonicos.find((m) => m.produtoCanonicoId === p.id);
      return modelo
        ? melhorLucroHora(margemPorRota(p, modelo, custoHoraPorOperacao, custoHoraEmpresa, periodosComDuracao))
        : calcularMargemProduto(p, custoHoraPorOperacao, custoHoraEmpresa, periodosComDuracao).lucroHora;
    }),
    [verMargem, produtos, modelosCanonicos, custoHoraPorOperacao, custoHoraEmpresa, periodosComDuracao]
  );

  // ---- formulário ----
  const [showProdutoForm, setShowProdutoForm] = useState(false);
  const [editingProdutoId, setEditingProdutoId] = useState<string | null>(null);
  const [produtoForm, setProdutoForm] = useState<ProdutoFormState>(EMPTY_PRODUTO_FORM);
  const [produtoRoteiro, setProdutoRoteiro] = useState<RoteiroEtapaForm[]>([]);
  const [novaOperacaoEtapaId, setNovaOperacaoEtapaId] = useState<string | null>(null);
  const [textoNovaOperacaoEtapa, setTextoNovaOperacaoEtapa] = useState("");
  const [escolhaImagem, setEscolhaImagem] = useState<EscolhaImagem>({ tipo: "manter" });

  function resetProdutoForm() {
    setEscolhaImagem({ tipo: "manter" });
    setProdutoForm(EMPTY_PRODUTO_FORM);
    setProdutoRoteiro([]);
    setEditingProdutoId(null);
    setShowProdutoForm(false);
    setNovaOperacaoEtapaId(null);
    setTextoNovaOperacaoEtapa("");
  }

  async function confirmarNovaOperacaoEtapa() {
    const nome = await cadastrosBase.criarOperacao(textoNovaOperacaoEtapa);
    if (nome && novaOperacaoEtapaId) setProdutoRoteiro(definirOperacaoEtapa(produtoRoteiro, novaOperacaoEtapaId, nome));
    setTextoNovaOperacaoEtapa("");
    setNovaOperacaoEtapaId(null);
  }

  async function submitProduto() {
    if (!produtoForm.nome.trim() || !produtoForm.valorUnitario) return;
    const dados = {
      nome: produtoForm.nome, referencia: produtoForm.referencia, valorUnitario: toNumber(produtoForm.valorUnitario),
      prioridade: produtoForm.prioridade, roteiro: roteiroParaPersistencia(produtoRoteiro),
    };
    let produtoId: string | null = null;
    if (editingProdutoId) {
      if (await produtosHook.atualizarProduto(editingProdutoId, dados)) produtoId = editingProdutoId;
    } else {
      produtoId = (await produtosHook.criarProduto(dados))?.id ?? null;
    }
    // foto: só depois que o produto existe (id); a falha da foto não desfaz o produto (o erro aparece na tela)
    if (produtoId && escolhaImagem.tipo === "nova") await imagensHook.salvarImagem(produtoId, escolhaImagem.arquivo);
    if (produtoId && escolhaImagem.tipo === "remover") await imagensHook.removerImagem(produtoId);
    resetProdutoForm();
  }

  function editProduto(p: Produto) {
    setProdutoForm({ nome: p.nome, referencia: p.referencia, valorUnitario: p.precoOculto ? "" : String(p.valorUnitario), prioridade: p.prioridade || "media" });
    setProdutoRoteiro(roteiroParaFormulario(p.roteiro));
    setEditingProdutoId(p.id);
    setShowProdutoForm(true);
  }

  function toggleProdutoAtivo(id: string) {
    produtosHook.alternarProdutoAtivo(id);
  }

  function deleteProduto(id: string) {
    produtosHook.removerProduto(id);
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

  if (!temPermissao(auth.usuarioLogado, "produtos")) {
    return (
      <div className="stx-root">
        <GlobalStyles cores={cores} />
        <div className="stx-layout">
          <Sidebar
            tema={tema}
            abaAtiva="produtos"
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
          abaAtiva="produtos"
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
            abaAtiva="produtos"
            onAbrirMenu={shell.abrirGaveta}
          />
          <div className="stx-prod-header">
            <div>
              <p className="stx-prod-count">{produtosOrdenados.filter((p) => p.ativo).length} produtos ativos{verMargem ? " · ordenados por lucro por hora" : ""}</p>
              <h1 className="stx-prod-h1">Produtos</h1>
            </div>
            {!showProdutoForm && (
              <button className="stx-prod-btn-primary" onClick={() => setShowProdutoForm(true)}>+ Novo produto</button>
            )}
          </div>

          {cadastrosBase.erro && <p className="stx-save-error">{cadastrosBase.erro}</p>}
          {funcionariosHook.erro && <p className="stx-save-error">{funcionariosHook.erro}</p>}
          {maquinasHook.erro && <p className="stx-save-error">{maquinasHook.erro}</p>}
          {produtosHook.erro && <p className="stx-save-error">{produtosHook.erro}</p>}
          {previsoesHook.erro && <p className="stx-save-error">{previsoesHook.erro}</p>}
          {custosHook.erro && <p className="stx-save-error">{custosHook.erro}</p>}
          {imagensHook.erro && <p className="stx-save-error">{imagensHook.erro}</p>}

          {showProdutoForm && (
            <div className="stx-section" style={{ marginTop: 28 }}>
              <ProdutoForm
                form={produtoForm}
                setForm={setProdutoForm}
                roteiro={produtoRoteiro}
                operacoes={operacoes}
                maquinas={maquinas}
                periodos={periodos}
                editingProdutoId={editingProdutoId}
                novaOperacaoEtapaId={novaOperacaoEtapaId}
                textoNovaOperacaoEtapa={textoNovaOperacaoEtapa}
                setTextoNovaOperacaoEtapa={setTextoNovaOperacaoEtapa}
                onIniciarNovaOperacao={(etapaId) => setNovaOperacaoEtapaId(etapaId)}
                onConfirmarNovaOperacao={confirmarNovaOperacaoEtapa}
                onCancelarNovaOperacao={() => { setNovaOperacaoEtapaId(null); setTextoNovaOperacaoEtapa(""); }}
                onTrocarOperacaoEtapa={(etapaId, operacao) => setProdutoRoteiro(trocarOperacaoEtapa(produtoRoteiro, etapaId, operacao))}
                onRemoverEtapa={(etapaId) => setProdutoRoteiro(removerEtapa(produtoRoteiro, etapaId))}
                onAdicionarEtapa={() => setProdutoRoteiro(adicionarEtapa(produtoRoteiro, operacoes[0] || ""))}
                onAtualizarMetaEtapa={(etapaId, periodoId, valor) => setProdutoRoteiro(atualizarMetaEtapa(produtoRoteiro, etapaId, periodoId, valor))}
                onAlternarMaquinaNaEtapa={(etapaId, maquinaId) => setProdutoRoteiro(alternarMaquinaNaEtapa(produtoRoteiro, etapaId, maquinaId))}
                onSubmit={submitProduto}
                onCancelar={resetProdutoForm}
                campoImagem={
                  <CampoImagemProduto
                    urlAtual={editingProdutoId ? imagensHook.urls[editingProdutoId] : undefined}
                    escolha={escolhaImagem}
                    onEscolha={setEscolhaImagem}
                  />
                }
              />
            </div>
          )}

          <div className="stx-section" style={{ marginTop: 32 }}>
            {produtosHook.loading ? (
              <div className="stx-empty">Carregando…</div>
            ) : produtosOrdenados.length === 0 ? (
              <div className="stx-empty">Nenhum produto cadastrado ainda.</div>
            ) : (
              <>
                <div className="stx-prod-table-head">
                  <span>Produto</span>
                  <span className="num">Valor recebido</span>
                  <span className="num">Custo de produção</span>
                  <span className="num">Margem</span>
                  <span className="num">Lucro/hora</span>
                  <span></span>
                </div>
                {produtosOrdenados.map((p) => {
                  const modelo = modeloDe(p.id);
                  const canonico = !!modelo; // produto único com rotas: custo/margem/lucro-hora são POR ROTA (uma linha por rota nas colunas), nunca o roteiro inteiro em série
                  const rotas = modelo ? margemPorRota(p, modelo, custoHoraPorOperacao, custoHoraEmpresa, periodosComDuracao) : [];
                  const temRoteiro = produtoTemRoteiro(p) && !canonico;
                  const { custo, margemRS, margemPct, lucroHora } = calcularMargem(p);
                  const pausado = !p.ativo;
                  // cores de destaque (margem/lucro-hora) só para produto ativo; o pausado fica todo em vermelho acinzentado
                  const corMargem = pausado ? undefined : corPorMargemPct;
                  const corLucro = pausado ? undefined : corPorLucroHora;
                  return (
                    <div className="stx-prod-table-row" key={p.id} data-pausado={pausado || undefined} style={pausado ? ESTILO_PAUSADO : undefined}>
                      <div style={{ display: "flex", gap: 12, alignItems: "flex-start", minWidth: 0 }}>
                      <ImagemProduto url={imagensHook.urls[p.id]} nome={p.nome} />
                      <div style={{ minWidth: 0 }}>
                        <p className="stx-prod-nome">
                          {p.nome}
                          {p.referencia && <span className="stx-prod-ref">{p.referencia}</span>}
                          {!p.ativo && <span className="stx-prod-ref">· pausado</span>}
                        </p>
                        {canonico ? (
                          <RotasDoProduto
                            rotas={rotas}
                            maquinas={maquinas}
                            formatarMoeda={formatBRL}
                            ocultarValores={!verMargem}
                          />
                        ) : (
                        <p className="stx-prod-fluxo">
                          {temRoteiro
                            ? p.roteiro.map((e) => {
                                const nomesMaquinas = maquinas.filter((m) => (e.maquinasIds || []).includes(m.id)).map((m) => m.nome);
                                const metasTexto = periodos.map((per) => `${per.nome}:${(e.metas || {})[per.id as keyof typeof e.metas] || 0}`).join(" ");
                                return `${e.operacao} (${metasTexto}${nomesMaquinas.length ? " · " + nomesMaquinas.join(", ") : ""})`;
                              }).join(" → ")
                            : "sem fluxo de produção cadastrado"}
                        </p>
                        )}
                      </div>
                      </div>
                      <span className="num">{p.precoOculto ? "—" : formatBRL(p.valorUnitario)}</span>
                      {!verMargem ? (
                        // 04/12: custo/margem/lucro-hora ocultos (nunca "R$ 0,00" nem margem 100%)
                        <><span className="num">—</span><span className="num">—</span><span className="num">—</span></>
                      ) : canonico && rotas.length > 0 ? (
                        <>
                          <ValoresPorRota rotas={rotas} campo="custo" formatarMoeda={formatBRL} />
                          {p.precoOculto ? (
                            // V15: margem e lucro/hora vêm do preço; preço oculto => sem valor, nunca calculado com 0
                            <><span className="num">—</span><span className="num">—</span></>
                          ) : (
                            <>
                              <ValoresPorRota rotas={rotas} campo="margem" formatarMoeda={formatBRL} cor={corMargem} />
                              <ValoresPorRota rotas={rotas} campo="lucroHora" formatarMoeda={formatBRL} cor={corLucro} />
                            </>
                          )}
                        </>
                      ) : (
                        <>
                          <span className="num" style={{ color: "var(--text-2)" }}>{temRoteiro ? formatBRL(custo) : "—"}</span>
                          <span className="num" style={temRoteiro && !p.precoOculto && corMargem ? { color: corMargem(margemPct) } : undefined}>
                            {temRoteiro && !p.precoOculto ? `${margemPct.toFixed(0)}%` : "—"}
                          </span>
                          <span className="num" style={temRoteiro && !p.precoOculto && corLucro ? { color: corLucro(lucroHora) } : undefined}>
                            {temRoteiro && !p.precoOculto ? formatBRL(lucroHora) : "—"}
                          </span>
                        </>
                      )}
                      <span className="stx-prod-actions">
                        <button
                          className={`stx-icon-btn ${p.ativo ? "on" : ""}`}
                          title={p.ativo ? "Pausar" : "Retomar"}
                          onClick={() => toggleProdutoAtivo(p.id)}
                        >
                          {p.ativo ? "⏸" : "▶"}
                        </button>
                        <button className="stx-icon-btn" title="Editar" onClick={() => editProduto(p)}>✎</button>
                        <button className="stx-icon-btn danger" title="Excluir" onClick={() => deleteProduto(p.id)}>✕</button>
                      </span>
                    </div>
                  );
                })}
                {!verMargem && <AvisoPrecoOculto texto={AVISO_CUSTO_MARGEM_OCULTOS} style={{ marginTop: 16 }} />}
                {verMargem && <p className="stx-panel-sub" style={{ marginTop: 16, marginBottom: 0 }}>
                  Valor recebido é cadastrado; custo, margem e lucro/hora são calculados a partir do fluxo de produção e do custo por hora — nenhum dos três é editável aqui.
                </p>}
              </>
            )}
          </div>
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

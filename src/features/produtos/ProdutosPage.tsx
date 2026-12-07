"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useCadastrosBase } from "@/hooks/useCadastrosBase";
import { useFuncionarios } from "@/hooks/useFuncionarios";
import { useMaquinas } from "@/hooks/useMaquinas";
import { useProdutos } from "@/hooks/useProdutos";
import { useModelosCanonicos } from "@/hooks/useModelosCanonicos";
import { melhorLucroHora } from "@/features/produto-canonico/components/ValoresPorRota";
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
import AvisoPrecoOculto from "@/components/shared/AvisoPrecoOculto";
import { ConfirmarAcao } from "@/components/shared/ConfirmarAcao";
import { algumPrecoOculto, AVISO_CUSTO_MARGEM_OCULTOS, podeVerCustoEMargem } from "@/lib/precoVenda";
import { THEMES } from "@/lib/constants";
import { useTema } from "@/hooks/useTema";
import { temPermissao } from "@/lib/permissoes";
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
import LinhaProduto, { CabecalhoLista } from "@/features/produtos/components/LinhaProduto";
import type { Produto } from "@/types/domain";
import { Alert, Button, EmptyState, LoadingState, PageHeader, PrecisionRoot } from "@/components/precision";
import { archivo } from "@/components/precision/fonts";
import "@/features/produtos/produtos.css";

// Produto PAUSADO: o tom vermelho acinzentado da linha (antes ESTILO_PAUSADO inline) agora vive em produtos.css
// ([data-pausado] dentro de .pxpr-root), com a mesma regra: destaque de margem/lucro só para produto ativo.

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

  // V15 (apresentação): algum produto veio sem preço (perfil sem autorização) => aviso no lugar dos valores e sem o
  // texto de ordenação por lucro (a ordem calculada com preço 0 não é rentabilidade). Nenhum cálculo muda.
  const precoOcultoNaLista = algumPrecoOculto(produtos);
  // Sem Financeiro (ex.: perfil só Produtos) os custos chegam vazios pela RLS: custo "R$ 0,00", margem 100% e lucro/hora
  // inflado seriam números falsos => custo, margem e lucro/hora "—" com o aviso (o valor recebido continua: V15 permite).
  // Fase 9 (rc2, sec/v15-ajustes integrada): a condição única desta tela é `verMargem` = podeVerCustoEMargem (admin ou
  // Financeiro + Custo por hora), declarada acima junto da ordenação. Ausência de permissão não é zero.
  const custosOcultos = !verMargem;
  const semRentabilidade = precoOcultoNaLista || custosOcultos;

  // ---- formulário ----
  const [showProdutoForm, setShowProdutoForm] = useState(false);
  // Fase 9 (G1): produto aguardando confirmação de exclusão (a exclusão em si é a mesma de antes).
  const [produtoAExcluir, setProdutoAExcluir] = useState<Produto | null>(null);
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
    return produtosHook.removerProduto(id);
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
          {/* Precision UI (Fase 4): só o conteúdo de Produtos fica no escopo do design system; o tema é o mesmo do app. */}
          <PrecisionRoot theme={tema} fontClassName={archivo.variable} className="pxpr-root">
          <div className="pxpr-page">
          <PageHeader
            title="Produtos"
            subtitle={<span className="stx-prod-count">{produtosOrdenados.filter((p) => p.ativo).length} produtos ativos{semRentabilidade ? "" : " · ordenados por lucro por hora"}</span>}
            actions={!showProdutoForm ? <Button variant="primary" onClick={() => setShowProdutoForm(true)}>+ Novo produto</Button> : undefined}
          />

          {[cadastrosBase.erro, funcionariosHook.erro, maquinasHook.erro, produtosHook.erro, previsoesHook.erro, custosHook.erro, imagensHook.erro].map((erro, i) =>
            erro ? <Alert key={i} tone="critical" className="pxpr-alert">{erro}</Alert> : null
          )}

          {showProdutoForm && (
            <section className="pxpr-form-plate" aria-label={editingProdutoId ? "Editar produto" : "Novo produto"}>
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
            </section>
          )}

          <div className="pxpr-lista-wrap">
            {produtosHook.loading ? (
              <LoadingState label="Carregando…" />
            ) : produtosOrdenados.length === 0 ? (
              <EmptyState title="Nenhum produto cadastrado ainda." />
            ) : (
              <>
                {semRentabilidade && <AvisoPrecoOculto style={{ margin: "0 0 10px" }} texto={custosOcultos && !precoOcultoNaLista ? AVISO_CUSTO_MARGEM_OCULTOS : undefined} />}
                <CabecalhoLista periodos={periodos} precoOculto={semRentabilidade} />
                <div className="pxpr-lista">
                {produtosOrdenados.map((p, i) => {
                  const modelo = modeloDe(p.id);
                  const canonico = !!modelo; // produto único com rotas: custo/margem/lucro-hora são POR ROTA (uma linha por rota nas colunas), nunca o roteiro inteiro em série
                  const rotas = modelo ? margemPorRota(p, modelo, custoHoraPorOperacao, custoHoraEmpresa, periodosComDuracao) : [];
                  const temRoteiro = produtoTemRoteiro(p) && !canonico;
                  const { custo, margemPct, lucroHora } = calcularMargem(p);
                  const pausado = !p.ativo;
                  // cores de destaque (margem/lucro-hora) só para produto ativo; o pausado fica todo em vermelho acinzentado
                  const corMargem = pausado ? undefined : corPorMargemPct;
                  const corLucro = pausado ? undefined : corPorLucroHora;
                  const primeiroPausado = pausado && (i === 0 || produtosOrdenados[i - 1].ativo);
                  return (
                    <div key={p.id} className="pxpr-item">
                      {primeiroPausado && <p className="pxpr-grupo">Pausados ({produtosOrdenados.filter((x) => !x.ativo).length})</p>}
                      <LinhaProduto
                        id={p.id}
                        nome={p.nome}
                        referencia={p.referencia}
                        pausado={pausado}
                        foto={<ImagemProduto url={imagensHook.urls[p.id]} nome={p.nome} />}
                        valorRecebido={p.precoOculto ? "—" : formatBRL(p.valorUnitario)}
                        precoOculto={p.precoOculto === true}
                        custoOculto={custosOcultos}
                        rotas={canonico ? rotas : null}
                        melhorLucroHoraRotas={canonico ? melhorLucroHora(rotas) : undefined}
                        corMargem={corMargem}
                        corLucro={corLucro}
                        roteiro={canonico ? null : {
                          roteiro: p.roteiro,
                          temRoteiro,
                          custo: temRoteiro && !custosOcultos ? formatBRL(custo) : "—",
                          // V15: margem e lucro/hora vêm do preço; preço oculto => "—", nunca calculado com 0 (nem cor)
                          margem: temRoteiro && !p.precoOculto && !custosOcultos ? `${margemPct.toFixed(0)}%` : "—",
                          lucroHora: temRoteiro && !p.precoOculto && !custosOcultos ? formatBRL(lucroHora) : "—",
                          corMargem: temRoteiro && !p.precoOculto && !custosOcultos && corMargem ? corMargem(margemPct) : undefined,
                          corLucro: temRoteiro && !p.precoOculto && !custosOcultos && corLucro ? corLucro(lucroHora) : undefined,
                        }}
                        maquinas={maquinas}
                        periodos={periodos}
                        formatarMoeda={formatBRL}
                        onPausar={() => toggleProdutoAtivo(p.id)}
                        onEditar={() => editProduto(p)}
                        onExcluir={() => setProdutoAExcluir(p)}
                      />
                    </div>
                  );
                })}
                </div>
                {verMargem && <p className="pxpr-rodape">
                  Valor recebido é cadastrado; custo, margem e lucro/hora são calculados a partir do fluxo de produção e do custo por hora — nenhum dos três é editável aqui.
                </p>}
                <p className="pxpr-legenda"><span><b aria-hidden="true">◆</b> margem ou lucro/hora em atenção</span><span><b aria-hidden="true">▼</b> negativo</span><span>M1…T3: meta de peças por período em cada etapa</span></p>
              </>
            )}
          </div>
          </div>
          {produtoAExcluir && (
            <ConfirmarAcao
              titulo={`Excluir o produto ${produtoAExcluir.nome}?`}
              consequencia={<>O cadastro de <b>{produtoAExcluir.nome}</b> e o fluxo de produção dele são apagados de vez; não dá para desfazer. Se ele já foi usado (previsão, apontamento ou escala), o sistema recusa a exclusão e nada é apagado — nesse caso use <b>Pausar</b>.</>}
              rotuloConfirmar="Excluir produto"
              onConfirmar={() => deleteProduto(produtoAExcluir.id)}
              onFechar={() => setProdutoAExcluir(null)}
              mensagemFalha={produtosHook.erro ? `${produtosHook.erro} Nada foi excluído.` : "Não foi possível excluir o produto. Nada foi excluído."}
            />
          )}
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

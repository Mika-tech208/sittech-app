"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useCadastrosBase } from "@/hooks/useCadastrosBase";
import { useFuncionarios } from "@/hooks/useFuncionarios";
import { useFuncionariosElegibilidade } from "@/hooks/useFuncionariosElegibilidade";
import { useOperacoesComId } from "@/hooks/useOperacoesComId";
import { useMaquinas } from "@/hooks/useMaquinas";
import { useProdutos } from "@/hooks/useProdutos";
import { useModelosCanonicos } from "@/hooks/useModelosCanonicos";
import { useImagensProdutos } from "@/hooks/useImagensProdutos";
import { useGuardaProdutos } from "@/hooks/useGuardaProdutos";
import { useModelosRotasAlternativas } from "@/hooks/useModelosRotasAlternativas";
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
import { algumPrecoOculto, AVISO_CUSTO_MARGEM_OCULTOS, podeVerCustoEMargem, podeVerPrecoVenda } from "@/lib/precoVenda";
import AvisoPrecoOculto from "@/components/shared/AvisoPrecoOculto";
import { ConfirmarAcao } from "@/components/shared/ConfirmarAcao";
import { THEMES } from "@/lib/constants";
import { useTema } from "@/hooks/useTema";
import { formatBRL, formatQtd, toNumber, setModoPrivadoAtivo } from "@/lib/format";
import { weekLabel, shiftWeek, toISODate, mondayOf, formatarDataHoraBR } from "@/lib/date";
import {
  calcularPeriodosComDuracao, filtrarPeriodosValidos, calcularHorasPorDia, calcularDuracaoMediaPeriodo, calcularHorasPorMaquinaSemana,
} from "@/lib/calculations/periodos";
import {
  calcularTotalFixoAtivo, calcularTotalCustoFuncionariosAtivos, calcularCustoHoraEOperacoes, calcularMargemProduto, calcularMetaFaturamento,
} from "@/features/custo-hora/calculations";
import { selecionarSemana, calcularResumoSemana } from "@/features/capacidade/selectors";
import {
  calcularAnaliseCapacidadeSemanal, calcularCapacidadeMaximaSemana, calcularObservacoesSetup, prioridadeNeutra,
} from "@/features/capacidade/calculations";
import { uid } from "@/lib/id";
import { type PrevItemFormState } from "@/features/previsao/components/ItensPrevistos";
import TabelaIntegradaPrevisao from "@/features/previsao/components/TabelaIntegradaPrevisao";
import StatusProgramacao from "@/features/previsao/components/StatusProgramacao";
import { useApontadoRealSemana, useApontadoRealSemanas } from "@/hooks/useApontadoRealSemana";
import AjustarCapacidadeModal from "@/features/previsao/components/AjustarCapacidadeModal";
import DiasEEquipeSemana from "@/features/previsao/components/DiasEEquipeSemana";
import EstoqueIntermediario from "@/features/previsao/components/EstoqueIntermediario";
import CoberturaEquipe from "@/features/previsao/components/CoberturaEquipe";
import {
  diasDaSemana, resolverDiasProdutivos, alternarDia, resolverEquipeProdutiva, alternarMembro, marcarTodos, definirOperacao,
} from "@/features/capacidade/diasEEquipe";
import { baixarProgramacaoSemanaPDF } from "@/features/previsao/pdf";
import { calcularProdutosProgramados, calcularProdutosNaoPrevistos, calcularResumoProgramacaoPecas, calcularHistoricoSemanal, comPossivelIndisponivel } from "@/features/previsao/progressoSemana";
import { calcularProdutosProgramadosLegado, calcularProdutosNaoPrevistosLegado, calcularResumoProgramacaoPecasLegado } from "@/features/previsao/progressoLegado";
import { metodologiaDaSemana, APONTADO_REAL_PROGRESSO_DESDE } from "@/features/previsao/vigencia";
import { formatPct } from "@/features/previsao/formatPct";
import Recolhivel from "@/features/previsao/components/Recolhivel";
import HistoricoSemanalPrevisao from "@/features/previsao/components/HistoricoSemanalPrevisao";
import type { Produto, PrevisaoItem, Previsao } from "@/types/domain";
import { Database, FileDown, FlaskConical, Plus } from "lucide-react";
import { Button, CapacityMeter, PageHeader, PrecisionRoot, WeekSelector } from "@/components/precision";
import { archivo } from "@/components/precision/fonts";
import "@/features/previsao/previsao.css";
import { supabase } from "@/services/supabase-client";
import IndicadorIndisponivel from "@/features/produto-canonico/components/IndicadorIndisponivel";
import UnificarConectorBanner from "@/features/produto-canonico/components/UnificarConectorBanner";
import { mensagemErroUnificar, ofertasUnificar } from "@/features/produto-canonico/unificarPrevisao";
import { algumProdutoComRotasAlternativas, ehIndisponivel, indicadorOuIndisponivel } from "@/features/produto-canonico/indicadores";
import { fixoBR } from "@/features/capacidade/apresentacao"; // Fase 9 (G2): mesmo toFixed, vírgula pt-BR

const emptyPrevItemForm: PrevItemFormState = { produtoId: "", quantidade: "", maquinasPorEtapa: {} };

export default function PrevisaoSemanalPage() {
  const router = useRouter();
  const [tema, setTema] = useTema();
  const cores = THEMES[tema];
  const [modoPrivado, setModoPrivado] = useState(false);
  function toggleModoPrivado() {
    const next = !modoPrivado;
    setModoPrivadoAtivo(next);
    setModoPrivado(next);
  }
  const shell = useSidebarState("previsao");

  const auth = useAuthSession();
  // periodos/diasUteis/diasUteisSemana são cadastro-base — vêm do Supabase,
  // mesma fonte usada em /produtos, /maquinas, /custo-hora, /capacidade.
  const cadastrosBase = useCadastrosBase(auth.autenticado);
  const { periodos, diasUteis, diasUteisSemana } = cadastrosBase;
  // Ordem exigida: auth -> cadastros-base -> funcionários -> máquinas -> produtos -> previsões -> custos.
  const funcionariosHook = useFuncionarios(auth.autenticado && !cadastrosBase.loading);
  const { funcionarios } = funcionariosHook;
  // Elenco da equipe produtiva: view de elegibilidade (id/nome/ativo, sem
  // salário) — funciona para qualquer usuário ativo com acesso à Previsão,
  // diferente de `funcionarios` (atrás da permissão de Funcionários/Custo).
  const elegiveisHook = useFuncionariosElegibilidade(auth.autenticado && !cadastrosBase.loading);
  const operacoesIdHook = useOperacoesComId(auth.autenticado && !cadastrosBase.loading);
  const maquinasHook = useMaquinas(auth.autenticado && !cadastrosBase.loading && !funcionariosHook.loading);
  const { maquinas } = maquinasHook;
  const produtosHook = useProdutos(auth.autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading);
  const { produtos } = produtosHook;
  const guardaProdutos = useGuardaProdutos(!!auth.autenticado && !produtosHook.loading);
  const modelosCanonicos = useModelosCanonicos(!!auth.autenticado && !produtosHook.loading); // [] antes do cutover/backfill: nada muda
  const fotosProdutos = useImagensProdutos(!!auth.autenticado && !produtosHook.loading).urls; // foto de cada produto nos itens (sem foto: quadro neutro)
  const modelosRotas = useModelosRotasAlternativas(!!auth.autenticado && !produtosHook.loading); // vigentes (planejamento OU cutover): decidem os indicadores consultivos
  const previsoesHook = usePrevisoes(
    auth.autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading && !produtosHook.loading
  );
  const { previsoes } = previsoesHook;
  const custosHook = useCustos(
    auth.autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading && !produtosHook.loading && !previsoesHook.loading
  );
  const { fixedCosts } = custosHook;

  // ---- derivações compartilhadas com o resto do app (mesmas fórmulas, ver Fase 1) ----
  const periodosComDuracao = useMemo(() => calcularPeriodosComDuracao(periodos), [periodos]);
  const periodosValidos = useMemo(() => filtrarPeriodosValidos(periodosComDuracao), [periodosComDuracao]);
  const horasPorDiaCalc = useMemo(() => calcularHorasPorDia(periodosValidos), [periodosValidos]);
  const duracaoMediaPeriodo = calcularDuracaoMediaPeriodo(periodosValidos, horasPorDiaCalc);

  const funcionariosAtivos = useMemo(() => funcionarios.filter((f) => f.ativo), [funcionarios]);
  const totalFixo = useMemo(() => calcularTotalFixoAtivo(fixedCosts), [fixedCosts]);
  const { custoHoraPorOperacao, custoHoraEmpresa } = useMemo(
    () => calcularCustoHoraEOperacoes(funcionarios, fixedCosts, horasPorDiaCalc, diasUteis),
    [funcionarios, fixedCosts, horasPorDiaCalc, diasUteis]
  );
  const getLucroHora = (produto: Produto) => calcularMargemProduto(produto, custoHoraPorOperacao, custoHoraEmpresa, periodosComDuracao).lucroHora;
  // Segurança 04/12 (sec/v15-ajustes, integrada na rc2): sem Financeiro + Custo por hora o custo chega incompleto (RLS): a
  // sugestão de setup não ordena por "lucro/hora" (seria receita/hora rotulada de lucro) e a meta de faturamento (custos) fica
  // oculta. Quem vê: sem mudança.
  const verMargem = podeVerCustoEMargem(auth.usuarioLogado);
  const prioridadeSetup = verMargem ? getLucroHora : prioridadeNeutra;

  // ---- semana em foco ----
  const [semanaAtual, setSemanaAtual] = useState(() => toISODate(mondayOf(new Date())));
  const semanaAtualRec = useMemo(() => selecionarSemana(previsoes, semanaAtual), [previsoes, semanaAtual]);
  const resumoSemana = useMemo(() => calcularResumoSemana(semanaAtualRec), [semanaAtualRec]);

  // ---- dias produtivos e equipe produtiva DESTA semana ----
  // A capacidade usa a MESMA função central de sempre (horasPorDia × dias),
  // só que com os dias marcados nesta semana em vez do padrão global.
  const diasSemana = useMemo(() => diasDaSemana(semanaAtual), [semanaAtual]);
  const diasProdutivos = useMemo(
    () => resolverDiasProdutivos(semanaAtualRec, toNumber(diasUteisSemana)),
    [semanaAtualRec, diasUteisSemana]
  );
  const horasPorMaquinaSemana = calcularHorasPorMaquinaSemana(horasPorDiaCalc, diasProdutivos.length);
  const equipeProdutiva = useMemo(
    () => resolverEquipeProdutiva(semanaAtualRec, elegiveisHook.funcionarios),
    [semanaAtualRec, elegiveisHook.funcionarios]
  );
  const equipeProdutivaCount = equipeProdutiva.filter((m) => m.produtivo).length;
  const nomePorFuncionarioId = useMemo(() => new Map(elegiveisHook.funcionarios.map((f) => [f.id, f.nome])), [elegiveisHook.funcionarios]);
  const funcionariosInativos = useMemo(() => new Set(elegiveisHook.funcionarios.filter((f) => !f.ativo).map((f) => f.id)), [elegiveisHook.funcionarios]);
  const operacaoCadastroPorId = useMemo(() => new Map<string, string | null>(elegiveisHook.funcionarios.map((f) => [f.id, f.operacaoId])), [elegiveisHook.funcionarios]);
  const [salvandoConfigSemana, setSalvandoConfigSemana] = useState(false);

  // ---- METODOLOGIA POR SEMANA (vigencia.ts): semanas < APONTADO_REAL_PROGRESSO_DESDE usam o REALIZADO MANUAL (histórico preservado, nunca recalculado);
  // a partir dela o andamento é o APONTADO REAL. Nunca depende de "semana atual". O Histórico escolhe a metodologia linha a linha, pela própria semana,
  // e só consulta apontado real das semanas em vigência. ----
  const metodologia = metodologiaDaSemana(semanaAtual);
  const semanasHistorico = useMemo(() => previsoes.filter((p) => p.itens.length > 0 && metodologiaDaSemana(p.semanaInicio) === "apontado_real").map((p) => p.semanaInicio), [previsoes]);
  const { mapas: apontadoHistorico, falhas: falhasHistorico } = useApontadoRealSemanas(!!auth.autenticado, semanasHistorico);
  const historicoSemanas = useMemo(() => calcularHistoricoSemanal(previsoes, apontadoHistorico), [previsoes, apontadoHistorico]);

  // Realizado manual da semana (metodologia histórica): Itens realizados da própria Previsão, somados por produto_id.
  const realizadoPorProduto = useMemo(() => {
    const mapa = new Map<string, number>();
    (semanaAtualRec.itensRealizados || []).forEach((it) => {
      mapa.set(it.produtoId, (mapa.get(it.produtoId) || 0) + it.quantidade);
    });
    return mapa;
  }, [semanaAtualRec.itensRealizados]);

  // Semana sem snapshot: ao gravar pela primeira vez, persiste junto o que a
  // tela está mostrando (dias + equipe padrão), pra o histórico ficar
  // exatamente como o usuário viu.
  function upsertSemana(campos: Partial<Previsao>) {
    const extras: Partial<Previsao> = {};
    if (semanaAtualRec.diasProdutivos === undefined && campos.diasProdutivos === undefined) extras.diasProdutivos = diasProdutivos;
    if (!(semanaAtualRec.equipeSemana || []).length && campos.equipeSemana === undefined && equipeProdutiva.length > 0) extras.equipeSemana = equipeProdutiva;
    return previsoesHook.upsertSemana(semanaAtual, { ...campos, ...extras });
  }

  async function salvarConfigSemana(campos: Pick<Partial<Previsao>, "diasProdutivos" | "equipeSemana">) {
    if (salvandoConfigSemana) return;
    setSalvandoConfigSemana(true);
    try {
      await upsertSemana(campos);
    } finally {
      setSalvandoConfigSemana(false);
    }
  }

  // ---- modo simulação ----
  const [modoSimulacao, setModoSimulacao] = useState(false);
  const [itensSimulados, setItensSimulados] = useState<PrevisaoItem[] | null>(null);
  const itensParaAnalise = modoSimulacao && itensSimulados ? itensSimulados : semanaAtualRec.itens;

  // ---- análise de capacidade (mesmas funções puras testadas no Checkpoint 1/1.5) ----
  // PRODUTO COM ROTAS ALTERNATIVAS (Conector 3/4 único): estes cálculos assumem roteiro LINEAR por ordem (carga da quantidade em TODAS as etapas) e dariam números errados.
  // Semana com esse produto => indicador indisponível (sentinela), nunca número. Sem esse produto: exatamente as funções de sempre.
  const idsProdutosDosItens = useMemo(() => itensParaAnalise.map((it) => it.produtoId), [itensParaAnalise]);
  const semanaComRotasAlt = useMemo(() => algumProdutoComRotasAlternativas(idsProdutosDosItens, modelosRotas), [idsProdutosDosItens, modelosRotas]);
  const analiseCapacidadeSemana = useMemo(
    () => indicadorOuIndisponivel(idsProdutosDosItens, modelosRotas, () => calcularAnaliseCapacidadeSemanal(itensParaAnalise, produtos, maquinas, periodosComDuracao, horasPorMaquinaSemana)),
    [idsProdutosDosItens, modelosRotas, itensParaAnalise, produtos, maquinas, periodosComDuracao, horasPorMaquinaSemana]
  );
  const capacidadeMaximaSemana = useMemo(
    () => indicadorOuIndisponivel(idsProdutosDosItens, modelosRotas, () => calcularCapacidadeMaximaSemana(itensParaAnalise, produtos, maquinas, periodosComDuracao, horasPorMaquinaSemana)),
    [idsProdutosDosItens, modelosRotas, itensParaAnalise, produtos, maquinas, periodosComDuracao, horasPorMaquinaSemana]
  );
  const resultadosCapacidade = ehIndisponivel(capacidadeMaximaSemana) ? [] : capacidadeMaximaSemana.resultadosPorItem;

  // ---- consolidação por produto: Previsto / Possível / Apontado real / Falta / % ----
  // O andamento NÃO recalcula atingibilidade — analiseCapacidadeSemana acima já foi calculada só com itensParaAnalise (planejamento × capacidade).
  // APONTADO REAL: apontamentos da Produção Real, última etapa válida do roteiro; uma chamada por semana, atualizada sozinha.
  const apontadoRealHook = useApontadoRealSemana(!!auth.autenticado, semanaAtual);
  const produtosProgramados = useMemo(
    () => comPossivelIndisponivel(calcularProdutosProgramados(itensParaAnalise, resultadosCapacidade, apontadoRealHook.mapa), semanaComRotasAlt ? new Set(idsProdutosDosItens) : new Set<string>()),
    [itensParaAnalise, resultadosCapacidade, apontadoRealHook.mapa, semanaComRotasAlt, idsProdutosDosItens]
  );
  const nomePorProdutoId = useMemo(() => new Map(produtos.map((pr) => [pr.id, pr.nome])), [produtos]);
  const produtosNaoPrevistos = useMemo(
    () => calcularProdutosNaoPrevistos(itensParaAnalise, apontadoRealHook.mapa, nomePorProdutoId),
    [itensParaAnalise, apontadoRealHook.mapa, nomePorProdutoId]
  );
  const resumoProgramacaoPecas = useMemo(() => calcularResumoProgramacaoPecas(produtosProgramados), [produtosProgramados]);
  // R$ da semana REAL (nunca a simulação): apontado real × preço CONGELADO nos itens da Previsão
  const resumoFinanceiroSemana = useMemo(
    () => calcularResumoProgramacaoPecas(calcularProdutosProgramados(semanaAtualRec.itens, [], apontadoRealHook.mapa)),
    [semanaAtualRec.itens, apontadoRealHook.mapa]
  );
  // metodologia histórica (semanas < vigência): cálculo anterior à feature, inalterado
  const produtosProgramadosLegado = useMemo(
    () => calcularProdutosProgramadosLegado(itensParaAnalise, resultadosCapacidade, realizadoPorProduto, apontadoRealHook.mapa),
    [itensParaAnalise, resultadosCapacidade, realizadoPorProduto, apontadoRealHook.mapa]
  );
  const produtosNaoPrevistosLegado = useMemo(
    () => calcularProdutosNaoPrevistosLegado(itensParaAnalise, semanaAtualRec.itensRealizados || []),
    [itensParaAnalise, semanaAtualRec.itensRealizados]
  );
  const resumoProgramacaoPecasLegado = useMemo(() => calcularResumoProgramacaoPecasLegado(produtosProgramadosLegado), [produtosProgramadosLegado]);
  const observacoesSetup = useMemo(
    () => (ehIndisponivel(analiseCapacidadeSemana) ? [] : calcularObservacoesSetup(analiseCapacidadeSemana, produtos, prioridadeSetup)),
    [verMargem, analiseCapacidadeSemana, produtos, custoHoraPorOperacao, custoHoraEmpresa, periodosComDuracao]
  );
  // ---- V15 (integração 03/12, SÓ apresentação; motores, hooks e consultas intactos) ----
  // verPrecoTela: o perfil pode ver preço E nenhum produto/item da semana veio com preço oculto. Sem isso, os R$ derivados
  // do preço (simulação, Resultado da semana, colunas R$ do Histórico) ficam AUSENTES com o aviso — nunca "R$ 0,00" — e a
  // observação de setup não cita "maior lucro/hora" (o motor ordena com preço 0 ou, sem Financeiro, com custo 0; o texto é que some).
  // verMargem (declarado acima; Fase 9 rc2, sec/v15-ajustes integrada): podeVerCustoEMargem = admin ou Financeiro + Custo por
  // hora. A Meta de faturamento usa custos; sem a permissão a RLS devolve custos incompletos e a tela mostraria "R$ 0,00/mês"
  // => bloco com o aviso. Também tira "(maior lucro/hora)" da tela e do PDF (prioridade neutra).
  const verPrecoTela = podeVerPrecoVenda(auth.usuarioLogado) && !algumPrecoOculto(produtos) && !algumPrecoOculto(semanaAtualRec.itens);
  const observacoesSetupTela = useMemo(
    () => (verPrecoTela && verMargem ? observacoesSetup : observacoesSetup.map((o) => ({ ...o, ordenados: o.ordenados.map((p) => ({ ...p, lucroHora: -Infinity })) }))),
    [observacoesSetup, verPrecoTela, verMargem]
  );

  // ---- meta de faturamento ----
  const [margemDesejada, setMargemDesejada] = useState("20");
  const totalCustoFuncionariosAtivos = useMemo(
    () => calcularTotalCustoFuncionariosAtivos(funcionariosAtivos),
    [funcionariosAtivos]
  );
  const custoTotalMensalAtual = totalFixo + totalCustoFuncionariosAtivos;
  const { metaInvalida, faturamentoMensalNecessario, faturamentoSemanalNecessario, lucroMeta } = useMemo(
    () => calcularMetaFaturamento(custoTotalMensalAtual, toNumber(margemDesejada)),
    [custoTotalMensalAtual, margemDesejada]
  );
  const previstoSemanaHoje = resumoSemana.valorPrevisto; // usado pro card "Meta semanal" (semana em foco == semana de hoje na maior parte do uso)
  const metaSemanalUsaPrevisto = previstoSemanaHoje > 0;
  const metaSemanalFinal = metaSemanalUsaPrevisto ? previstoSemanaHoje : faturamentoSemanalNecessario;

  // ---- item previsto: formulário ----
  const [showPrevItemForm, setShowPrevItemForm] = useState(false);
  const [editingPrevItemId, setEditingPrevItemId] = useState<string | null>(null);
  const [prevItemForm, setPrevItemForm] = useState<PrevItemFormState>(emptyPrevItemForm);
  // Fase 9 (G1): item previsto aguardando confirmação de exclusão (a exclusão em si é a mesma de antes).
  const [prevItemAExcluir, setPrevItemAExcluir] = useState<PrevisaoItem | null>(null);
  const [salvandoPrevItem, setSalvandoPrevItem] = useState(false);

  function resetPrevItemForm() {
    setPrevItemForm(emptyPrevItemForm);
    setEditingPrevItemId(null);
    setShowPrevItemForm(false);
  }
  function selecionarProdutoPrevItem(produtoId: string) {
    const produto = produtos.find((p) => p.id === produtoId);
    const sugestao: Record<string, string[]> = {};
    (produto?.roteiro || []).forEach((e) => { sugestao[e.id] = e.maquinasIds || []; });
    setPrevItemForm({ ...prevItemForm, produtoId, maquinasPorEtapa: sugestao });
  }
  function toggleMaquinaPrevItem(etapaId: string, maquinaId: string) {
    const atuais = prevItemForm.maquinasPorEtapa[etapaId] || [];
    const novas = atuais.includes(maquinaId) ? atuais.filter((id) => id !== maquinaId) : [...atuais, maquinaId];
    setPrevItemForm({ ...prevItemForm, maquinasPorEtapa: { ...prevItemForm.maquinasPorEtapa, [etapaId]: novas } });
  }
  async function submitPrevItem() {
    if (salvandoPrevItem) return;
    if (!prevItemForm.produtoId || !prevItemForm.quantidade) return;
    const produto = produtos.find((p) => p.id === prevItemForm.produtoId);
    if (!produto) return;
    setSalvandoPrevItem(true);
    try {
      const quantidadeNum = toNumber(prevItemForm.quantidade);
      const item: PrevisaoItem = {
        id: editingPrevItemId || uid(), produtoId: produto.id, produtoNome: produto.nome, valorUnitario: produto.valorUnitario,
        quantidade: quantidadeNum, maquinasPorEtapa: prevItemForm.maquinasPorEtapa,
        ...(produto.precoOculto ? { precoOculto: true as const } : {}), // V15: nunca salvar 0 no lugar do preço
      };
      const novosItens = editingPrevItemId
        ? semanaAtualRec.itens.map((it) => (it.id === editingPrevItemId ? item : it))
        : [...semanaAtualRec.itens, item];
      const ok = await upsertSemana({ itens: novosItens });
      if (ok) resetPrevItemForm();
    } finally {
      setSalvandoPrevItem(false);
    }
  }
  function editPrevItem(it: PrevisaoItem) {
    setPrevItemForm({ produtoId: it.produtoId, quantidade: String(it.quantidade), maquinasPorEtapa: it.maquinasPorEtapa || {} });
    setEditingPrevItemId(it.id);
    setShowPrevItemForm(true);
  }
  // Produto único (Conector 3/4, Conector 1"…): semana de planejamento/cutover com itens dos legados -> UM botão EXPLÍCITO por produto que soma só os legados DELE (nunca automático).
  // Sem planejamento/legados não há oferta e nada aparece.
  const ofertasUnificarSemana = useMemo(
    () => ofertasUnificar(semanaAtualRec.itens, guardaProdutos, semanaAtual),
    [semanaAtualRec.itens, guardaProdutos, semanaAtual]
  );
  async function unificarConector(produtoCanonicoId?: string): Promise<string | null> {
    const { data: prev, error: e1 } = await supabase.from("previsoes").select("id").eq("semana_inicio", semanaAtual).maybeSingle();
    if (e1 || !prev) return "Não foi possível localizar a Previsão desta semana.";
    const { error } = await supabase.rpc("produto_unico_unificar_previsao", produtoCanonicoId ? { p_previsao: prev.id, p_produto: produtoCanonicoId } : { p_previsao: prev.id });
    if (error) return mensagemErroUnificar(error.message || "");
    window.location.reload(); // recarrega a Previsão com o item único (o recálculo da Escala já foi enfileirado pelo banco)
    return null;
  }
  // ENCERRAR PRODUTO NA SEMANA: guarda a META ORIGINAL e zera a demanda restante (o motor deixa de programar). A produção real já feita continua contando.
  async function encerrarProdutoDaSemana(it: PrevisaoItem) {
    const ok = window.confirm(`Encerrar ${it.produtoNome} nesta semana?\n\nA meta original (${it.quantidade.toLocaleString("pt-BR")}) fica guardada, o que já foi produzido continua contando e o restante deixa de ser programado (não vira falta).`);
    if (!ok) return;
    const motivo = window.prompt("Motivo do encerramento (opcional):") ?? "";
    await previsoesHook.encerrarProduto(semanaAtual, it.produtoId, motivo.trim() || null);
  }

  async function deletePrevItem(id: string) {
    return upsertSemana({ itens: semanaAtualRec.itens.filter((it) => it.id !== id) });
  }
  function pedirExclusaoPrevItem(id: string) {
    const item = semanaAtualRec.itens.find((it) => it.id === id);
    if (item) setPrevItemAExcluir(item);
  }

  // ---- carga adicional (camada separada do previsto) ----
  // Só grava `quantidadeAdicional`; o previsto (`quantidade`) segue exatamente como estava.
  // Modo WIP: `porEtapaPorItemId` traz o adicional de CADA etapa (acabado = última; o resto é estoque intermediário).
  async function salvarAdicional(porItemId: Record<string, number>, porEtapaPorItemId?: Record<string, Record<string, number>>): Promise<boolean> {
    const itens = semanaAtualRec.itens.map((it) => ({
      ...it,
      quantidadeAdicional: porItemId[it.id] ?? it.quantidadeAdicional ?? 0,
      ...(porEtapaPorItemId && porEtapaPorItemId[it.id] ? { adicionalPorEtapa: porEtapaPorItemId[it.id] } : {}),
    }));
    return upsertSemana({ itens });
  }

  // ---- ajuste automático pra capacidade ----
  const [showAjustarModal, setShowAjustarModal] = useState(false);
  async function aplicarAjusteCapacidade() {
    if (ehIndisponivel(capacidadeMaximaSemana)) { setShowAjustarModal(false); return; } // produto com rotas alternativas: NUNCA reduz a Previsão por capacidade linear
    const base = modoSimulacao && itensSimulados ? itensSimulados : semanaAtualRec.itens;
    const itensAjustados = base.map((it) => {
      const resultado = resultadosCapacidade.find((r) => r.itemId === it.id);
      if (!resultado) return it;
      return { ...it, quantidade: resultado.maximoPossivel };
    });
    if (modoSimulacao) setItensSimulados(itensAjustados);
    else await upsertSemana({ itens: itensAjustados });
    setShowAjustarModal(false);
  }

  // ---- refino de ergonomia (Fase 5b) — SÓ apresentação ----
  // Atalho "Novo item" na faixa: abre o MESMO formulário de Itens previstos (mesmo estado `showPrevItemForm`); o botão da lista continua.
  // Aparece quando a lista também ofereceria o botão (há produto ativo) e fora da simulação (lá o único CTA verde é "Aplicar simulação").
  const podeNovoItemCabecalho = !modoSimulacao && temPermissao(auth.usuarioLogado, "previsao") && produtos.some((p) => p.ativo);
  function abrirNovoItemPeloCabecalho() {
    if (!showPrevItemForm) setShowPrevItemForm(true);
    requestAnimationFrame(() => document.getElementById("pxpv-itens-previstos")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  // Status da programação espelhado na faixa: os MESMOS campos que o bloco StatusProgramacao já mostra recolhido
  // (atingivel, gargalos, maquinaMaisCarregada), com o mesmo arredondamento (toFixed(0)). Indisponível nunca vira número.
  const statusIndisponivel = ehIndisponivel(analiseCapacidadeSemana) || ehIndisponivel(capacidadeMaximaSemana);
  const statusCabecalho = semanaAtualRec.itens.length === 0 ? null : statusIndisponivel || ehIndisponivel(analiseCapacidadeSemana) ? (
    <a href="#pxpv-status" className="pxpv-kpi pxpv-kpi--status" data-dominio="capacidade" data-estado="indisponivel" data-pv-novo>
      <span className="pxpv-kpi__tag">Status da programação</span>
      <span className="pxpv-kpi__status">Status indisponível</span>
      <span className="pxpv-kpi__sub">Produto com rotas alternativas: a análise linear não é calculada (nunca vira zero).</span>
    </a>
  ) : (
    <a href="#pxpv-status" className="pxpv-kpi pxpv-kpi--status" data-dominio="capacidade" data-estado={analiseCapacidadeSemana.atingivel ? "ok" : "alerta"} data-pv-novo>
      <span className="pxpv-kpi__tag">Status da programação</span>
      <span className="pxpv-kpi__status">
        {analiseCapacidadeSemana.atingivel ? "Previsão atingível" : "Previsão não atingível"}
        {!analiseCapacidadeSemana.atingivel && analiseCapacidadeSemana.gargalos.length > 0 && ` · ${analiseCapacidadeSemana.gargalos.length} gargalo${analiseCapacidadeSemana.gargalos.length > 1 ? "s" : ""}`}
        {modoSimulacao && <span className="stx-simulacao-tag">simulado</span>}
      </span>
      <span className="pxpv-kpi__sub">
        {analiseCapacidadeSemana.atingivel
          ? (analiseCapacidadeSemana.maquinaMaisCarregada ? `Máquina mais carregada: ${analiseCapacidadeSemana.maquinaMaisCarregada.nome} — ${analiseCapacidadeSemana.maquinaMaisCarregada.pct.toFixed(0)}%.` : "Marca as máquinas de cada item pra essa análise aparecer.")
          : `Principal gargalo: ${analiseCapacidadeSemana.gargalos[0]?.nome} — ${analiseCapacidadeSemana.gargalos[0]?.pct.toFixed(0)}%.`}
      </span>
    </a>
  );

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

  if (cadastrosBase.loading || funcionariosHook.loading || elegiveisHook.loading || operacoesIdHook.loading || maquinasHook.loading || produtosHook.loading || previsoesHook.loading || custosHook.loading || auth.restaurandoSessao || !auth.autenticado) {
    return (
      <div className="stx-root">
        <GlobalStyles cores={cores} />
        <LoginScreen
          loading={auth.restaurandoSessao || (auth.autenticado && (cadastrosBase.loading || funcionariosHook.loading || elegiveisHook.loading || operacoesIdHook.loading || maquinasHook.loading || produtosHook.loading || previsoesHook.loading || custosHook.loading))}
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

  if (!temPermissao(auth.usuarioLogado, "previsao")) {
    return (
      <div className="stx-root">
        <GlobalStyles cores={cores} />
        <div className="stx-layout">
          <Sidebar
            tema={tema}
            abaAtiva="previsao"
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
          abaAtiva="previsao"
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
            abaAtiva="previsao"
            onAbrirMenu={shell.abrirGaveta}
          />
          {/* Precision UI (Fase 5): só o conteúdo da Previsão fica no escopo do design system; o tema é o mesmo do app.
              Tudo abaixo é APRESENTAÇÃO: os valores, handlers e componentes filhos são exatamente os de antes, só reagrupados
              em três domínios — Programação, Capacidade e Andamento. `data-pv` marca cada bloco (testes ANTES × DEPOIS);
              `data-pv-novo` marca os textos que só existem na apresentação nova (títulos e descrições dos domínios). */}
          <PrecisionRoot theme={tema} fontClassName={archivo.variable} className="pxpv-root">
          <div className="pxpv-page">
          {[cadastrosBase.erro, funcionariosHook.erro, elegiveisHook.erro, operacoesIdHook.erro, maquinasHook.erro, produtosHook.erro, previsoesHook.erro, custosHook.erro].some(Boolean) && (
            <div className="pxpv-erros" data-pv="erros">
              {cadastrosBase.erro && <p className="stx-save-error" role="alert">{cadastrosBase.erro}</p>}
              {funcionariosHook.erro && <p className="stx-save-error" role="alert">{funcionariosHook.erro}</p>}
              {elegiveisHook.erro && <p className="stx-save-error" role="alert">{elegiveisHook.erro}</p>}
              {operacoesIdHook.erro && <p className="stx-save-error" role="alert">{operacoesIdHook.erro}</p>}
              {maquinasHook.erro && <p className="stx-save-error" role="alert">{maquinasHook.erro}</p>}
              {produtosHook.erro && <p className="stx-save-error" role="alert">{produtosHook.erro}</p>}
              {previsoesHook.erro && <p className="stx-save-error" role="alert">{previsoesHook.erro}</p>}
              {custosHook.erro && <p className="stx-save-error" role="alert">{custosHook.erro}</p>}
            </div>
          )}

          {/* ---------- FAIXA DA SEMANA (refino Fase 5b): cabeçalho + painel numa faixa única ----------
              Cabeçalho (semana, estado gravado/simulação, ações) e o painel (Previsto · Possível · Apontado real · Falta · % · status)
              ficam juntos no topo. Os valores são OS MESMOS de antes (nenhum indicador novo, nada recalculado): o % em destaque é
              o mesmo `concluidoPct` da legenda e o status é o mesmo `analiseCapacidadeSemana` do bloco Status da programação. */}
          <div className={`pxpv-faixa${modoSimulacao ? " pxpv-faixa--sim" : ""}`}>
          <div className="pxpv-cab" data-pv="cabecalho">
            <PageHeader
              title="Previsão semanal"
              extra={
                <div className="pxpv-cab__semana">
                  <WeekSelector
                    className="pxpv-semana"
                    label={<span className="stx-prev-week-label">{weekLabel(semanaAtual)}</span>}
                    onPrevious={() => setSemanaAtual(shiftWeek(semanaAtual, -1))}
                    onNext={() => setSemanaAtual(shiftWeek(semanaAtual, 1))}
                  />
                  {semanaAtualRec.itens.length > 0 && (
                    <span className={`pxpv-estado${modoSimulacao ? " pxpv-estado--sim" : ""}`} data-pv-novo role="status">
                      {modoSimulacao ? <><FlaskConical size={14} aria-hidden="true" />Simulação · não gravada</> : <><Database size={14} aria-hidden="true" />Dados gravados</>}
                    </span>
                  )}
                </div>
              }
              actions={(semanaAtualRec.itens.length > 0 || podeNovoItemCabecalho) ? (
                <div className="pxpv-acoes">
                  {semanaAtualRec.itens.length > 0 && (!modoSimulacao ? (
                    <Button variant="secondary" icon={<FlaskConical size={16} aria-hidden="true" />} onClick={() => { setItensSimulados(semanaAtualRec.itens.map((it) => ({ ...it }))); setModoSimulacao(true); }}>Modo simulação</Button>
                  ) : (
                    <>
                      <Button variant="secondary" onClick={() => { setModoSimulacao(false); setItensSimulados(null); }}>Sair sem aplicar</Button>
                      <Button variant="primary" onClick={async () => { await upsertSemana({ itens: itensSimulados! }); setModoSimulacao(false); setItensSimulados(null); }}>Aplicar simulação</Button>
                    </>
                  ))}
                  {semanaAtualRec.itens.length > 0 && (
                  <div className="pxpv-pdf">
                    <Button variant="secondary" icon={<FileDown size={16} aria-hidden="true" />} onClick={() => baixarProgramacaoSemanaPDF({
                      semanaAtual, semanaAtualRec, produtos, maquinas, periodosComDuracao, horasPorMaquinaSemana,
                      duracaoMediaPeriodo, diasProdutivosSemana: diasProdutivos.length, equipeProdutivaCount, getLucroHora: prioridadeSetup, modelosRotas, mostrarLucroHora: verMargem,
                    })}>Exportar PDF</Button>
                    <p className="pxpv-pdf__dica">Cmd/Ctrl+P → Salvar como PDF</p>
                  </div>
                  )}
                  {podeNovoItemCabecalho && (
                    // atalho para o MESMO formulário de Itens previstos (mesmo setShowPrevItemForm); o botão "+ Novo item" da lista continua lá
                    <span data-pv-novo className="pxpv-novo">
                      <Button variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={abrirNovoItemPeloCabecalho}>Novo item</Button>
                    </span>
                  )}
                </div>
              ) : undefined}
            />
          </div>

          {metodologia === "legado" && produtosProgramadosLegado.length > 0 && (
            <section className="pxpv-painel" data-pv="painel" aria-label="Painel da semana">
              <div className="pxpv-kpis">
                <div className="pxpv-kpi" data-dominio="programacao">
                  <p className="pxpv-kpi__tag" data-pv-novo>Programação{modoSimulacao && <span className="pxpv-kpi__sim">simulado</span>}</p>
                  <div className="pxpv-leitura">
                    <p className="pxpv-leitura__l">Previsto</p>
                    <p className="pxpv-leitura__v">{formatQtd(resumoProgramacaoPecasLegado.totalPrevisto)}</p>
                  </div>
                </div>
                <div className="pxpv-kpi" data-dominio="capacidade">
                  <p className="pxpv-kpi__tag" data-pv-novo>Capacidade{modoSimulacao && <span className="pxpv-kpi__sim">simulado</span>}</p>
                  <div className="pxpv-leitura">
                    <p className="pxpv-leitura__l">Possível</p>
                    <p className="pxpv-leitura__v">{formatQtd(resumoProgramacaoPecasLegado.totalPossivel)}</p>
                  </div>
                </div>
                <div className="pxpv-kpi" data-dominio="andamento">
                  <p className="pxpv-kpi__tag" data-pv-novo>Andamento</p>
                  <div className="pxpv-leitura">
                    <p className="pxpv-leitura__l">Realizado</p>
                    <p className="pxpv-leitura__v pxpv-leitura__v--real">{formatQtd(resumoProgramacaoPecasLegado.totalRealizado)}</p>
                  </div>
                </div>
                <div className="pxpv-kpi" data-dominio="andamento">
                  <p className={`pxpv-kpi__tag${modoSimulacao ? "" : " pxpv-kpi__tag--vazia"}`} aria-hidden={modoSimulacao ? undefined : true} data-pv-novo>{modoSimulacao ? <span className="pxpv-kpi__sim">simulado</span> : <>&nbsp;</>}</p>
                  <div className="pxpv-leitura">
                    <p className="pxpv-leitura__l">Falta</p>
                    <p className={`pxpv-leitura__v${resumoProgramacaoPecasLegado.totalFalta > 0 ? " pxpv-leitura__v--falta" : ""}`}>{formatQtd(resumoProgramacaoPecasLegado.totalFalta)}</p>
                  </div>
                </div>
                <div className="pxpv-kpi pxpv-kpi--pct" data-dominio="andamento" data-pv-novo>
                  <p className="pxpv-kpi__pct">{resumoProgramacaoPecasLegado.concluidoPct === null ? "N/A" : `${resumoProgramacaoPecasLegado.concluidoPct.toFixed(0)}%`}</p>
                  <p className="pxpv-kpi__pct-l">concluído da previsão em peças{modoSimulacao && <span className="pxpv-kpi__sim">simulado</span>}</p>
                  <CapacityMeter percent={resumoProgramacaoPecasLegado.concluidoPct} tone="positive" overflow="aboveForecast" label="Concluído da previsão em peças" valueText={resumoProgramacaoPecasLegado.concluidoPct === null ? "N/A" : `${resumoProgramacaoPecasLegado.concluidoPct.toFixed(0)}%`} showValue={false} showScale />
                </div>
                {statusCabecalho}
              </div>
              <p className="pxpv-painel__legenda">
                <b>{resumoProgramacaoPecasLegado.concluidoPct === null ? "N/A" : `${resumoProgramacaoPecasLegado.concluidoPct.toFixed(0)}%`}</b> concluído da previsão em peças — soma simples entre produtos, indicador de acompanhamento, não de capacidade fabril.
              </p>
            </section>
          )}

          {metodologia === "apontado_real" && produtosProgramados.length > 0 && (
            <section className="pxpv-painel" data-pv="painel" aria-label="Painel da semana">
              <div className="pxpv-kpis">
                <div className="pxpv-kpi" data-dominio="programacao">
                  <p className="pxpv-kpi__tag" data-pv-novo>Programação{modoSimulacao && <span className="pxpv-kpi__sim">simulado</span>}</p>
                  <div className="pxpv-leitura">
                    <p className="pxpv-leitura__l">Previsto</p>
                    <p className="pxpv-leitura__v">{formatQtd(resumoProgramacaoPecas.totalPrevisto)}</p>
                  </div>
                </div>
                <div className="pxpv-kpi" data-dominio="capacidade">
                  <p className="pxpv-kpi__tag" data-pv-novo>Capacidade{modoSimulacao && <span className="pxpv-kpi__sim">simulado</span>}</p>
                  <div className="pxpv-leitura">
                    <p className="pxpv-leitura__l">Possível</p>
                    <p className="pxpv-leitura__v">{resumoProgramacaoPecas.totalPossivel === null ? "—" : formatQtd(resumoProgramacaoPecas.totalPossivel)}</p>
                    {resumoProgramacaoPecas.totalPossivel === null && <p className="pxpv-leitura__na" data-pv-novo>estimativa indisponível</p>}
                  </div>
                </div>
                <div className="pxpv-kpi" data-dominio="andamento">
                  <p className="pxpv-kpi__tag" data-pv-novo>Andamento</p>
                  <div className="pxpv-leitura">
                    <p className="pxpv-leitura__l">Apontado real</p>
                    <p className="pxpv-leitura__v pxpv-leitura__v--real">{resumoProgramacaoPecas.totalApontadoReal === null ? "—" : formatQtd(resumoProgramacaoPecas.totalApontadoReal)}</p>
                  </div>
                </div>
                <div className="pxpv-kpi" data-dominio="andamento">
                  <p className={`pxpv-kpi__tag${modoSimulacao ? "" : " pxpv-kpi__tag--vazia"}`} aria-hidden={modoSimulacao ? undefined : true} data-pv-novo>{modoSimulacao ? <span className="pxpv-kpi__sim">simulado</span> : <>&nbsp;</>}</p>
                  <div className="pxpv-leitura">
                    <p className="pxpv-leitura__l">Falta</p>
                    <p className={`pxpv-leitura__v${(resumoProgramacaoPecas.totalFalta ?? 0) > 0 ? " pxpv-leitura__v--falta" : ""}`}>{resumoProgramacaoPecas.totalFalta === null ? "—" : formatQtd(resumoProgramacaoPecas.totalFalta)}</p>
                  </div>
                </div>
                <div className="pxpv-kpi pxpv-kpi--pct" data-dominio="andamento" data-pv-novo>
                  <p className="pxpv-kpi__pct">{formatPct(resumoProgramacaoPecas.concluidoPct)}</p>
                  <p className="pxpv-kpi__pct-l">concluído da previsão em peças{modoSimulacao && <span className="pxpv-kpi__sim">simulado</span>}</p>
                  <CapacityMeter percent={resumoProgramacaoPecas.concluidoPct} tone="positive" overflow="aboveForecast" label="Concluído da previsão em peças" valueText={formatPct(resumoProgramacaoPecas.concluidoPct)} showValue={false} showScale />
                </div>
                {statusCabecalho}
              </div>
              {resumoProgramacaoPecas.totalPossivel === null && <IndicadorIndisponivel titulo="Possível" />}
              <p className="pxpv-painel__legenda">
                <b>{formatPct(resumoProgramacaoPecas.concluidoPct)}</b> concluído da previsão em peças (apontado real ÷ previsto operacional) — soma simples entre produtos, indicador de acompanhamento, não de capacidade fabril.{resumoProgramacaoPecas.itensEncerrados > 0 && <> Previsto = meta original; produto encerrado na semana: {resumoProgramacaoPecas.totalCancelado === null ? "—" : formatQtd(resumoProgramacaoPecas.totalCancelado)} peças canceladas não contam como falta.</>} Possível é capacidade, não andamento.
              </p>
            </section>
          )}
          </div>

          {modoSimulacao && (
            <div className="stx-simulacao-faixa pxpv-sim" data-pv="simulacao" role="region" aria-label="Modo simulação">
              <p className="stx-simulacao-titulo"><FlaskConical size={16} aria-hidden="true" className="pxpv-sim__icone" />MODO SIMULAÇÃO — nada aqui está salvo ainda</p>
              <p className="stx-simulacao-sub">Muda as quantidades abaixo pra testar cenários. Os painéis de capacidade recalculam na hora. Só grava de verdade se você clicar &quot;Aplicar simulação&quot;.</p>
              {itensSimulados && itensSimulados.length > 0 && (
                <div className="stx-simulacao-lista">
                  {itensSimulados.map((it) => (
                    <div className="stx-simulacao-item" key={it.id}>
                      <span className="stx-simulacao-item-nome">{it.produtoNome}</span>
                      <input
                        className="stx-input stx-simulacao-input"
                        type="number"
                        aria-label={`Quantidade simulada de ${it.produtoNome}`}
                        value={it.quantidade}
                        onChange={(e) => setItensSimulados((prev) => prev!.map((x) => (x.id === it.id ? { ...x, quantidade: toNumber(e.target.value) } : x)))}
                      />
                      {verPrecoTela && <span className="stx-simulacao-item-valor">{formatBRL(it.quantidade * it.valorUnitario)}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ---------- ÁREA DE TRABALHO (refino Fase 5b + tabela integrada 04/12) ----------
              Grade com três áreas: ITENS DA SEMANA (tabela integrada) · principal (Andamento: realizado manual → Capacidade: cobertura, WIP →
              Programação: dias | meta) · lateral (Capacidade: status, gargalos → Andamento: resultado, histórico).
              ≥ 1600 px: a tabela fica na coluna principal, ao lado do painel lateral; 1200–1599 px: a tabela ocupa a largura toda e as duas
              colunas vêm abaixo; < 1200 px: uma coluna. Cada bloco continua identificado pelo seu domínio; componentes, ações e dados: os mesmos. */}
          <div className="pxpv-trabalho">
          {/* ---------- ITENS DA SEMANA (tabela integrada, 04/12): uma linha por produto com Programação · Capacidade · Andamento ----------
              É a espinha da tela e cruza os três domínios (posição pela grade da área de trabalho). SÓ composição: ItensPrevistos continua
              sendo a fonte do formulário, das máquinas, da viabilidade, das fotos e das ações (editar/encerrar/excluir); ProdutosProgramados /
              Legado, das células de andamento, do total, dos avisos e do "Produzido fora da previsão". Os dois casam pelo ID do item.
              Mesmos dados e callbacks de antes (nenhum cálculo novo). */}
          <section className="pxpv-dominio pxpv-itens" data-dominio="integrada" aria-labelledby="pxpv-dom-itens">
            <header className="pxpv-dominio__cab" data-pv-novo>
              <span className="pxpv-itens__doms" aria-hidden="true">
                <span className="pxpv-dominio__n" data-n="programacao">1</span>
                <span className="pxpv-dominio__n" data-n="capacidade">2</span>
                <span className="pxpv-dominio__n" data-n="andamento">3</span>
              </span>
              <h2 id="pxpv-dom-itens" className="pxpv-dominio__t">Programação · Capacidade · Andamento</h2>
              <p id="pxpv-ti-desc" className="pxpv-dominio__d">
                Uma linha por produto: Programação (previsto, valor), Capacidade (possível, atingibilidade) e Andamento
                {metodologia === "apontado_real" ? " (apontado real da última etapa, falta, %)." : ` — semana anterior a ${APONTADO_REAL_PROGRESSO_DESDE.split("-").reverse().join("/")}: o andamento segue o realizado manual, como sempre foi.`}
              </p>
            </header>
            {ofertasUnificarSemana.map((oferta) => (
              <UnificarConectorBanner key={oferta.produtoCanonicoId ?? "unico"} oferta={oferta} onUnificar={() => unificarConector(oferta.produtoCanonicoId)} formatarQuantidade={(v) => v.toLocaleString("pt-BR")} />
            ))}
            {modoSimulacao && (
              <p className="pxpv-gravado" data-pv-novo>Simulação: Previsto, Possível, Falta e % usam as quantidades simuladas (selo SIMULADO). Valor, atingibilidade, avisos e ações continuam sendo os da Previsão gravada até &quot;Aplicar simulação&quot;.</p>
            )}
            <div id="pxpv-itens-previstos" className="pxpv-ancora">
            <TabelaIntegradaPrevisao
              modoSimulacao={modoSimulacao}
              itens={{
                loading: previsoesHook.loading,
                produtos,
                maquinas,
                periodosComDuracao,
                horasPorMaquinaSemana,
                semana: semanaAtualRec,
                showForm: showPrevItemForm,
                setShowForm: setShowPrevItemForm,
                editingId: editingPrevItemId,
                form: prevItemForm,
                onSelecionarProduto: selecionarProdutoPrevItem,
                onQuantidadeChange: (v) => setPrevItemForm({ ...prevItemForm, quantidade: v }),
                onToggleMaquina: toggleMaquinaPrevItem,
                onSubmit: submitPrevItem,
                salvando: salvandoPrevItem,
                onCancelar: resetPrevItemForm,
                onEditar: editPrevItem,
                onExcluir: pedirExclusaoPrevItem,
                onEncerrar: temPermissao(auth.usuarioLogado, "previsao") ? encerrarProdutoDaSemana : undefined,
                analise: analiseCapacidadeSemana,
                valorPrevistoSemana: resumoSemana.valorPrevisto,
                equipeProdutivaCount,
                formatBRL,
                modelosCanonicos,
                guardaProdutos,
                fotos: fotosProdutos,
              }}
              andamento={metodologia === "apontado_real" ? {
                metodologia: "apontado_real",
                produtos: produtosProgramados,
                naoPrevistos: produtosNaoPrevistos,
                resumoPecas: resumoProgramacaoPecas,
                apontadoIndisponivel: apontadoRealHook.erro,
              } : {
                metodologia: "legado",
                produtos: produtosProgramadosLegado,
                naoPrevistos: produtosNaoPrevistosLegado,
                resumoPecas: resumoProgramacaoPecasLegado,
              }}
            />
            </div>
          </section>

          <div className="pxpv-principal">
          <section className="pxpv-dominio" data-dominio="andamento" aria-labelledby="pxpv-dom-andamento">
            <header className="pxpv-dominio__cab" data-pv-novo>
              <span className="pxpv-dominio__n" aria-hidden="true">3</span>
              <h2 id="pxpv-dom-andamento" className="pxpv-dominio__t">{metodologia === "apontado_real" ? "Andamento · realizado manual" : "Andamento · itens realizados"}</h2>
              <p className="pxpv-dominio__d">{metodologia === "apontado_real" ? "Lançamento antigo, só consulta: não entra no andamento." : "Nesta semana o andamento é o realizado manual lançado aqui."}</p>
            </header>

            {metodologia === "apontado_real" ? (
              <div className="stx-panel pxpv-placa--fina">
                <Recolhivel
                  id="itens-realizados-legado"
                  titulo="Realizado manual (legado)"
                  resumo="· não conta no acompanhamento: o andamento vem do Apontado real"
                >
                  <ItensRealizados
                    loading={previsoesHook.loading}
                    produtos={produtos}
                    semana={semanaAtualRec}
                    upsertSemana={upsertSemana}
                    valorRealizadoSemana={resumoSemana.valorRealizado}
                    formatBRL={formatBRL}
                    historico={false}
                  />
                </Recolhivel>
              </div>
            ) : (
              <ItensRealizados
                loading={previsoesHook.loading}
                produtos={produtos}
                semana={semanaAtualRec}
                upsertSemana={upsertSemana}
                valorRealizadoSemana={resumoSemana.valorRealizado}
                formatBRL={formatBRL}
                historico
              />
            )}
          </section>

          <section className="pxpv-dominio" data-dominio="capacidade" aria-labelledby="pxpv-dom-capacidade-equipe">
            <header className="pxpv-dominio__cab" data-pv-novo>
              <span className="pxpv-dominio__n" aria-hidden="true">2</span>
              <h2 id="pxpv-dom-capacidade-equipe" className="pxpv-dominio__t">Capacidade · equipe e estoque</h2>
              <p className="pxpv-dominio__d">É capacidade, não andamento.</p>
            </header>
            {semanaAtualRec.itens.length > 0 && (
              <CoberturaEquipe
                semanaInicio={semanaAtual}
                itens={itensParaAnalise}
                modoSimulacao={modoSimulacao}
                salvando={salvandoConfigSemana}
                onSalvarAdicional={salvarAdicional}
                produtos={produtos}
                modelosRotas={modelosRotas}
              />
            )}
            <div className="pxpv-col--wip">
              <EstoqueIntermediario semanaInicio={semanaAtual} produtos={produtos} modelosRotas={modelosRotas} />
            </div>
          </section>
          <div className="pxpv-par">
          <section className="pxpv-dominio" data-dominio="programacao" aria-labelledby="pxpv-dom-programacao-semana">
            <header className="pxpv-dominio__cab" data-pv-novo>
              <span className="pxpv-dominio__n" aria-hidden="true">1</span>
              <h2 id="pxpv-dom-programacao-semana" className="pxpv-dominio__t">Programação · dias e equipe</h2>
            </header>
            <DiasEEquipeSemana
              diasDaSemana={diasSemana}
              diasProdutivos={diasProdutivos}
              onToggleDia={(dia) => salvarConfigSemana({ diasProdutivos: alternarDia(diasProdutivos, dia) })}
              equipe={equipeProdutiva}
              nomePorId={nomePorFuncionarioId}
              inativos={funcionariosInativos}
              onToggleMembro={(id) => salvarConfigSemana({ equipeSemana: alternarMembro(equipeProdutiva, id) })}
              onMarcarTodos={() => salvarConfigSemana({ equipeSemana: marcarTodos(equipeProdutiva, true) })}
              onLimpar={() => salvarConfigSemana({ equipeSemana: marcarTodos(equipeProdutiva, false) })}
              operacoes={operacoesIdHook.operacoes}
              operacaoCadastroPorId={operacaoCadastroPorId}
              onDefinirOperacao={(id, operacaoId) => salvarConfigSemana({ equipeSemana: definirOperacao(equipeProdutiva, id, operacaoId) })}
              salvando={salvandoConfigSemana}
              horasPorDia={horasPorDiaCalc}
              horasPorMaquinaSemana={horasPorMaquinaSemana}
            />

          </section>
          <section className="pxpv-dominio" data-dominio="programacao" aria-labelledby="pxpv-dom-programacao-meta">
            <header className="pxpv-dominio__cab" data-pv-novo>
              <span className="pxpv-dominio__n" aria-hidden="true">1</span>
              <h2 id="pxpv-dom-programacao-meta" className="pxpv-dominio__t">Programação · meta</h2>
            </header>
            <div className="stx-prev-section pxpv-placa" data-pv="meta">
              <div className="stx-prev-section-head">
                <h2 className="stx-prev-section-title">Meta de faturamento</h2>
              </div>
              {!verMargem ? (
                <AvisoPrecoOculto texto={AVISO_CUSTO_MARGEM_OCULTOS} />
              ) : (<>
              <p className="stx-prev-ref pxpv-meta__ref">
                Com os custos fixos e de funcionários de hoje ({formatBRL(custoTotalMensalAtual)}/mês) e 9% de imposto, quanto precisa faturar pra bater a margem desejada.
              </p>
              <div className="pxpv-meta__campo">
                <label className="stx-label" htmlFor="pxpv-margem">Margem de lucro líquido desejada (%)</label>
                <input id="pxpv-margem" className="stx-input" value={margemDesejada} onChange={(e) => setMargemDesejada(e.target.value)} placeholder="20" inputMode="decimal" />
              </div>
              {metaInvalida ? (
                <p className="stx-import-resultado pxpv-meta__invalida" role="alert">
                  Essa margem + os 9% de imposto passam de 100% do faturamento — não tem valor que feche essa conta. Tenta uma margem menor.
                </p>
              ) : (
                <div className="stx-destaque-grid">
                  <div className="stx-destaque-box">
                    <p className="stx-destaque-label">Faturamento mensal necessário</p>
                    <p className="stx-destaque-value">{formatBRL(faturamentoMensalNecessario)}</p>
                    <p className="stx-destaque-sub">lucro líquido de {formatBRL(lucroMeta)} ({margemDesejada}%)</p>
                  </div>
                  <div className="stx-destaque-box">
                    <p className="stx-destaque-label">Meta semanal</p>
                    <p className="stx-destaque-value">{formatBRL(faturamentoSemanalNecessario)}</p>
                    <p className="stx-destaque-sub">considerando 4,33 semanas/mês</p>
                  </div>
                </div>
              )}
              </>)}
            </div>
          </section>
          </div>
          </div>

          <aside className="pxpv-lateral" aria-label="Painel lateral da semana">
          <section className="pxpv-dominio pxpv-dominio--lateral" data-dominio="capacidade" aria-labelledby="pxpv-dom-capacidade">
            <header className="pxpv-dominio__cab" data-pv-novo>
              <span className="pxpv-dominio__n" aria-hidden="true">2</span>
              <h2 id="pxpv-dom-capacidade" className="pxpv-dominio__t">Capacidade</h2>
            </header>
            {semanaAtualRec.itens.length === 0 ? (
              <p className="pxpv-dominio__vazio" data-pv-novo>A análise de capacidade aparece quando a semana tiver itens previstos.</p>
            ) : (
              <div id="pxpv-status" className="pxpv-ancora">
              <StatusProgramacao
                analise={analiseCapacidadeSemana}
                capacidadeMaximaSemana={capacidadeMaximaSemana}
                observacoesSetup={observacoesSetupTela}
                modoSimulacao={modoSimulacao}
                onAjustar={() => setShowAjustarModal(true)}
                formatBRL={formatBRL}
              />
              </div>
            )}
          </section>


          <section className="pxpv-dominio pxpv-dominio--lateral" data-dominio="andamento" aria-labelledby="pxpv-dom-andamento-resultado">
            <header className="pxpv-dominio__cab" data-pv-novo>
              <span className="pxpv-dominio__n" aria-hidden="true">3</span>
              <h2 id="pxpv-dom-andamento-resultado" className="pxpv-dominio__t">Andamento · resultado</h2>
            </header>
            {metodologia === "legado" && !verPrecoTela && (
            <div className="stx-prev-section pxpv-placa" data-pv="resultado">
              <div className="stx-prev-section-head">
                <h2 className="stx-prev-section-title">Resultado da semana</h2>
              </div>
              <AvisoPrecoOculto />
            </div>
            )}
            {metodologia === "legado" && verPrecoTela && (
            <div className="stx-prev-section pxpv-placa" data-pv="resultado">
              <div className="stx-prev-section-head">
                <h2 className="stx-prev-section-title">Resultado da semana</h2>
              </div>
              <div className="stx-rateio-line">
                <span className="l">Previsto</span>
                <span className="v">{formatBRL(resumoSemana.valorPrevisto)}</span>
              </div>
              <div className="stx-rateio-line">
                <span className="l">Realizado</span>
                <span className="v">{formatBRL(resumoSemana.valorRealizado)}</span>
              </div>
              <div className="stx-rateio-line">
                <span className="l">Diferença</span>
                <span className={`v ${resumoSemana.diferenca < 0 ? "pxpv-neg" : "pxpv-pos"}`}>
                  {resumoSemana.diferenca >= 0 ? "+" : ""}{formatBRL(resumoSemana.diferenca)}
                </span>
              </div>
              <div className="stx-destaque-box pxpv-concluido">
                <p className="stx-destaque-label">Concluído da previsão</p>
                <p className="stx-destaque-value">{fixoBR(resumoSemana.percentualConcluido, 1)}%</p>
                <p className="stx-destaque-sub">{formatBRL(resumoSemana.valorRealizado)} de {formatBRL(resumoSemana.valorPrevisto)} previstos</p>
              </div>
            </div>
            )}

            {metodologia === "apontado_real" && !verPrecoTela && (
            <div className="stx-prev-section pxpv-placa" data-pv="resultado">
              <div className="stx-prev-section-head">
                <h2 className="stx-prev-section-title">Resultado da semana</h2>
              </div>
              <AvisoPrecoOculto />
            </div>
            )}
            {metodologia === "apontado_real" && verPrecoTela && (
            <div className="stx-prev-section pxpv-placa" data-pv="resultado">
              <div className="stx-prev-section-head">
                <h2 className="stx-prev-section-title">Resultado da semana</h2>
              </div>
              <div className="stx-rateio-line">
                <span className="l">Previsto</span>
                <span className="v">{formatBRL(resumoFinanceiroSemana.valorPrevisto)}</span>
              </div>
              <div className="stx-rateio-line">
                <span className="l">Realizado até agora</span>
                <span className="v">{resumoFinanceiroSemana.valorRealizado === null ? "—" : formatBRL(resumoFinanceiroSemana.valorRealizado)}</span>
              </div>
              <div className="stx-rateio-line">
                <span className="l">Falta realizar</span>
                <span className="v pxpv-falta">{resumoFinanceiroSemana.valorFalta === null ? "—" : formatBRL(resumoFinanceiroSemana.valorFalta)}</span>
              </div>
              <div className="stx-destaque-box pxpv-concluido">
                <p className="stx-destaque-label">Concluído da previsão</p>
                <p className="stx-destaque-value">{formatPct(resumoFinanceiroSemana.concluidoPct)}</p>
                <p className="stx-destaque-sub">
                  {resumoFinanceiroSemana.valorRealizado === null ? "Apontado real indisponível" : `${formatBRL(resumoFinanceiroSemana.valorRealizado)} de ${formatBRL(resumoFinanceiroSemana.valorPrevistoOperacional ?? resumoFinanceiroSemana.valorPrevisto)} ${resumoFinanceiroSemana.itensEncerrados > 0 ? "do previsto operacional (sem o saldo cancelado de produto encerrado)" : "previstos"}`}
                  {resumoFinanceiroSemana.concluidoValorPct !== null && ` · ${formatPct(resumoFinanceiroSemana.concluidoValorPct)} em valor`}
                </p>
                <p className="stx-destaque-sub">Apontado real (Produção Real, última etapa) × preço congelado na Previsão. % em peças.</p>
              </div>
            </div>
            )}

          </section>

          <section className="pxpv-dominio pxpv-dominio--lateral" data-dominio="andamento" aria-labelledby="pxpv-dom-andamento-historico">
            <header className="pxpv-dominio__cab" data-pv-novo>
              <span className="pxpv-dominio__n" aria-hidden="true">3</span>
              <h2 id="pxpv-dom-andamento-historico" className="pxpv-dominio__t">Andamento · histórico</h2>
            </header>
            <HistoricoSemanalPrevisao
              historicoSemanas={historicoSemanas}
              semanaAtual={semanaAtual}
              verPrecoTela={verPrecoTela}
              onSelecionarSemana={setSemanaAtual}
              formatBRL={formatBRL}
              falhas={falhasHistorico}
            />
          </section>
          </aside>
          </div>

          <AjustarCapacidadeModal
            aberto={showAjustarModal}
            onFechar={() => setShowAjustarModal(false)}
            onAplicar={aplicarAjusteCapacidade}
            capacidadeMaximaSemana={capacidadeMaximaSemana}
            formatBRL={formatBRL}
          />
          {prevItemAExcluir && (
            <ConfirmarAcao
              titulo={`Excluir ${prevItemAExcluir.produtoNome} da previsão?`}
              consequencia={<>O item <b>{prevItemAExcluir.produtoNome}</b> ({prevItemAExcluir.quantidade.toLocaleString("pt-BR")} peças) sai da previsão da semana {weekLabel(semanaAtual)} (não dá para desfazer; para voltar, lance o item de novo). Para guardar a meta original e só parar de programar o restante, existe a ação <b>Encerrar</b>.</>}
              rotuloConfirmar="Excluir item"
              onConfirmar={() => deletePrevItem(prevItemAExcluir.id)}
              onFechar={() => setPrevItemAExcluir(null)}
              mensagemFalha={previsoesHook.erro ? `${previsoesHook.erro} Nada foi excluído.` : "Não foi possível excluir o item. Nada foi excluído."}
            />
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

// ---- "Itens realizados" — pequeno o bastante pra ficar junto do orquestrador ----
function ItensRealizados({
  loading, produtos, semana, upsertSemana, valorRealizadoSemana, formatBRL, historico,
}: {
  loading: boolean;
  produtos: Produto[];
  semana: ReturnType<typeof selecionarSemana>;
  upsertSemana: (campos: Partial<ReturnType<typeof selecionarSemana>>) => Promise<boolean>;
  valorRealizadoSemana: number;
  historico: boolean; // semana anterior à vigência do Apontado real: o Realizado manual É a metodologia da semana (painel como sempre foi)
  formatBRL: (v: number) => string;
}) {
  const emptyForm = { produtoId: "", quantidade: "" };
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [salvando, setSalvando] = useState(false);
  // Fase 9 (G1): item realizado aguardando confirmação de exclusão (mesma gravação de antes).
  const [realizadoAExcluir, setRealizadoAExcluir] = useState<PrevisaoItem | null>(null);

  function reset() {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
  }
  async function submit() {
    if (salvando) return;
    if (!form.produtoId || !form.quantidade) return;
    const produto = produtos.find((p) => p.id === form.produtoId);
    if (!produto) return;
    setSalvando(true);
    try {
      const item = { id: editingId || uid(), produtoId: produto.id, produtoNome: produto.nome, valorUnitario: produto.valorUnitario, quantidade: toNumber(form.quantidade), ...(produto.precoOculto ? { precoOculto: true as const } : {}) };
      const itensAtuais = semana.itensRealizados || [];
      const novosItens = editingId ? itensAtuais.map((it) => (it.id === editingId ? item : it)) : [...itensAtuais, item];
      const ok = await upsertSemana({ itensRealizados: novosItens });
      if (ok) reset();
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className={historico ? "stx-panel" : undefined}>
      <div className="stx-panel-title-row">
        <p className="stx-panel-title">Itens realizados</p>
      </div>
      {historico ? (
        <p className="stx-panel-sub">Produto e quantidade que a supervisora realmente faturou nessa semana.</p>
      ) : (
        <p className="stx-panel-sub">Lançamento manual antigo (produto e quantidade que a supervisora faturou). Continua gravado e usado na Validação da Previsão, mas <b>não entra</b> em Falta, % nem nos valores desta tela — o acompanhamento usa o Apontado real.</p>
      )}

      {produtos.filter((p) => p.ativo).length === 0 ? (
        <p className="stx-panel-sub">Cadastre produtos na aba &quot;Produtos&quot; antes de lançar itens aqui.</p>
      ) : (
        <>
          {!showForm && <button className="stx-add-btn" onClick={() => setShowForm(true)}>+ Novo item</button>}
          {showForm && (
            <div className="stx-form">
              <div className="stx-form-full">
                <label className="stx-label">Produto</label>
                <select className="stx-select" value={form.produtoId} onChange={(e) => setForm({ ...form, produtoId: e.target.value })}>
                  <option value="">Selecione um produto…</option>
                  {produtos.filter((p) => p.ativo).map((p) => (
                    <option key={p.id} value={p.id}>{p.precoOculto ? p.nome : `${p.nome} (${formatBRL(p.valorUnitario)})`}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="stx-label">Quantidade</label>
                <input
                  className="stx-input"
                  value={form.quantidade}
                  onChange={(e) => setForm({ ...form, quantidade: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && submit()}
                  placeholder="Ex: 10"
                  inputMode="decimal"
                  autoFocus
                />
              </div>
              <div className="stx-form-actions">
                <button type="button" className="stx-btn-primary" onClick={submit} disabled={salvando}>
                  {salvando ? "Salvando…" : editingId ? "Salvar alterações" : "Adicionar item"}
                </button>
                <button type="button" className="stx-btn-secondary" onClick={reset} disabled={salvando}>Cancelar</button>
              </div>
            </div>
          )}
        </>
      )}

      {loading ? (
        <div className="stx-empty">Carregando…</div>
      ) : (semana.itensRealizados || []).length === 0 ? (
        <div className="stx-empty">Nenhum item realizado lançado nessa semana ainda.</div>
      ) : (
        semana.itensRealizados.map((it) => (
          <div className="stx-entry" key={it.id}>
            <div>
              <p className="stx-entry-desc">{it.produtoNome}</p>
              <p className="stx-entry-meta">{it.quantidade} × {formatBRL(it.valorUnitario)}</p>
              <p className="stx-entry-meta">
                {it.registradoEm
                  ? `Registrado${it.registradoPorNome ? ` por ${it.registradoPorNome}` : ""} em ${formatarDataHoraBR(it.registradoEm)}`
                  : "Registro anterior ao controle de data/hora"}
              </p>
            </div>
            <div className="stx-entry-right">
              <span className="stx-entry-value">{formatBRL(it.quantidade * it.valorUnitario)}</span>
              <button className="stx-icon-btn" title="Editar" onClick={() => { setForm({ produtoId: it.produtoId, quantidade: String(it.quantidade) }); setEditingId(it.id); setShowForm(true); }}>✎</button>
              <button className="stx-icon-btn danger" title="Excluir" aria-label={`Excluir ${it.produtoNome} dos itens realizados`} onClick={() => setRealizadoAExcluir(it)}>✕</button>
            </div>
          </div>
        ))
      )}
      <p className="stx-custos-total" style={{ marginTop: 10 }}>Realizado da semana: <b>{formatBRL(valorRealizadoSemana)}</b></p>
      {realizadoAExcluir && (
        <ConfirmarAcao
          titulo={`Excluir ${realizadoAExcluir.produtoNome} dos itens realizados?`}
          consequencia={<>O lançamento de <b>{realizadoAExcluir.produtoNome}</b> ({realizadoAExcluir.quantidade.toLocaleString("pt-BR")} peças) sai dos itens realizados desta semana; não dá para desfazer (para voltar, lance de novo). Ele também deixa de contar na Validação da Previsão.</>}
          rotuloConfirmar="Excluir lançamento"
          onConfirmar={() => upsertSemana({ itensRealizados: (semana.itensRealizados || []).filter((x) => x.id !== realizadoAExcluir.id) })}
          onFechar={() => setRealizadoAExcluir(null)}
          mensagemFalha="Não foi possível excluir o lançamento (veja o aviso no topo da tela). Nada foi excluído."
        />
      )}
    </div>
  );
}

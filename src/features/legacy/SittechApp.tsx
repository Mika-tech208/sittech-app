// @ts-nocheck
// ---------------------------------------------------------------------------
// ARQUIVO TRANSPLANTADO DA FASE 1 (ver docs/legacy/briefing-claude-code-fase0-1.md).
//
// Este arquivo e o componente original (docs/legacy/sittech-custos.jsx, ~5.800
// linhas) migrado quase literalmente para dentro do projeto Next.js: as
// constantes, tipos, utilitarios puros e a camada de dados (window.storage ->
// storageService) ja foram extraidos para src/lib, src/types e src/services
// (Etapas 4, 5 parcial, 6, 7, 9 parcial). A quebra em componentes por dominio
// e em rotas reais (Etapas 2, 3, 8) ainda NAO foi feita - e o proximo passo,
// para poder validar cada dominio no navegador antes de mover o codigo.
//
// ts-nocheck suprimido de proposito nesta fase: o corpo do componente abaixo
// ainda nao esta tipado (formularios, handlers, calculos de capacidade e
// previsao). Tipar aqui agora seria retrabalho, ja que este arquivo sera
// desmontado na proxima etapa. Nao copiar este padrao para codigo novo.
// ---------------------------------------------------------------------------

"use client";

import { useTema } from "@/hooks/useTema";
import { useState, useMemo, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Package, Clock, Users,
  DollarSign, TrendingUp, Scale, ClipboardList, Layers,
  AlertTriangle, Factory, Activity, PauseCircle, ClipboardCheck, Database,
} from "lucide-react";
import {
  LineChart, Line, BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, Cell, ReferenceLine, ReferenceArea, LabelList,
} from "recharts";

import {
  CATEGORIAS, OPERACOES, TITULOS_ABA, THEMES,
} from "@/lib/constants";
import { monthKey, monthLabel, shiftMonth, toISODate, mondayOf, weekLabel } from "@/lib/date";
import DatePicker from "@/components/shared/DatePicker";
import MonthPicker from "@/components/shared/MonthPicker";
import AvisoPrecoOculto from "@/components/shared/AvisoPrecoOculto";
import AcessoNegado from "@/components/shell/AcessoNegado";
import { abaLegadaProtegida, podeAbrirAbaLegada } from "@/features/legacy/abasLegadas";
import { AVISO_CUSTO_PESSOAL_OCULTO, podeVerCustoPessoal } from "@/lib/precoVenda";
import { ConfirmarAcao } from "@/components/shared/ConfirmarAcao";
import { fixoBR, numeroBR } from "@/features/capacidade/apresentacao";
import { formatBRL, toNumber, monthLabelShort, setModoPrivadoAtivo, corPorMargemPct } from "@/lib/format";
import { uid } from "@/lib/id";
import { serializeBackup } from "@/services/backup-service";
import { useAuthSession } from "@/hooks/useAuthSession";
import { useCadastrosBase } from "@/hooks/useCadastrosBase";
import { useFuncionarios } from "@/hooks/useFuncionarios";
import { useMaquinas } from "@/hooks/useMaquinas";
import { useProdutos } from "@/hooks/useProdutos";
import { usePrevisoes } from "@/hooks/usePrevisoes";
import { useCustos } from "@/hooks/useCustos";
import { useFaturamentos } from "@/hooks/useFaturamentos";
import { useUsuarios } from "@/hooks/useUsuarios";
import { useAuditoria } from "@/hooks/useAuditoria";
import { useSidebarState } from "@/hooks/useSidebarState";
import { GRUPOS_PERMISSOES, PRESET_SUPERVISAO_PRODUCAO, temPermissao } from "@/lib/permissoes";
import GlobalStyles from "@/components/shell/GlobalStyles";
import Sidebar from "@/components/shell/Sidebar";
import LoginScreen from "@/components/shell/LoginScreen";
import RecoveryPasswordScreen from "@/components/shell/RecoveryPasswordScreen";
import TopBarActions from "@/components/shell/TopBarActions";
import ExcluirFuncionarioModal from "@/features/funcionarios/ExcluirFuncionarioModal";
import FuncionarioSituacaoModal from "@/features/funcionarios/FuncionarioSituacaoModal";
import { filtrarPorSituacao } from "@/features/funcionarios/situacao";
import { formatarData } from "@/features/funcionarios/exclusao";
import AccountModal from "@/components/shell/AccountModal";
import "@/features/cadastros/cadastros.css";
import {
  calcularPeriodosComDuracao, filtrarPeriodosValidos, calcularHorasPorDia,
} from "@/lib/calculations/periodos";
import {
  calcularTotalFixoAtivo, calcularCustoMensalFuncionario, calcularTotalCustoFuncionariosAtivos,
  calcularCustoHoraEOperacoes, calcularCustoHoraIndividual, calcularCustoHoraSittech,
  calcularMetaFaturamento,
} from "@/features/custo-hora/calculations";
// Precision UI (Fase 7, Frentes A e C): só apresentação do Início e das abas Custos mensais, Faturamento mensal e
// Análise de faturamento. Mesmos hooks, cálculos, handlers e textos; ver docs/precision-ui/fase7/frente-*.md.
import { Badge, Button, IconButton, Input, PageHeader, PrecisionRoot, Select } from "@/components/precision";
import { archivo } from "@/components/precision/fonts";
import { Dinheiro, Leitura, LinhaValor, NavegacaoMes, Secao, oculto, rotuloDoTom, tomDaCor } from "@/features/financeiro-ui/componentes";
import { Check, Pause, Pencil, Play, Trash2, X } from "lucide-react";
// Fase 8 (Frente E): configuração VISUAL dos gráficos financeiros (paleta validada, eixos, legenda). Nada de cálculo.
import { corEstadoGrafico, eixoProps, legendaProps, paletaGrafico } from "@/features/financeiro-ui/graficos";
import "@/features/financeiro-ui/financeiro.css";

const emptyForm = { descricao: "", categoria: CATEGORIAS[0], valor: "" };
const emptyFuncForm = { nome: "", operacao: OPERACOES[0], salarioBase: "" };

// Fase 9 (G2): percentual pt-BR com o MESMO toFixed(1) de antes (só troca o separador: "106.1%" -> "106,1%").
const pctBR = (n) => `${fixoBR(Number(n), 1)}%`;

function BITooltip({ active, payload, label, unit }) {
  if (!active || !payload || !payload.length) return null;
  const fmt = (v) => (unit === "percent" ? pctBR(v) : unit === "number" ? `${v}` : formatBRL(v));
  return (
    <div className="stx-chart-tooltip">
      <p className="stx-chart-tooltip-label">{label}</p>
      {payload.map((p, i) => (
        // Fase 8 (E): texto na tinta do sistema (a cor da série vira só um marcador ao lado — contraste AA em qualquer série).
        <p key={i} className="stx-chart-tooltip-item">
          <i className="pxf-tt-cor" aria-hidden="true" style={{ background: p.color || p.fill || (p.payload && p.payload.fill) }} />
          {p.name}: {fmt(p.value)}
        </p>
      ))}
    </div>
  );
}

const TIPOS_GRAFICO = [
  { id: "bar", label: "Barra" },
  { id: "line", label: "Linha" },
  { id: "area", label: "Área" },
];

function ChartTypeToggle({ value, onChange }) {
  return (
    <div className="stx-chart-type-toggle">
      {TIPOS_GRAFICO.map((t) => (
        <button
          key={t.id}
          type="button"
          className={value === t.id ? "active" : ""}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

function PainelAguardandoIntegracao({ icone, titulo, pergunta, descricao }) {
  const Icone = icone || Database;
  return (
    <div className="stx-panel stx-placeholder-pr">
      <span className="stx-placeholder-pr-icone"><Icone size={26} /></span>
      <p className="stx-placeholder-pr-titulo">{titulo}</p>
      <p className="stx-placeholder-pr-pergunta">"{pergunta}"</p>
      <p className="stx-placeholder-pr-descricao">{descricao}</p>
      <p className="stx-placeholder-pr-status">
        <Factory size={13} /> Aguardando integração com a Plataforma Ninja — essa página se popula sozinha assim que os dados de produção real chegarem.
      </p>
    </div>
  );
}

// Precision UI (Fase 7, Frente D): abas do monólito já redesenhadas. Nelas o cabeçalho e o conteúdo entram no escopo do
// design system (PrecisionRoot .pxcad, só CSS sobre as mesmas classes stx-*); nas demais abas nada muda (fragmento puro).
const ABAS_PRECISION_D = new Set(["funcionarios", "usuarios", "importar", "prDadosImportados"]);
function EscopoPrecisionD({ aba, tema, camada = false, children }) {
  if (!ABAS_PRECISION_D.has(aba)) return <>{children}</>;
  return <PrecisionRoot theme={tema} fontClassName={archivo.variable} className={camada ? "pxcad pxcad-camada" : "pxcad"}>{children}</PrecisionRoot>;
}

export default function SittechApp() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Corrige o bug de navegação documentado no handoff (§1.1/§23): uma
  // página migrada que aponta pra um item ainda-legado (Custos mensais,
  // Funcionários, Faturamento mensal, Análise de faturamento, Usuários,
  // Importar dados, Dados Importados) navega pra `/?aba=<chave>` — lido só
  // na entrada (lazy initializer), nunca ressincronizado depois; a partir
  // daí a navegação interna volta a ser 100% local state, como sempre foi.
  const [abaAtiva, setAbaAtiva] = useState(() => searchParams.get("aba") || "inicio"); // 'inicio' | 'custos' | 'funcionarios' | 'produtos' | 'previsao' | 'horaEmpresa' | 'faturamento' | 'bi' | 'importar'
  const [tema, setTema] = useTema();
  const cores = THEMES[tema];
  const [modoPrivado, setModoPrivado] = useState(false);
  function toggleModoPrivado() {
    const next = !modoPrivado;
    setModoPrivadoAtivo(next);
    setModoPrivado(next);
  }
  // Fase 10 (C35): eixos monetários em milhares ("65k") também obedecem ao modo privado — mesmo "••••" do formatBRL.
  // Só muda o rótulo do eixo; a escala, os dados e as fórmulas são os mesmos.
  const eixoMilharesBRL = (casas: number) => (v: number) => (modoPrivado ? "••••" : `${fixoBR(v / 1000, casas)}k`);
  const shell = useSidebarState(abaAtiva);

  // Autenticação unificada — Supabase Auth + public.usuarios, mesmo hook
  // usado por /previsao, /capacidade, /custo-hora, /produtos, /maquinas.
  const auth = useAuthSession();
  const {
    autenticado, usuarioLogado, restaurandoSessao,
    loginUsuario, setLoginUsuario, loginSenha, setLoginSenha, loginErro, loginCarregando, handleLogin, handleLogout,
    registrarAuditoria,
    minhaContaAberta, setMinhaContaAberta, abrirMinhaConta,
    minhaSenhaAtual, setMinhaSenhaAtual, minhaSenhaNova, setMinhaSenhaNova,
    minhaSenhaConfirma, setMinhaSenhaConfirma, minhaContaMsg, alterarMinhaSenha,
    emModoRecovery, novaSenhaRecovery, setNovaSenhaRecovery, confirmarSenhaRecovery, setConfirmarSenhaRecovery,
    recoveryMsg, recoverySalvando, recoverySucesso, definirNovaSenhaRecovery, concluirRecovery,
  } = auth;

  // "Início" mostra faturamento/lucro/meta — dado de Financeiro. Quem não
  // tem a permissão 'financeiro' (nem é admin) nunca deveria ver essa tela
  // por padrão; manda direto pra Produção Real, que é o que ela de fato
  // pode usar. Sem isso, o dashboard financeiro ficava visível de graça
  // pra qualquer login, já que "inicio" é sempre a aba inicial.
  useEffect(() => {
    if (!autenticado || !usuarioLogado || abaAtiva !== "inicio") return;
    if (usuarioLogado.papel === "admin" || temPermissao(usuarioLogado, "financeiro")) return;
    if (temPermissao(usuarioLogado, "producao_real_apontamento")) {
      router.push("/producao-real");
    }
  }, [autenticado, usuarioLogado, abaAtiva, router]);

  // Cadastros-base (categorias, operações, períodos, configurações da
  // empresa) já migrados pro Supabase — fonte única também aqui, pra não
  // divergir do que /produtos, /maquinas, /custo-hora, /capacidade já usam.
  // O estado local `categorias`/`operacoes`/`periodos`/`diasUteis*` abaixo
  // continua existindo só para o backup/restauração (fora do escopo desta
  // etapa) — não é mais a fonte usada pra exibir ou calcular nada.
  const cadastrosBase = useCadastrosBase(autenticado);
  // Ordem exigida: auth pronta -> cadastros-base -> funcionários -> máquinas
  // -> produtos -> previsões -> custos -> faturamentos. `/` não tem CRUD de
  // máquinas nem de produtos (extraído pra /maquinas e /produtos na Fase 1)
  // — máquinas só existe aqui pra manter a ordem; produtos alimenta o
  // indicador "Produtos cadastrados" do início; previsões alimenta o card
  // "Semana atual"; custos e faturamentos têm CRUD completo aqui (abas
  // "Custos mensais" e "Faturamento mensal", nunca extraídas na Fase 1).
  const funcionariosHook = useFuncionarios(autenticado && !cadastrosBase.loading);
  const maquinasHook = useMaquinas(autenticado && !cadastrosBase.loading && !funcionariosHook.loading);
  // Segurança 03/12: nesta tela o preço (de produtos e dos itens da previsão) só alimenta o painel financeiro
  // do Início (previsto/realizado em R$, meta semanal) e o backup (admin). Sem Financeiro, nem é pedido ao banco.
  const verPainelFinanceiro = temPermissao(usuarioLogado, "financeiro"); // = podeVerPainelFinanceiro (mesma regra: admin ou "financeiro"); chamada direta, como na Capacidade (988cc99)
  // Fase 9 (B2/O1, sec/v15-ajustes portada à mão na rc2): sem Funcionários/Custo por hora a lista de funcionários chega vazia
  // (RLS) => contagem, custo de pessoal e tudo o que depende dele (ponto de equilíbrio, meta pela margem, custo/hora da
  // empresa) ficam "—", nunca 0. Convive com a regra "sem base" da G/H (equilibrioSemBase): permissão é verificada primeiro.
  const verCustoPessoal = podeVerCustoPessoal(usuarioLogado);
  // PV1 (Fase 9, sec/pv1-telas-legadas portada na rc2): a aba legada aberta pela URL (`/?aba=…`) ou pelo menu só mostra
  // conteúdo a quem tem a MESMA chave do menu (navegacao/mapa.ts: custos/faturamento/bi = financeiro, funcionarios =
  // funcionarios, importar/usuarios = admin). A proteção dos dados continua sendo a RLS.
  const abaPermitida = podeAbrirAbaLegada(usuarioLogado, abaAtiva);
  const produtosHook = useProdutos(autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading, { lerPreco: verPainelFinanceiro });
  const previsoesHook = usePrevisoes(
    autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading && !produtosHook.loading,
    { lerPreco: verPainelFinanceiro }
  );
  const custosHook = useCustos(
    autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading && !produtosHook.loading && !previsoesHook.loading
  );
  const faturamentosHook = useFaturamentos(
    autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading && !produtosHook.loading && !previsoesHook.loading && !custosHook.loading
  );
  // Usuários + auditoria (aba "Usuários", admin only) — última no encadeamento,
  // nada mais depende deles.
  const usuariosHook = useUsuarios(
    autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading && !produtosHook.loading && !previsoesHook.loading && !custosHook.loading && !faturamentosHook.loading
  );
  const auditoriaHook = useAuditoria(
    autenticado && !cadastrosBase.loading && !funcionariosHook.loading && !maquinasHook.loading && !produtosHook.loading && !previsoesHook.loading && !custosHook.loading && !faturamentosHook.loading
  );

  const emptyUsuarioForm = { nome: "", email: "", papel: "usuario" };
  const [showUsuarioForm, setShowUsuarioForm] = useState(false);
  const [editingUsuarioId, setEditingUsuarioId] = useState(null);
  const [usuarioForm, setUsuarioForm] = useState(emptyUsuarioForm);
  const [permissoesForm, setPermissoesForm] = useState([]);
  const [novaSenhaForm, setNovaSenhaForm] = useState("");
  const [usuarioFormErro, setUsuarioFormErro] = useState("");
  const [resetandoSenhaId, setResetandoSenhaId] = useState(null);
  const [senhaResetForm, setSenhaResetForm] = useState("");

  function resetUsuarioForm() {
    setUsuarioForm(emptyUsuarioForm);
    setPermissoesForm([]);
    setEditingUsuarioId(null);
    setShowUsuarioForm(false);
    setNovaSenhaForm("");
    setUsuarioFormErro("");
  }
  async function editUsuario(u) {
    setUsuarioForm({ nome: u.nome, email: u.email, papel: u.papel });
    setPermissoesForm(u.papel === "admin" ? [] : await usuariosHook.carregarPermissoesUsuario(u.id));
    setEditingUsuarioId(u.id);
    setShowUsuarioForm(true);
    setUsuarioFormErro("");
  }
  function togglePermissaoForm(chave) {
    setPermissoesForm((prev) => (prev.includes(chave) ? prev.filter((p) => p !== chave) : [...prev, chave]));
  }
  function aplicarPresetSupervisaoProducao() {
    setPermissoesForm([...PRESET_SUPERVISAO_PRODUCAO]);
  }
  async function submitUsuario() {
    if (!usuarioForm.nome.trim() || !usuarioForm.email.trim()) {
      setUsuarioFormErro("Preenche nome e e-mail.");
      return;
    }
    const emailDuplicado = usuariosHook.usuarios.some(
      (u) => u.email.toLowerCase() === usuarioForm.email.trim().toLowerCase() && u.id !== editingUsuarioId
    );
    if (emailDuplicado) {
      setUsuarioFormErro("Já existe um usuário com esse e-mail.");
      return;
    }
    if (editingUsuarioId) {
      const usuarioAntigo = usuariosHook.usuarios.find((u) => u.id === editingUsuarioId);
      if (usuarioAntigo && usuarioAntigo.papel === "admin" && usuarioForm.papel !== "admin") {
        const outrosAdmins = usuariosHook.usuarios.filter((u) => u.papel === "admin" && u.ativo && u.id !== editingUsuarioId);
        if (outrosAdmins.length === 0) {
          setUsuarioFormErro("Não é possível rebaixar o último administrador ativo.");
          return;
        }
      }
      const ok = await usuariosHook.atualizarUsuario(editingUsuarioId, { nome: usuarioForm.nome, papel: usuarioForm.papel });
      if (!ok) {
        setUsuarioFormErro(usuariosHook.erro || "Não foi possível salvar o usuário.");
        return;
      }
      // admin nunca precisa de linhas em usuario_permissoes (acesso total
      // automático) — some com qualquer permissão que tivesse antes de virar admin.
      const permissoesParaSalvar = usuarioForm.papel === "admin" ? [] : permissoesForm;
      const okPermissoes = await usuariosHook.salvarPermissoesUsuario(editingUsuarioId, permissoesParaSalvar);
      if (!okPermissoes) {
        setUsuarioFormErro(usuariosHook.erro || "Usuário salvo, mas não foi possível salvar as permissões.");
        return;
      }
      await registrarAuditoria("Editou usuário", usuarioForm.nome);
      auditoriaHook.recarregar();
    } else {
      if (!novaSenhaForm || novaSenhaForm.length < 6) {
        setUsuarioFormErro("Define uma senha com pelo menos 6 caracteres.");
        return;
      }
      const novo = await usuariosHook.criarUsuario({
        nome: usuarioForm.nome, email: usuarioForm.email, senha: novaSenhaForm, papel: usuarioForm.papel,
        permissoes: usuarioForm.papel === "admin" ? [] : permissoesForm,
      });
      if (!novo) {
        setUsuarioFormErro(usuariosHook.erro || "Não foi possível criar o usuário.");
        return;
      }
      await registrarAuditoria("Criou usuário", usuarioForm.nome);
      auditoriaHook.recarregar();
    }
    resetUsuarioForm();
  }
  async function toggleAtivoUsuario(u) {
    if (u.ativo && u.papel === "admin") {
      const outrosAdminsAtivos = usuariosHook.usuarios.filter((x) => x.papel === "admin" && x.ativo && x.id !== u.id);
      if (outrosAdminsAtivos.length === 0) {
        setUsuarioFormErro("Não é possível desativar o último administrador ativo.");
        return;
      }
    }
    const ok = await usuariosHook.alternarUsuarioAtivo(u.id);
    if (!ok) return;
    await registrarAuditoria(u.ativo ? "Desativou usuário" : "Ativou usuário", u.nome);
    auditoriaHook.recarregar();
  }
  async function confirmarResetSenha(u) {
    if (!senhaResetForm || senhaResetForm.length < 6) {
      setUsuarioFormErro("Define uma senha com pelo menos 6 caracteres.");
      return;
    }
    const ok = await usuariosHook.resetarSenhaUsuario(u.id, senhaResetForm);
    if (!ok) {
      setUsuarioFormErro(usuariosHook.erro || "Não foi possível redefinir a senha.");
      return;
    }
    await registrarAuditoria("Redefiniu senha", u.nome);
    auditoriaHook.recarregar();
    setResetandoSenhaId(null);
    setSenhaResetForm("");
    setUsuarioFormErro("");
  }

  const [currentMonth, setCurrentMonth] = useState(monthKey(new Date()));

  const [showFixedForm, setShowFixedForm] = useState(false);
  // Fase 9 (G1): exclusão aguardando confirmação (custo fixo, custo pontual ou lançamento de faturamento).
  // Guarda só o que mostrar e QUAL função chamar — as funções de exclusão são as mesmas de antes.
  const [exclusaoPendente, setExclusaoPendente] = useState(null);
  const [editingFixedId, setEditingFixedId] = useState(null);
  const [fixedForm, setFixedForm] = useState(emptyForm);
  const [novaCategoriaFixed, setNovaCategoriaFixed] = useState(false);
  const [textoNovaCategoriaFixed, setTextoNovaCategoriaFixed] = useState("");

  const [showVarForm, setShowVarForm] = useState(false);
  const [editingVarId, setEditingVarId] = useState(null);
  const [varForm, setVarForm] = useState(emptyForm);
  const [novaCategoriaVar, setNovaCategoriaVar] = useState(false);
  const [textoNovaCategoriaVar, setTextoNovaCategoriaVar] = useState("");

  const [showFuncForm, setShowFuncForm] = useState(false);
  const [editingFuncId, setEditingFuncId] = useState(null);
  const [funcForm, setFuncForm] = useState(emptyFuncForm);
  const [funcCustos, setFuncCustos] = useState([]);
  const [novaOperacao, setNovaOperacao] = useState(false);
  const [textoNovaOperacao, setTextoNovaOperacao] = useState("");

  const emptyReceitaForm = { data: `${monthKey(new Date())}-01`, descricao: "", valor: "" };
  const [showReceitaForm, setShowReceitaForm] = useState(false);
  const [editingReceitaId, setEditingReceitaId] = useState(null);
  const [receitaForm, setReceitaForm] = useState(emptyReceitaForm);
  // Trava de duplo-submit — clique duplo, Enter repetido em qualquer um dos
  // campos, ou os dois juntos, todos chamam submitReceita(); sem isso, cada
  // chamada concorrente virava um INSERT extra (nenhum unique constraint
  // barra duas receitas "iguais" de propósito — podem ser duas notas
  // legítimas do mesmo valor no mesmo dia).
  const [salvandoReceita, setSalvandoReceita] = useState(false);
  // Uma chave por TENTATIVA de lançamento novo — gerada ao abrir "+ Novo
  // lançamento", reenviada igual em qualquer reclique/retry da mesma
  // tentativa (salvandoReceita já impede reclique na prática; isto é a
  // segunda camada, contra retry de rede). Editar não usa (UPDATE por id
  // já é idempotente por natureza).
  const [receitaIdempotencyKey, setReceitaIdempotencyKey] = useState(() => crypto.randomUUID());

  // Previsão Semanal/Capacidade migraram para /previsao e /capacidade
  // (features/previsao, features/capacidade) — só a margem desejada
  // continua aqui, lida pelo card "Meta semanal" do menu lateral.
  const margemDesejada = "20";

  // Custos fixos/pontuais vêm do Supabase (useCustos) — mesma fonte usada
  // em /produtos, /maquinas, /custo-hora, /previsao, /capacidade. O
  // `fixedCosts`/`variableEntries` local (useState acima) continua
  // existindo só para backup/restauração do blob legado.
  const activeFixed = useMemo(() => custosHook.fixedCosts.filter((f) => f.ativo), [custosHook.fixedCosts]);

  const filteredVariable = useMemo(
    () => custosHook.variableEntries.filter((e) => e.mes === currentMonth).sort((a, b) => b.valor - a.valor),
    [custosHook.variableEntries, currentMonth]
  );

  const totalFixo = useMemo(() => calcularTotalFixoAtivo(custosHook.fixedCosts), [custosHook.fixedCosts]);
  const totalVariavel = useMemo(() => filteredVariable.reduce((s, e) => s + Number(e.valor || 0), 0), [filteredVariable]);
  const total = totalFixo + totalVariavel;

  const porCategoria = useMemo(() => {
    const map = {};
    activeFixed.forEach((f) => { map[f.categoria] = (map[f.categoria] || 0) + Number(f.valor || 0); });
    filteredVariable.forEach((e) => { map[e.categoria] = (map[e.categoria] || 0) + Number(e.valor || 0); });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [activeFixed, filteredVariable]);

  const maxCategoria = porCategoria.length ? porCategoria[0][1] : 1;

  // ---- custos fixos ----
  const [salvandoFixed, setSalvandoFixed] = useState(false);
  function resetFixedForm() {
    setFixedForm(emptyForm);
    setEditingFixedId(null);
    setShowFixedForm(false);
  }
  async function submitFixed() {
    if (salvandoFixed) return;
    if (!fixedForm.descricao.trim() || !fixedForm.valor) return;
    setSalvandoFixed(true);
    try {
      const valorNum = toNumber(fixedForm.valor);
      const payload = { descricao: fixedForm.descricao, categoria: fixedForm.categoria, valor: valorNum };
      const ok = editingFixedId
        ? await custosHook.atualizarFixedCost(editingFixedId, payload)
        : await custosHook.criarFixedCost(payload);
      if (ok) resetFixedForm();
    } finally {
      setSalvandoFixed(false);
    }
  }
  function editFixed(f) {
    setFixedForm({ descricao: f.descricao, categoria: f.categoria, valor: String(f.valor) });
    setEditingFixedId(f.id);
    setShowFixedForm(true);
  }
  async function confirmNovaCategoriaFixed() {
    const nome = await cadastrosBase.criarCategoria(textoNovaCategoriaFixed);
    if (nome) setFixedForm((f) => ({ ...f, categoria: nome }));
    setTextoNovaCategoriaFixed("");
    setNovaCategoriaFixed(false);
  }
  function toggleFixedAtivo(id) {
    custosHook.alternarFixedCostAtivo(id);
  }
  function deleteFixed(id) {
    return custosHook.removerFixedCost(id);
  }

  // ---- custos pontuais ----
  const [salvandoVar, setSalvandoVar] = useState(false);
  function resetVarForm() {
    setVarForm(emptyForm);
    setEditingVarId(null);
    setShowVarForm(false);
  }
  async function submitVar() {
    if (salvandoVar) return;
    if (!varForm.descricao.trim() || !varForm.valor) return;
    setSalvandoVar(true);
    try {
      const valorNum = toNumber(varForm.valor);
      const ok = editingVarId
        ? await custosHook.atualizarVariableEntry(editingVarId, { mes: currentMonth, descricao: varForm.descricao, categoria: varForm.categoria, valor: valorNum })
        : await custosHook.criarVariableEntry({ mes: currentMonth, descricao: varForm.descricao, categoria: varForm.categoria, valor: valorNum });
      if (ok) resetVarForm();
    } finally {
      setSalvandoVar(false);
    }
  }
  async function confirmNovaCategoriaVar() {
    const nome = await cadastrosBase.criarCategoria(textoNovaCategoriaVar);
    if (nome) setVarForm((f) => ({ ...f, categoria: nome }));
    setTextoNovaCategoriaVar("");
    setNovaCategoriaVar(false);
  }
  function editVar(entry) {
    setVarForm({ descricao: entry.descricao, categoria: entry.categoria, valor: String(entry.valor) });
    setEditingVarId(entry.id);
    setShowVarForm(true);
  }
  function deleteVar(id) {
    return custosHook.removerVariableEntry(id);
  }

  // ---- funcionários ----
  // Funcionários + custos vêm do Supabase (useFuncionarios) — mesma fonte
  // usada em /produtos, /maquinas, /custo-hora, /previsao, /capacidade.
  // O `funcionarios` local (useState acima) continua existindo só para
  // backup/restauração do blob legado (fora do escopo desta etapa).
  const funcionariosAtivos = useMemo(() => funcionariosHook.funcionarios.filter((f) => f.ativo), [funcionariosHook.funcionarios]);

  const custoMensalFunc = calcularCustoMensalFuncionario;
  const totalCustoFuncionariosAtivos = useMemo(
    () => calcularTotalCustoFuncionariosAtivos(funcionariosAtivos),
    [funcionariosAtivos]
  );

  // horas produtivas: derivadas dos períodos de trabalho reais (M1, M2, M3, T1, T2, T3)
  // — periodos/diasUteis vêm do Supabase (cadastrosBase), mesma fonte usada
  // em /custo-hora, pra não divergir do que aquela tela mostra.
  const periodosComDuracao = useMemo(() => calcularPeriodosComDuracao(cadastrosBase.periodos), [cadastrosBase.periodos]);
  const periodosValidos = useMemo(() => filtrarPeriodosValidos(periodosComDuracao), [periodosComDuracao]);
  const horasPorDiaCalc = useMemo(() => calcularHorasPorDia(periodosValidos), [periodosValidos]);

  const horasProdutivasFuncionario = useMemo(() => horasPorDiaCalc * toNumber(cadastrosBase.diasUteis), [horasPorDiaCalc, cadastrosBase.diasUteis]);

  const { custoHoraEmpresa, rateioPorHora } = useMemo(
    () => calcularCustoHoraEOperacoes(funcionariosHook.funcionarios, custosHook.fixedCosts, horasPorDiaCalc, cadastrosBase.diasUteis),
    [funcionariosHook.funcionarios, custosHook.fixedCosts, horasPorDiaCalc, cadastrosBase.diasUteis]
  );
  function custoHoraIndividual(f) {
    return calcularCustoHoraIndividual(custoMensalFunc(f), horasProdutivasFuncionario);
  }
  function custoHoraSittech(f) {
    return calcularCustoHoraSittech(custoHoraIndividual(f), rateioPorHora);
  }

  function resetFuncForm() {
    setFuncForm(emptyFuncForm);
    setFuncCustos([]);
    setEditingFuncId(null);
    setShowFuncForm(false);
  }
  function addFuncCustoItem() {
    setFuncCustos([...funcCustos, { id: uid(), descricao: "", valor: "" }]);
  }
  function updateFuncCustoItem(id, field, value) {
    setFuncCustos(funcCustos.map((c) => (c.id === id ? { ...c, [field]: value } : c)));
  }
  function removeFuncCustoItem(id) {
    setFuncCustos(funcCustos.filter((c) => c.id !== id));
  }
  const funcCustosTotalPreview = useMemo(
    () => toNumber(funcForm.salarioBase) + funcCustos.reduce((s, c) => s + toNumber(c.valor), 0),
    [funcCustos, funcForm.salarioBase]
  );
  async function submitFunc() {
    if (!funcForm.nome.trim()) return;
    const custosLimpos = funcCustos
      .filter((c) => c.descricao.trim() && c.valor)
      .map((c) => ({ descricao: c.descricao.trim(), valor: toNumber(c.valor) }));
    const payload = {
      nome: funcForm.nome.trim(),
      operacao: funcForm.operacao,
      salarioBase: toNumber(funcForm.salarioBase),
      custos: custosLimpos,
    };
    if (editingFuncId) {
      await funcionariosHook.atualizarFuncionario(editingFuncId, payload);
    } else {
      await funcionariosHook.criarFuncionario(payload);
    }
    resetFuncForm();
  }
  function editFunc(f) {
    setFuncForm({ nome: f.nome, operacao: f.operacao, salarioBase: String(f.salarioBase || "") });
    setFuncCustos(f.custos.map((c) => ({ ...c })));
    setEditingFuncId(f.id);
    setShowFuncForm(true);
  }
  async function confirmNovaOperacao() {
    const nome = await cadastrosBase.criarOperacao(textoNovaOperacao);
    if (nome) setFuncForm((f) => ({ ...f, operacao: nome }));
    setTextoNovaOperacao("");
    setNovaOperacao(false);
  }
  // Ativo / Inativo é UM conceito só. "Excluir funcionário" = DESATIVAR (histórico preservado): somente administrador, pelo backend
  // (desativar_funcionario / reativar_funcionario). O navegador NUNCA faz UPDATE de `ativo` nem DELETE direto em `funcionarios`.
  const [funcSituacao, setFuncSituacao] = useState(null); // { id, modo: "desativar" | "reativar" }
  const [funcFiltro, setFuncFiltro] = useState("ativos"); // ativos | inativos | todos (padrão: ativos)
  // Unificar cadastro duplicado (ou remover cadastro VAZIO): fluxo separado, também só administrador.
  const [funcExcluindoId, setFuncExcluindoId] = useState(null);
  const ehAdmin = usuarioLogado?.papel === "admin";
  function deleteFunc(id) {
    if (!ehAdmin) return;
    setFuncExcluindoId(id);
  }
  function mudarSituacaoFunc(id, modo) {
    if (!ehAdmin) return;
    setFuncSituacao({ id, modo });
  }
  // nomes repetidos: o card mostra a data de cadastro para diferenciar os cadastros
  const nomesRepetidos = (() => {
    const cont = new Map();
    funcionariosHook.funcionarios.forEach((f) => { const k = f.nome.trim().toLowerCase(); cont.set(k, (cont.get(k) || 0) + 1); });
    return new Set([...cont].filter(([, n]) => n > 1).map(([k]) => k));
  })();
  function duplicateFunc(f) {
    funcionariosHook.duplicarFuncionario(f);
  }

  // ---- faturamento mensal ----
  function formatDataBR(iso) {
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
  }
  // Faturamento/receitas vêm do Supabase (useFaturamentos) — o
  // `faturamentos` local (useState acima) continua existindo só para
  // backup/restauração do blob legado.
  const fatAtual = useMemo(
    () => faturamentosHook.faturamentos.find((f) => f.mes === currentMonth) || { mes: currentMonth, receitas: [], numFuncionarios: "", custoFuncionariosTotal: "", custoFixoTotal: "" },
    [faturamentosHook.faturamentos, currentMonth]
  );
  const receitasDoMes = useMemo(
    () => [...fatAtual.receitas].sort((a, b) => a.data.localeCompare(b.data)),
    [fatAtual]
  );
  const faturamentoBruto = useMemo(() => receitasDoMes.reduce((s, r) => s + Number(r.valor || 0), 0), [receitasDoMes]);
  const impostoMes = faturamentoBruto * 0.09;
  const custoTotalMes = toNumber(fatAtual.custoFuncionariosTotal) + toNumber(fatAtual.custoFixoTotal);
  const lucroLiquidoMes = faturamentoBruto - impostoMes - custoTotalMes;
  const lucroLiquidoPctMes = faturamentoBruto > 0 ? (lucroLiquidoMes / faturamentoBruto) * 100 : 0;

  function resetReceitaForm() {
    setReceitaForm({ data: `${currentMonth}-01`, descricao: "", valor: "" });
    setEditingReceitaId(null);
    setShowReceitaForm(false);
    // Fecha o formulário (sucesso OU cancelar) sempre encerra a tentativa
    // atual — a próxima receita nova precisa de uma chave própria, senão
    // reaproveitaria a chave de uma tentativa cancelada/abandonada e um
    // upsert(onConflict: idempotency_key) futuro poderia sobrescrever a
    // linha errada em vez de inserir uma nova.
    setReceitaIdempotencyKey(crypto.randomUUID());
  }
  async function submitReceita() {
    if (salvandoReceita) return;
    if (!receitaForm.data || !receitaForm.valor) return;
    setSalvandoReceita(true);
    try {
      const valorNum = toNumber(receitaForm.valor);
      const ok = await faturamentosHook.salvarReceita({
        id: editingReceitaId || undefined, data: receitaForm.data, descricao: receitaForm.descricao.trim(), valor: valorNum,
        idempotencyKey: editingReceitaId ? undefined : receitaIdempotencyKey,
      });
      // Só fecha/limpa o formulário se realmente salvou — em erro, mantém
      // o formulário aberto com os dados digitados (o erro já aparece no
      // banner de faturamentosHook.erro) em vez de descartar silenciosamente.
      if (ok) {
        resetReceitaForm();
      }
    } finally {
      setSalvandoReceita(false);
    }
  }
  function editReceita(r) {
    setReceitaForm({ data: r.data, descricao: r.descricao || "", valor: String(r.valor) });
    setEditingReceitaId(r.id);
    setShowReceitaForm(true);
  }
  async function deleteReceita(id) {
    return faturamentosHook.removerReceita(id);
  }
  // Fase 9 (G1): confirmação nomeando o registro e a consequência. Valor só aparece para quem já o via (oculto()).
  function renderConfirmacaoExclusao() {
    const e = exclusaoPendente;
    if (!e) return null;
    const valor = oculto(verPainelFinanceiro, formatBRL(e.valor));
    const cfg = e.tipo === "fixo"
      ? {
          titulo: `Excluir o custo fixo "${e.nome}"?`,
          consequencia: <>O custo fixo <b>{e.nome}</b> ({valor}) é apagado de vez e deixa de entrar nos totais de custo; não dá para desfazer. Para só parar de contar, use <b>Pausar</b>.</>,
          rotulo: "Excluir custo fixo",
          executar: () => deleteFixed(e.id),
          erro: custosHook.erro,
        }
      : e.tipo === "pontual"
        ? {
            titulo: `Excluir o custo pontual "${e.nome}"?`,
            consequencia: <>O custo pontual <b>{e.nome}</b> ({valor}) de {monthLabel(currentMonth)} é apagado de vez e deixa de entrar nos custos do mês; não dá para desfazer.</>,
            rotulo: "Excluir custo pontual",
            executar: () => deleteVar(e.id),
            erro: custosHook.erro,
          }
        : {
            titulo: `Excluir o lançamento "${e.nome}" de ${formatDataBR(e.data)}?`,
            consequencia: <>O lançamento <b>{e.nome}</b> de {formatDataBR(e.data)} ({valor}) é apagado de vez e sai do faturamento bruto do mês; não dá para desfazer.</>,
            rotulo: "Excluir lançamento",
            executar: () => deleteReceita(e.id),
            erro: faturamentosHook.erro,
          };
    return (
      <ConfirmarAcao
        titulo={cfg.titulo}
        consequencia={cfg.consequencia}
        rotuloConfirmar={cfg.rotulo}
        onConfirmar={cfg.executar}
        onFechar={() => setExclusaoPendente(null)}
        mensagemFalha={cfg.erro ? `${cfg.erro} Nada foi excluído.` : "Não foi possível excluir. Nada foi excluído."}
      />
    );
  }
  async function updateFatCampos(campos) {
    await faturamentosHook.atualizarCamposMes(currentMonth, campos);
  }
  async function preencherComDadosAtuais() {
    if (!verCustoPessoal) return; // nunca grava 0 por falta de permissão (B2/O1)
    await updateFatCampos({
      numFuncionarios: String(funcionariosAtivos.length),
      custoFuncionariosTotal: String(Math.round(totalCustoFuncionariosAtivos * 100) / 100),
      custoFixoTotal: String(Math.round(totalFixo * 100) / 100),
    });
  }
  const historicoFaturamento = useMemo(() => {
    return [...faturamentosHook.faturamentos]
      .filter((f) => f.receitas.length > 0 || f.custoFuncionariosTotal || f.custoFixoTotal)
      .sort((a, b) => a.mes.localeCompare(b.mes))
      .map((f) => {
        const bruto = f.receitas.reduce((s, r) => s + Number(r.valor || 0), 0);
        const imposto = bruto * 0.09;
        const custoTotal = toNumber(f.custoFuncionariosTotal) + toNumber(f.custoFixoTotal);
        const lucro = bruto - imposto - custoTotal;
        const pct = bruto > 0 ? (lucro / bruto) * 100 : 0;
        return { mes: f.mes, bruto, custoTotal, lucro, pct };
      });
  }, [faturamentosHook.faturamentos]);

  // ---- painel BI ----
  const [biFiltroModo, setBiFiltroModo] = useState("todos"); // 'todos' | 'mes' | 'intervalo'
  const [biMes, setBiMes] = useState(currentMonth);
  const [biMesInicio, setBiMesInicio] = useState(currentMonth);
  const [biMesFim, setBiMesFim] = useState(currentMonth);

  const [textoImportFunc, setTextoImportFunc] = useState("");
  const [resultadoImportFunc, setResultadoImportFunc] = useState("");
  const [textoImportFatMeses, setTextoImportFatMeses] = useState("");
  const [resultadoImportFatMeses, setResultadoImportFatMeses] = useState("");
  const [textoImportReceitas, setTextoImportReceitas] = useState("");
  const [resultadoImportReceitas, setResultadoImportReceitas] = useState("");
  const [backupTexto, setBackupTexto] = useState("");

  const dadosBITodos = useMemo(() => {
    return [...faturamentosHook.faturamentos]
      .filter((f) => f.receitas.length > 0 || f.custoFuncionariosTotal || f.custoFixoTotal)
      .sort((a, b) => a.mes.localeCompare(b.mes))
      .map((f) => {
        const bruto = f.receitas.reduce((s, r) => s + Number(r.valor || 0), 0);
        const custoFunc = toNumber(f.custoFuncionariosTotal);
        const custoFixo = toNumber(f.custoFixoTotal);
        const custoTotal = custoFunc + custoFixo;
        const imposto = bruto * 0.09;
        const lucro = bruto - imposto - custoTotal;
        const margem = bruto > 0 ? (lucro / bruto) * 100 : 0;
        const numFunc = toNumber(f.numFuncionarios);
        const custoMedioFunc = numFunc > 0 ? custoFunc / numFunc : 0;
        return {
          mes: f.mes,
          mesLabel: monthLabelShort(f.mes),
          bruto, custoFunc, custoFixo, custoTotal, imposto, lucro, margem, numFunc, custoMedioFunc,
        };
      });
  }, [faturamentosHook.faturamentos]);

  const dadosBI = useMemo(() => {
    if (biFiltroModo === "mes") return dadosBITodos.filter((d) => d.mes === biMes);
    if (biFiltroModo === "intervalo") {
      const [inicio, fim] = biMesInicio <= biMesFim ? [biMesInicio, biMesFim] : [biMesFim, biMesInicio];
      return dadosBITodos.filter((d) => d.mes >= inicio && d.mes <= fim);
    }
    return dadosBITodos;
  }, [dadosBITodos, biFiltroModo, biMes, biMesInicio, biMesFim]);

  const totalBrutoAcumulado = useMemo(() => dadosBI.reduce((s, d) => s + d.bruto, 0), [dadosBI]);
  const totalLucroAcumulado = useMemo(() => dadosBI.reduce((s, d) => s + d.lucro, 0), [dadosBI]);
  const margemMediaBI = dadosBI.length ? dadosBI.reduce((s, d) => s + d.margem, 0) / dadosBI.length : 0;
  const melhorMesBI = dadosBI.length ? dadosBI.reduce((a, b) => (b.lucro > a.lucro ? b : a)) : null;
  const piorMesBI = dadosBI.length ? dadosBI.reduce((a, b) => (b.lucro < a.lucro ? b : a)) : null;
  const pieCategoriasBI = useMemo(() => porCategoria.map(([name, value]) => ({ name, value })), [porCategoria]);

  const [tipoGraficoBrutoCusto, setTipoGraficoBrutoCusto] = useState("bar");
  const [tipoGraficoLucro, setTipoGraficoLucro] = useState("bar");
  const [tipoGraficoMargem, setTipoGraficoMargem] = useState("line");
  const [tipoGraficoComposicao, setTipoGraficoComposicao] = useState("bar");
  const [tipoGraficoFuncionarios, setTipoGraficoFuncionarios] = useState("line");
  const [tipoGraficoCustoMedio, setTipoGraficoCustoMedio] = useState("line");

  function renderTimeSeriesChart({ tipo, data, series, yTickFormatter, unit, stacked }) {
    const grid = <CartesianGrid strokeDasharray="3 3" stroke={paletaGrafico(tema).grade} vertical={false} />;
    const xAxis = <XAxis dataKey="mesLabel" {...eixoProps(tema)} minTickGap={8} padding={{ left: 6, right: 18 }} />;
    const yAxis = <YAxis {...eixoProps(tema)} axisLine={false} width={52} tickFormatter={yTickFormatter} allowDecimals={unit === "number" ? false : undefined} />;
    const tooltip = <Tooltip content={<BITooltip unit={unit} />} cursor={tipo === "bar" ? { fill: paletaGrafico(tema).cursor } : { stroke: paletaGrafico(tema).linhaZero, strokeDasharray: "3 3" }} />;
    const legend = series.length > 1 ? <Legend {...legendaProps(tema)} /> : null;

    if (tipo === "line") {
      return (
        <LineChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          {grid}{xAxis}{yAxis}{tooltip}{legend}
          {data.some((d) => d.mes === mesAtualReal) ? <ReferenceLine x={monthLabelShort(mesAtualReal)} stroke={paletaGrafico(tema).linhaZero} strokeDasharray="4 3" label={{ value: "parcial", position: "insideTopRight", fill: paletaGrafico(tema).eixo, fontSize: 11 }} /> : null}
          {series.map((s) => (
            <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} dot={{ r: 4, fill: s.color, stroke: paletaGrafico(tema).superficie, strokeWidth: 2 }} activeDot={{ r: 6, stroke: paletaGrafico(tema).superficie, strokeWidth: 2 }} />
          ))}
        </LineChart>
      );
    }
    if (tipo === "area") {
      return (
        <AreaChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          {grid}{xAxis}{yAxis}{tooltip}{legend}
          {data.some((d) => d.mes === mesAtualReal) ? <ReferenceLine x={monthLabelShort(mesAtualReal)} stroke={paletaGrafico(tema).linhaZero} strokeDasharray="4 3" label={{ value: "parcial", position: "insideTopRight", fill: paletaGrafico(tema).eixo, fontSize: 11 }} /> : null}
          {series.map((s) => (
            <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} fill={s.color} fillOpacity={stacked ? 0.55 : 0.18} stackId={stacked ? "a" : undefined} />
          ))}
        </AreaChart>
      );
    }
    return (
      <BarChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        {grid}{xAxis}{yAxis}{tooltip}{legend}
        {data.some((d) => d.mes === mesAtualReal) ? <ReferenceLine x={monthLabelShort(mesAtualReal)} stroke={paletaGrafico(tema).linhaZero} strokeDasharray="4 3" label={{ value: "parcial", position: "insideTopRight", fill: paletaGrafico(tema).eixo, fontSize: 11 }} /> : null}
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={stacked ? 0 : [4, 4, 0, 0]} maxBarSize={44} stroke={stacked ? paletaGrafico(tema).superficie : undefined} strokeWidth={stacked ? 2 : 0} stackId={stacked ? "a" : undefined} />
        ))}
      </BarChart>
    );
  }

  function renderLucroChart(tipo) {
    const grid = <CartesianGrid strokeDasharray="3 3" stroke={paletaGrafico(tema).grade} vertical={false} />;
    const xAxis = <XAxis dataKey="mesLabel" {...eixoProps(tema)} minTickGap={8} padding={{ left: 6, right: 18 }} />;
    const yAxis = <YAxis {...eixoProps(tema)} axisLine={false} width={52} tickFormatter={eixoMilharesBRL(0)} />;
    const tooltip = <Tooltip content={<BITooltip unit="currency" />} cursor={tipo === "bar" ? { fill: paletaGrafico(tema).cursor } : { stroke: paletaGrafico(tema).linhaZero, strokeDasharray: "3 3" }} />;
    const ref = <ReferenceLine y={0} stroke={paletaGrafico(tema).linhaZero} strokeWidth={1.5} />;
    if (tipo === "line") {
      return (
        <LineChart data={dadosBI} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          {grid}{xAxis}{yAxis}{tooltip}{ref}
          {dadosBI.some((d) => d.mes === mesAtualReal) ? <ReferenceLine x={monthLabelShort(mesAtualReal)} stroke={paletaGrafico(tema).linhaZero} strokeDasharray="4 3" label={{ value: "parcial", position: "insideTopRight", fill: paletaGrafico(tema).eixo, fontSize: 11 }} /> : null}
          <Line type="monotone" dataKey="lucro" name="Lucro líquido" stroke={paletaGrafico(tema).lucro} strokeWidth={2} dot={dotPorMargem} activeDot={{ r: 6 }} />
        </LineChart>
      );
    }
    if (tipo === "area") {
      return (
        <AreaChart data={dadosBI} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          {grid}{xAxis}{yAxis}{tooltip}{ref}
          {dadosBI.some((d) => d.mes === mesAtualReal) ? <ReferenceLine x={monthLabelShort(mesAtualReal)} stroke={paletaGrafico(tema).linhaZero} strokeDasharray="4 3" label={{ value: "parcial", position: "insideTopRight", fill: paletaGrafico(tema).eixo, fontSize: 11 }} /> : null}
          <Area type="monotone" dataKey="lucro" name="Lucro líquido" stroke={paletaGrafico(tema).lucro} strokeWidth={2} fill={paletaGrafico(tema).lucro} fillOpacity={0.18} dot={dotPorMargem} />
        </AreaChart>
      );
    }
    return (
      <BarChart data={dadosBI} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        {grid}{xAxis}{yAxis}{tooltip}{ref}
        {dadosBI.some((d) => d.mes === mesAtualReal) ? <ReferenceLine x={monthLabelShort(mesAtualReal)} stroke={paletaGrafico(tema).linhaZero} strokeDasharray="4 3" label={{ value: "parcial", position: "insideTopRight", fill: paletaGrafico(tema).eixo, fontSize: 11 }} /> : null}
        <Bar dataKey="lucro" name="Lucro líquido" radius={[4, 4, 0, 0]} maxBarSize={44}>
          {dadosBI.map((d, i) => <Cell key={i} fill={corEstadoGrafico(tema, d.margem < 0 ? cores.danger : d.margem < 20 ? cores.warning : cores.accent, cores)} />)}
        </Bar>
      </BarChart>
    );
  }

  function renderMargemChart(tipo) {
    const grid = <CartesianGrid strokeDasharray="3 3" stroke={paletaGrafico(tema).grade} vertical={false} />;
    const xAxis = <XAxis dataKey="mesLabel" {...eixoProps(tema)} minTickGap={8} padding={{ left: 6, right: 18 }} />;
    const yAxis = <YAxis {...eixoProps(tema)} axisLine={false} width={52} tickFormatter={(v) => `${numeroBR(v)}%`} />;
    const tooltip = <Tooltip content={<BITooltip unit="percent" />} cursor={tipo === "bar" ? { fill: paletaGrafico(tema).cursor } : { stroke: paletaGrafico(tema).linhaZero, strokeDasharray: "3 3" }} />;
    const faixas = (
      <>
        <ReferenceArea y1={-1000} y2={0} fill={paletaGrafico(tema).critico} fillOpacity={0.08} ifOverflow="hidden" />
        <ReferenceArea y1={0} y2={20} fill={paletaGrafico(tema).atencao} fillOpacity={0.12} ifOverflow="hidden" />
        <ReferenceArea y1={20} y2={1000} fill={paletaGrafico(tema).saudavel} fillOpacity={0.08} ifOverflow="hidden" />
        <ReferenceLine y={20} stroke={paletaGrafico(tema).atencao} strokeWidth={1.5} strokeDasharray="5 3" />
        <ReferenceLine y={0} stroke={paletaGrafico(tema).linhaZero} strokeWidth={1.5} />
        {dadosBI.some((d) => d.mes === mesAtualReal) ? <ReferenceLine x={monthLabelShort(mesAtualReal)} stroke={paletaGrafico(tema).linhaZero} strokeDasharray="4 3" label={{ value: "parcial", position: "insideTopRight", fill: paletaGrafico(tema).eixo, fontSize: 11 }} /> : null}
      </>
    );
    if (tipo === "line") {
      return (
        <LineChart data={dadosBI} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          {grid}{faixas}{xAxis}{yAxis}{tooltip}
          <Line type="monotone" dataKey="margem" name="Margem de lucro" stroke={paletaGrafico(tema).lucro} strokeWidth={2} dot={dotPorMargem} activeDot={{ r: 6 }} />
        </LineChart>
      );
    }
    if (tipo === "area") {
      return (
        <AreaChart data={dadosBI} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          {grid}{faixas}{xAxis}{yAxis}{tooltip}
          <Area type="monotone" dataKey="margem" name="Margem de lucro" stroke={paletaGrafico(tema).lucro} strokeWidth={2} fill={paletaGrafico(tema).lucro} fillOpacity={0.18} dot={dotPorMargem} />
        </AreaChart>
      );
    }
    return (
      <BarChart data={dadosBI} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        {grid}{faixas}{xAxis}{yAxis}{tooltip}
        <Bar dataKey="margem" name="Margem de lucro" radius={[4, 4, 0, 0]} maxBarSize={44}>
          {dadosBI.map((d, i) => <Cell key={i} fill={corEstadoGrafico(tema, corHexPorMargem(d.margem), cores)} />)}
        </Bar>
      </BarChart>
    );
  }

  // ---- cores de alerta pra números críticos ----
  function corHexPorMargem(pct) {
    if (pct < 0) return cores.danger;
    if (pct < 20) return cores.warning;
    return cores.accent;
  }
  function dotPorMargem(props) {
    const { cx, cy, payload } = props;
    if (cx == null || cy == null) return null;
    const cor = corHexPorMargem(payload.margem);
    return (
      <g key={`dot-${payload.mes}`}>
        <circle cx={cx} cy={cy} r={4.5} fill={corEstadoGrafico(tema, cor, cores)} stroke={paletaGrafico(tema).superficie} strokeWidth={2} />
      </g>
    );
  }

  // ---- meta de faturamento por margem desejada ----
  const custoTotalMensalAtual = totalFixo + totalCustoFuncionariosAtivos;
  const { metaInvalida, faturamentoSemanalNecessario } = useMemo(
    () => calcularMetaFaturamento(custoTotalMensalAtual, toNumber(margemDesejada)),
    [custoTotalMensalAtual, margemDesejada]
  );

  // ---- ponto de equilíbrio (breakeven, margem 0%) ----
  const faturamentoBreakevenMensal = custoTotalMensalAtual / 0.91; // 1 - 9% de imposto
  const faturamentoBreakevenSemanal = faturamentoBreakevenMensal / (52 / 12);

  // ---- visão geral (início) ----
  const mesAtualReal = monthKey(new Date());
  const mesAnteriorReal = shiftMonth(mesAtualReal, -1);
  const dadosMesAtual = dadosBITodos.find((d) => d.mes === mesAtualReal) || null;
  const dadosMesAnterior = dadosBITodos.find((d) => d.mes === mesAnteriorReal) || null;
  const crescimentoFaturamento =
    dadosMesAnterior && dadosMesAnterior.bruto > 0 && dadosMesAtual
      ? ((dadosMesAtual.bruto - dadosMesAnterior.bruto) / dadosMesAnterior.bruto) * 100
      : null;
  const crescimentoLucro =
    dadosMesAnterior && dadosMesAnterior.lucro !== 0 && dadosMesAtual
      ? ((dadosMesAtual.lucro - dadosMesAnterior.lucro) / Math.abs(dadosMesAnterior.lucro)) * 100
      : null;
  const tendenciaUltimosMeses = useMemo(() => dadosBITodos.slice(-6), [dadosBITodos]);

  const semanaHojeISO = toISODate(mondayOf(new Date()));
  const semanaHojeRec = previsoesHook.previsoes.find((p) => p.semanaInicio === semanaHojeISO) || { itens: [], itensRealizados: [] };
  const previstoSemanaHoje = semanaHojeRec.itens.reduce((s, it) => s + it.quantidade * it.valorUnitario, 0);
  const realizadoSemanaHoje = (semanaHojeRec.itensRealizados || []).reduce((s, it) => s + it.quantidade * it.valorUnitario, 0);
  const metaSemanalUsaPrevisto = previstoSemanaHoje > 0;
  // Fase 9 (H3): só para EXIBIR — distingue "zero calculado" de "sem base", "carregando" e "erro de carga".
  // Nenhuma fórmula muda; quando há base, o valor mostrado é exatamente o de antes.
  const custosCarregando = custosHook.loading || funcionariosHook.loading;
  // erro só conta quando não há nada carregado (o `erro` dos hooks também guarda falhas de gravação).
  const custosComErro = Boolean(custosHook.erro || funcionariosHook.erro) && custoTotalMensalAtual === 0;
  const semCustosCadastrados = !custosCarregando && !custosComErro && custoTotalMensalAtual === 0;
  const equilibrioSemBase = custosCarregando || custosComErro || semCustosCadastrados;
  const motivoEquilibrioSemBase = custosCarregando ? "carregando os custos…" : custosComErro ? "não foi possível carregar os custos" : "sem custos cadastrados";
  const temPrevisaoSemanaHoje = previsoesHook.previsoes.some((p) => p.semanaInicio === semanaHojeISO);
  const semanaSemBase = previsoesHook.loading || !temPrevisaoSemanaHoje;
  const motivoSemanaSemBase = previsoesHook.loading ? "carregando a previsão…" : previsoesHook.erro ? "não foi possível carregar a previsão" : "nenhuma previsão lançada nesta semana";
  const temHorasProdutivas = horasProdutivasFuncionario > 0 && funcionariosAtivos.length > 0;
  const metaSemanalFinal = metaSemanalUsaPrevisto ? previstoSemanaHoje : faturamentoSemanalNecessario;

  // ---- backup completo (só exportar — ver painel "Restaurar backup" na
  // aba "Importar dados" pra explicação de por que a restauração foi
  // removida) ----
  // Lê direto dos hooks Supabase (mesma fonte que a tela usa pra exibir),
  // nunca de estado local — assim o backup gerado sempre reflete os dados
  // reais do banco no momento do clique, não uma cópia potencialmente
  // desatualizada.
  function gerarBackupTexto() {
    return serializeBackup({
      fixedCosts: custosHook.fixedCosts,
      variableEntries: custosHook.variableEntries,
      categorias: cadastrosBase.categorias,
      operacoes: cadastrosBase.operacoes,
      funcionarios: funcionariosHook.funcionarios,
      periodos: cadastrosBase.periodos,
      diasUteis: cadastrosBase.diasUteis,
      diasUteisSemana: cadastrosBase.diasUteisSemana,
      faturamentos: faturamentosHook.faturamentos,
      produtos: produtosHook.produtos,
      maquinas: maquinasHook.maquinas,
      previsoes: previsoesHook.previsoes,
    });
  }
  function handleGerarBackup() {
    setBackupTexto(gerarBackupTexto());
  }
  async function handleCopiarBackup() {
    const texto = backupTexto || gerarBackupTexto();
    try {
      await navigator.clipboard.writeText(texto);
      setBackupTexto(texto);
    } catch (e) {
      // clipboard pode falhar (ex: Safari) — o texto já fica na caixa pra selecionar/copiar na mão
      setBackupTexto(texto);
    }
  }
  function handleBaixarBackup() {
    const texto = backupTexto || gerarBackupTexto();
    setBackupTexto(texto);
    const blob = new Blob([texto], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sittech-backup-${toISODate(new Date())}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ---- importação em massa ----
  // funcionário novo -> Supabase; operação reaproveitada se já existe,
  // criada no Supabase (nunca só no blob) se não existir — mesma regra de
  // dedupe de sempre, via cadastrosBase.criarOperacao.
  async function importarFuncionarios() {
    const linhas = textoImportFunc.split("\n").map((l) => l.trim()).filter(Boolean);
    let count = 0;
    for (const linha of linhas) {
      const partes = linha.split(";").map((p) => p.trim());
      if (partes.length < 3 || !partes[0]) continue;
      const [nome, operacao, salarioBase, ...resto] = partes;
      const custos = resto
        .filter(Boolean)
        .map((item) => {
          const [desc, val] = item.split(":");
          return { descricao: (desc || "").trim(), valor: toNumber(val) };
        })
        .filter((c) => c.descricao);
      const opDesejada = operacao || cadastrosBase.operacoes[0] || "Produção";
      const opFinal = await cadastrosBase.criarOperacao(opDesejada);
      const criado = await funcionariosHook.criarFuncionario({
        nome, operacao: opFinal || opDesejada, salarioBase: toNumber(salarioBase), custos,
      });
      if (criado) count++;
    }
    setResultadoImportFunc(count > 0 ? `${count} funcionário(s) importado(s).` : "Nenhuma linha válida encontrada — confira o formato.");
    setTextoImportFunc("");
  }

  async function importarFatMeses() {
    const linhas = textoImportFatMeses.split("\n").map((l) => l.trim()).filter(Boolean);
    let count = 0;
    for (const linha of linhas) {
      const partes = linha.split(";").map((p) => p.trim());
      if (partes.length < 4) continue;
      const [mes, num, custoFunc, custoFixo] = partes;
      if (!/^\d{4}-\d{2}$/.test(mes)) continue;
      const ok = await faturamentosHook.atualizarCamposMes(mes, {
        numFuncionarios: String(toNumber(num)), custoFuncionariosTotal: String(toNumber(custoFunc)), custoFixoTotal: String(toNumber(custoFixo)),
      });
      if (ok) count++;
    }
    setResultadoImportFatMeses(count > 0 ? `${count} mês(es) importado(s).` : "Nenhuma linha válida encontrada — confira o formato (AAAA-MM no início).");
    setTextoImportFatMeses("");
  }

  async function importarReceitas() {
    const linhas = textoImportReceitas.split("\n").map((l) => l.trim()).filter(Boolean);
    let count = 0;
    for (const linha of linhas) {
      const partes = linha.split(";").map((p) => p.trim());
      if (partes.length < 2) continue;
      const [data, valor, descricao] = partes;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) continue;
      const ok = await faturamentosHook.salvarReceita({ data, valor: toNumber(valor), descricao: descricao || "" });
      if (ok) count++;
    }
    setResultadoImportReceitas(count > 0 ? `${count} lançamento(s) importado(s).` : "Nenhuma linha válida encontrada — confira o formato (AAAA-MM-DD no início).");
    setTextoImportReceitas("");
  }

  return (
    <div className="stx-root">
      <GlobalStyles cores={cores} />

      {emModoRecovery ? (
        <RecoveryPasswordScreen
          tema={tema}
          novaSenha={novaSenhaRecovery}
          setNovaSenha={setNovaSenhaRecovery}
          confirmarSenha={confirmarSenhaRecovery}
          setConfirmarSenha={setConfirmarSenhaRecovery}
          mensagem={recoveryMsg}
          salvando={recoverySalvando}
          sucesso={recoverySucesso}
          onSubmit={definirNovaSenhaRecovery}
          onContinuar={concluirRecovery}
        />
      ) : cadastrosBase.loading || funcionariosHook.loading || maquinasHook.loading || produtosHook.loading || previsoesHook.loading || custosHook.loading || faturamentosHook.loading || restaurandoSessao || !autenticado ? (
        <LoginScreen
          loading={restaurandoSessao || (autenticado && (cadastrosBase.loading || funcionariosHook.loading || maquinasHook.loading || produtosHook.loading || previsoesHook.loading || custosHook.loading || faturamentosHook.loading))}
          tema={tema}
          loginUsuario={loginUsuario}
          setLoginUsuario={setLoginUsuario}
          loginSenha={loginSenha}
          setLoginSenha={setLoginSenha}
          loginErro={loginErro}
          loginCarregando={loginCarregando}
          onSubmit={handleLogin}
          campoLogin="email"
        />
      ) : (
      <>
      <div className="stx-layout">
        <Sidebar
          tema={tema}
          abaAtiva={abaAtiva}
          onNavigateTab={setAbaAtiva}
          gruposAbertos={shell.gruposAbertos}
          toggleGrupo={shell.toggleGrupo}
          usuarioLogado={usuarioLogado}
          metaSemanalUsaPrevisto={metaSemanalUsaPrevisto}
          metaInvalida={metaInvalida}
          metaSemanalFinal={metaSemanalFinal}
          formatBRL={formatBRL}
          onMetaClick={() => setAbaAtiva("inicio")}
          onAbrirMinhaConta={abrirMinhaConta}
          onSair={() => handleLogout()}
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
        usuarioLogado={usuarioLogado}
        abaAtiva={abaAtiva}
        onAbrirMenu={shell.abrirGaveta}
      />
      {cadastrosBase.erro && <p className="stx-save-error">{cadastrosBase.erro}</p>}
      {funcionariosHook.erro && <p className="stx-save-error">{funcionariosHook.erro}</p>}
      <EscopoPrecisionD aba={abaAtiva} tema={tema} camada>
      {funcSituacao && ehAdmin && (
        <FuncionarioSituacaoModal
          funcionarioId={funcSituacao.id}
          modo={funcSituacao.modo}
          onFechar={() => setFuncSituacao(null)}
          onConcluido={() => { void funcionariosHook.recarregarFuncionarios(); }}
        />
      )}
      {funcExcluindoId && ehAdmin && (
        <ExcluirFuncionarioModal
          funcionarioId={funcExcluindoId}
          onFechar={() => setFuncExcluindoId(null)}
          onConcluido={() => { void funcionariosHook.recarregarFuncionarios(); }}
        />
      )}
      </EscopoPrecisionD>
      {maquinasHook.erro && <p className="stx-save-error">{maquinasHook.erro}</p>}
      {produtosHook.erro && <p className="stx-save-error">{produtosHook.erro}</p>}
      {previsoesHook.erro && <p className="stx-save-error">{previsoesHook.erro}</p>}
      {custosHook.erro && <p className="stx-save-error">{custosHook.erro}</p>}
      {faturamentosHook.erro && <p className="stx-save-error">{faturamentosHook.erro}</p>}
      <EscopoPrecisionD aba={abaAtiva} tema={tema}>
      {/* Precision UI (Fase 7): Início, Custos mensais, Faturamento mensal e Análise de faturamento têm cabeçalho próprio
          (título, navegação de mês e total) dentro do escopo do design system. */}
      {!["inicio", "custos", "faturamento", "bi"].includes(abaAtiva) && (
      <div className="stx-header">
        <div>
            <h1 className="stx-title">
              {TITULOS_ABA[abaAtiva] || abaAtiva}
            </h1>
        </div>
        <div className="stx-header-right" style={{ display: ["custos", "funcionarios", "faturamento", "bi", "previsao"].includes(abaAtiva) && abaPermitida ? undefined : "none" }}>
          <div className="stx-total-box">
          {abaAtiva === "funcionarios" && (
            <>
              <p className="stx-total-label">Custo funcionários / mês</p>
              <p className="stx-total-value">{formatBRL(totalCustoFuncionariosAtivos)}</p>
              <p className="stx-total-split">{funcionariosAtivos.length} funcionário{funcionariosAtivos.length !== 1 ? "s" : ""} ativo{funcionariosAtivos.length !== 1 ? "s" : ""}</p>
            </>
          )}
          {abaAtiva === "previsao" && verPainelFinanceiro && (
            <>
              <p className="stx-total-label">Previsão da semana</p>
              <p className="stx-total-value">{formatBRL(valorPrevistoSemana)}</p>
              <p className="stx-total-split">realizado {formatBRL(valorRealizadoSemana)} · {pctBR(percentualConcluidoSemana)}</p>
            </>
          )}
        </div>
      </div>
      </div>
      )}

        <div className="stx-content">

      {abaAtiva === "inicio" && (
        // Precision UI (Fase 7, Frente A): Início executivo — financeiro do mês e da semana. Distinto da Visão geral
        // industrial (Produção real): sem console grafite e sem indicadores de chão de fábrica. Mesmos valores e textos.
        <PrecisionRoot theme={tema} fontClassName={archivo.variable} className="pxf-root">
          <div className="pxf-page pxf-inicio" data-f7-tela="inicio">
            <PageHeader
              title={<span data-f7="titulo">Início</span>}
              subtitle={<span data-f7="saudacao" className="pxf-saudacao">Bem-vindo de volta, <span>{usuarioLogado?.nome || loginUsuario}</span>.</span>}
            />

            {!verPainelFinanceiro && (
              // Segurança 03/12: o painel financeiro do Início (lucro, faturamento, meta semanal, previsto/realizado
              // em R$, ponto de equilíbrio, custos) é de Financeiro (ou admin) — mesma regra do card do Sidebar.
              // Os demais perfis continuam entrando no Início (rotas inalteradas), mas sem "R$ 0,00" nem conclusões
              // como "já cobre o ponto de equilíbrio": só o aviso e as contagens.
              <>
                <div className="pxf-aviso"><AvisoPrecoOculto style={{ margin: 0 }} /></div>
                <Secao titulo="Outros indicadores" campo="outros" id="pxf-inicio-outros">
                  <div className="pxf-indicadores">
                    <LinhaValor icone={<Users size={14} />} label="Funcionários ativos" valor={verCustoPessoal ? funcionariosAtivos.length : "—"} />
                    <LinhaValor icone={<Package size={14} />} label="Produtos cadastrados" valor={produtosHook.produtos.filter((p) => p.ativo).length} />
                  </div>
                </Secao>
              </>
            )}

            {verPainelFinanceiro && (
              <>
                <section className="px-plate pxf-resumo" aria-label="Resultado do mês">
                  {/* Fase 8 (E): o resultado é SEMPRE do mês corrente, que ainda está em andamento. Só deixa isso explícito —
                      mesma metodologia de antes (comparação com o mês anterior inteiro), sem projeção. */}
                  <div className="pxf-resumo__periodo" data-f8="periodo">
                    <span className="pxf-resumo__mes">{monthLabel(mesAtualReal)}</span>
                    <Badge tone="warning" icon={<Clock size={13} />}>Mês em andamento</Badge>
                    <span className="pxf-resumo__parcial">
                      Valores parciais, lançados até {formatDataBR(toISODate(new Date()))}
                      {crescimentoFaturamento !== null || crescimentoLucro !== null ? <> · as variações comparam com {monthLabel(mesAnteriorReal)} inteiro</> : null}
                      {" "}· custos do mês entram completos
                    </span>
                  </div>
                  <div className="pxf-resumo__principal">
                    <Leitura
                      campo="lucro"
                      size="hero"
                      label="Lucro líquido do mês"
                      valor={dadosMesAtual ? formatBRL(dadosMesAtual.lucro) : "—"}
                      tom={dadosMesAtual ? tomDaCor(corPorMargemPct(dadosMesAtual.margem)) : "neutral"}
                      sub={dadosMesAtual
                        ? `margem de ${pctBR(dadosMesAtual.margem)} (parcial)${crescimentoLucro !== null ? ` · ${crescimentoLucro >= 0 ? "▲" : "▼"} ${pctBR(Math.abs(crescimentoLucro))} parcial × ${monthLabelShort(mesAnteriorReal)} completo` : ""}`
                        : "sem dados lançados"}
                    />
                    <Leitura
                      campo="bruto"
                      size="lg"
                      label="Faturamento bruto"
                      valor={dadosMesAtual ? formatBRL(dadosMesAtual.bruto) : "—"}
                      sub={crescimentoFaturamento === null
                        ? "receita lançada no mês"
                        : `${crescimentoFaturamento >= 0 ? "▲" : "▼"} ${pctBR(Math.abs(crescimentoFaturamento))} parcial × ${monthLabelShort(mesAnteriorReal)} completo`}
                    />
                  </div>
                  <div className="pxf-resumo__stats" data-f7="stats" role="group" aria-label="Imposto, custos, ponto de equilíbrio e meta semanal">
                    <Leitura stat label="Imposto (9%)" valor={dadosMesAtual ? formatBRL(dadosMesAtual.imposto) : "—"} sub="sobre o bruto" />
                    <Leitura stat label="Custo total" valor={dadosMesAtual ? formatBRL(dadosMesAtual.custoTotal) : "—"} sub="fixos e pessoal" />
                    <Leitura
                      stat
                      label="Ponto de equilíbrio / mês"
                      valor={!verCustoPessoal || equilibrioSemBase ? "—" : formatBRL(faturamentoBreakevenMensal)}
                      tomSub={verCustoPessoal && !equilibrioSemBase && dadosMesAtual && dadosMesAtual.bruto >= faturamentoBreakevenMensal ? "positive" : "neutral"}
                      sub={!verCustoPessoal
                        ? "custo de funcionários oculto"
                        : equilibrioSemBase
                        ? motivoEquilibrioSemBase
                        : dadosMesAtual
                        ? (dadosMesAtual.bruto >= faturamentoBreakevenMensal
                            ? "atingido"
                            : `faltam ${formatBRL(faturamentoBreakevenMensal - dadosMesAtual.bruto)} no mês em andamento`)
                        : "cobre fixo + funcionários + imposto"}
                    />
                    <Leitura
                      stat
                      label="Meta semanal"
                      valor={metaSemanalUsaPrevisto || (!metaInvalida && verCustoPessoal) ? formatBRL(metaSemanalFinal) : "—"}
                      sub={metaSemanalUsaPrevisto ? "da previsão já lançada essa semana" : `pela margem de ${margemDesejada}%`}
                    />
                  </div>
                </section>

                {!verCustoPessoal && <div className="pxf-aviso"><AvisoPrecoOculto style={{ margin: 0 }} texto={AVISO_CUSTO_PESSOAL_OCULTO} /></div>}

                {!dadosMesAtual && (
                  <p className="pxf-nota" data-f7="nota">Ainda não tem faturamento lançado pra {monthLabel(mesAtualReal)}. Lance na aba &quot;Faturamento mensal&quot; pra essa visão ficar completa.</p>
                )}

                <div className="pxf-inicio__meio">
                  <Secao titulo="Tendência dos últimos meses" campo="tendencia" id="pxf-inicio-tendencia" className="pxf-grafico">
                    {tendenciaUltimosMeses.length === 0 ? (
                      <p className="pxf-vazio" data-f7-vazio="">Sem histórico suficiente ainda.</p>
                    ) : (
                      <>
                      <ResponsiveContainer width="100%" height={260}>
                        <AreaChart data={tendenciaUltimosMeses} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke={paletaGrafico(tema).grade} vertical={false} />
                          <XAxis dataKey="mesLabel" {...eixoProps(tema)} minTickGap={8} padding={{ left: 6, right: 18 }} />
                          <YAxis {...eixoProps(tema)} axisLine={false} width={52} tickFormatter={eixoMilharesBRL(0)} />
                          <Tooltip content={<BITooltip unit="currency" />} cursor={{ stroke: paletaGrafico(tema).linhaZero, strokeDasharray: "3 3" }} />
                          <Legend {...legendaProps(tema)} />
                          <ReferenceLine y={0} stroke={paletaGrafico(tema).linhaZero} />
                          {tendenciaUltimosMeses.some((d) => d.mes === mesAtualReal) ? <ReferenceLine x={monthLabelShort(mesAtualReal)} stroke={paletaGrafico(tema).linhaZero} strokeDasharray="4 3" label={{ value: "parcial", position: "insideTopRight", fill: paletaGrafico(tema).eixo, fontSize: 11 }} /> : null}
                          <Area type="monotone" dataKey="bruto" name="Faturamento bruto" stroke={paletaGrafico(tema).serie1} strokeWidth={2} fill={paletaGrafico(tema).serie1} fillOpacity={0} />
                          <Area type="monotone" dataKey="lucro" name="Lucro líquido" stroke={paletaGrafico(tema).lucro} strokeWidth={2} fill={paletaGrafico(tema).lucro} fillOpacity={0} dot={dotPorMargem} />
                        </AreaChart>
                      </ResponsiveContainer>
                      {tendenciaUltimosMeses.some((d) => d.mes === mesAtualReal) ? (
                        <p className="pxf-grafico__nota" data-f8="nota-parcial">{monthLabelShort(mesAtualReal)} está em andamento: o ponto mostra o parcial lançado até agora, não o resultado do mês.</p>
                      ) : null}
                      </>
                    )}
                  </Secao>

                  <Secao titulo="Semana atual" descricao={<span data-f7-periodo="">{weekLabel(semanaHojeISO)}</span>} campo="semana" id="pxf-inicio-semana">
                    <div className="pxf-linhas">
                      <LinhaValor icone={<ClipboardList size={14} />} label="Previsto" valor={semanaSemBase ? "—" : formatBRL(previstoSemanaHoje)} dica={semanaSemBase ? `Previsão semanal: ${motivoSemanaSemBase}` : "Previsão semanal lançada (quantidade × preço de venda)"} />
                      <LinhaValor icone={<TrendingUp size={14} />} label="Realizado" valor={semanaSemBase ? "—" : formatBRL(realizadoSemanaHoje)} dica={semanaSemBase ? `Realizado lançado na Previsão: ${motivoSemanaSemBase}` : "Realizado lançado na Previsão (quantidade × preço) — não é faturamento"} />
                      <LinhaValor icone={<Scale size={14} />} label="Ponto de equilíbrio" valor={!verCustoPessoal || equilibrioSemBase ? "—" : formatBRL(faturamentoBreakevenSemanal)} destaque dica={!verCustoPessoal ? "Ponto de equilíbrio: custo de funcionários oculto para o seu perfil" : equilibrioSemBase ? `Ponto de equilíbrio: ${motivoEquilibrioSemBase}` : "Custos atuais + imposto, por semana — mínimo sem prejuízo"} />
                    </div>
                    {/* B2/O1: sem custo de pessoal não há conclusão ("já cobre"/"faltam") — nada é exibido no lugar do alerta */}
                    {!verCustoPessoal ? null : equilibrioSemBase ? (
                      <p data-f7="alerta" data-ok="" className="pxf-alerta">Sem ponto de equilíbrio para comparar ({motivoEquilibrioSemBase}).</p>
                    ) : (
                    <p
                      data-f7="alerta"
                      data-ok={realizadoSemanaHoje >= faturamentoBreakevenSemanal ? "1" : "0"}
                      className={`pxf-alerta ${realizadoSemanaHoje >= faturamentoBreakevenSemanal ? "pxf-alerta--ok" : "pxf-alerta--atencao"}`}
                    >
                      {realizadoSemanaHoje >= faturamentoBreakevenSemanal
                        ? "Essa semana já cobre o ponto de equilíbrio."
                        : `Faltam ${formatBRL(faturamentoBreakevenSemanal - realizadoSemanaHoje)} pra cobrir o ponto de equilíbrio dessa semana.`}
                    </p>
                    )}
                  </Secao>
                </div>

                <Secao titulo="Outros indicadores" descricao="Cadastro atual (não depende do faturamento lançado)" campo="outros" id="pxf-inicio-outros">
                  <div className="pxf-indicadores">
                    <LinhaValor icone={<Users size={14} />} label="Funcionários ativos" valor={verCustoPessoal ? funcionariosAtivos.length : "—"} />
                    <LinhaValor icone={<DollarSign size={14} />} label="Custo total funcionários" valor={verCustoPessoal ? formatBRL(totalCustoFuncionariosAtivos) : "—"} />
                    <LinhaValor icone={<Clock size={14} />} label="Custo/hora empresa" valor={!verCustoPessoal || custosCarregando ? "—" : temHorasProdutivas ? formatBRL(custoHoraEmpresa) : "—"} dica={!verCustoPessoal ? "custo de funcionários oculto para o seu perfil" : custosCarregando ? "carregando…" : temHorasProdutivas ? undefined : "sem horas produtivas cadastradas (períodos, dias úteis ou funcionários ativos)"} />
                    <LinhaValor icone={<Package size={14} />} label="Produtos cadastrados" valor={produtosHook.produtos.filter((p) => p.ativo).length} />
                    <LinhaValor icone={<Layers size={14} />} label="Custos fixos ativos" valor={formatBRL(totalFixo)} />
                  </div>
                </Secao>
              </>
            )}
          </div>
        </PrecisionRoot>
      )}

      {abaAtiva === "custos" && abaPermitida && (
        // Precision UI (Fase 7, Frente C): Custos mensais. Mesmos handlers, formulários, textos, ordem e regras.
        // Sem Financeiro: PV1 (integrada na rc2) mostra "Acesso restrito"; o "—" + aviso (V15) fica como segunda camada.
        <PrecisionRoot theme={tema} fontClassName={archivo.variable} className="pxf-root">
          <div className="pxf-page" data-f7-tela="custos">
            <PageHeader
              title="Custos mensais"
              extra={<NavegacaoMes rotulo={monthLabel(currentMonth)} onAnterior={() => setCurrentMonth(shiftMonth(currentMonth, -1))} onProximo={() => setCurrentMonth(shiftMonth(currentMonth, 1))} />}
              actions={
                <Leitura
                  campo="total"
                  size="lg"
                  className="pxf-total"
                  label="Total do mês"
                  valor={oculto(verPainelFinanceiro, formatBRL(total))}
                  sub={`fixo ${oculto(verPainelFinanceiro, formatBRL(totalFixo))} · pontual ${oculto(verPainelFinanceiro, formatBRL(totalVariavel))}`}
                />
              }
            />
            {!verPainelFinanceiro && <div className="pxf-aviso"><AvisoPrecoOculto style={{ margin: 0 }} /></div>}

            <div className="pxf-colunas">
              <div className="pxf-coluna">
                <Secao
                  titulo="Custos fixos"
                  descricao="Repetem automaticamente todo mês, até você pausar ou excluir."
                  campo="fixos"
                  id="pxf-custos-fixos"
                  acao={!showFixedForm ? <Button variant="secondary" size="sm" onClick={() => setShowFixedForm(true)} data-f7-novo="">+ Novo custo fixo</Button> : undefined}
                >
                  {showFixedForm && (
                    <div className="pxf-form" data-f7-form="">
                      <Input
                        className="pxf-form__cheio"
                        label="Descrição"
                        value={fixedForm.descricao}
                        onChange={(e) => setFixedForm({ ...fixedForm, descricao: e.target.value })}
                        placeholder="Ex: Aluguel do galpão"
                        autoFocus
                      />
                      <div className="pxf-form__campo">
                        <Select
                          label="Categoria"
                          value={fixedForm.categoria}
                          onChange={(e) => {
                            if (e.target.value === "__nova__") setNovaCategoriaFixed(true);
                            else setFixedForm({ ...fixedForm, categoria: e.target.value });
                          }}
                        >
                          {cadastrosBase.categorias.map((c) => <option key={c} value={c}>{c}</option>)}
                          <option value="__nova__">+ Criar nova categoria…</option>
                        </Select>
                        {novaCategoriaFixed && (
                          <div className="pxf-nova-cat">
                            <Input
                              label="Nome da categoria"
                              hideLabel
                              value={textoNovaCategoriaFixed}
                              onChange={(e) => setTextoNovaCategoriaFixed(e.target.value)}
                              onKeyDown={(e) => e.key === "Enter" && confirmNovaCategoriaFixed()}
                              placeholder="Nome da categoria"
                              autoFocus
                            />
                            <IconButton label="Adicionar categoria" icon={<Check size={16} />} onClick={confirmNovaCategoriaFixed} />
                            <IconButton label="Cancelar" icon={<X size={16} />} onClick={() => { setNovaCategoriaFixed(false); setTextoNovaCategoriaFixed(""); }} />
                          </div>
                        )}
                      </div>
                      <Input
                        label="Valor (R$)"
                        value={fixedForm.valor}
                        onChange={(e) => setFixedForm({ ...fixedForm, valor: e.target.value })}
                        onKeyDown={(e) => e.key === "Enter" && submitFixed()}
                        placeholder="0,00"
                        inputMode="decimal"
                      />
                      <div className="pxf-form__acoes">
                        <Button variant="primary" onClick={submitFixed} disabled={salvandoFixed}>
                          {salvandoFixed ? "Salvando…" : editingFixedId ? "Salvar alterações" : "Adicionar fixo"}
                        </Button>
                        <Button variant="secondary" onClick={resetFixedForm} disabled={salvandoFixed}>Cancelar</Button>
                      </div>
                    </div>
                  )}

                  {custosHook.loading ? (
                    <p className="pxf-vazio" data-f7-vazio="">Carregando…</p>
                  ) : custosHook.fixedCosts.length === 0 ? (
                    <p className="pxf-vazio" data-f7-vazio="">Nenhum custo fixo cadastrado ainda.</p>
                  ) : (
                    <ul className="pxf-itens">
                      {custosHook.fixedCosts.map((f) => (
                        <li className={`pxf-item ${!f.ativo ? "pxf-item--pausado" : ""}`} key={f.id} data-f7-item="">
                          <div className="pxf-item__texto">
                            <p className="pxf-item__desc">
                              <span data-f7-desc="">{f.descricao}</span>
                              {!f.ativo && <span className="px-badge px-badge--neutral pxf-badge" data-f7-pausado="">pausado</span>}
                            </p>
                            <p className="pxf-item__meta" data-f7-cat="">{f.categoria}</p>
                          </div>
                          <span className="pxf-item__valor" data-f7-v=""><Dinheiro texto={oculto(verPainelFinanceiro, formatBRL(f.valor))} /></span>
                          <div className="pxf-item__acoes">
                            <IconButton
                              label={f.ativo ? "Pausar (não conta mais nos totais)" : "Retomar"}
                              icon={f.ativo ? <Pause size={16} /> : <Play size={16} />}
                              onClick={() => toggleFixedAtivo(f.id)}
                              data-f7-acao=""
                            />
                            <IconButton label="Editar" icon={<Pencil size={16} />} onClick={() => editFixed(f)} data-f7-acao="" />
                            <IconButton label="Excluir" tone="danger" icon={<Trash2 size={16} />} onClick={() => setExclusaoPendente({ tipo: "fixo", id: f.id, nome: f.descricao, valor: f.valor })} data-f7-acao="" />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Secao>

                <Secao
                  titulo={`Custos pontuais de ${monthLabel(currentMonth)}`}
                  descricao="Valem só para o mês selecionado."
                  campo="pontuais"
                  id="pxf-custos-pontuais"
                  acao={!showVarForm ? <Button variant="secondary" size="sm" onClick={() => setShowVarForm(true)} data-f7-novo="">+ Novo custo pontual</Button> : undefined}
                >
                  {showVarForm && (
                    <div className="pxf-form" data-f7-form="">
                      <Input
                        className="pxf-form__cheio"
                        label="Descrição"
                        value={varForm.descricao}
                        onChange={(e) => setVarForm({ ...varForm, descricao: e.target.value })}
                        onKeyDown={(e) => e.key === "Enter" && submitVar()}
                        placeholder="Ex: Conserto da fresadora"
                        autoFocus
                      />
                      <div className="pxf-form__campo">
                        <Select
                          label="Categoria"
                          value={varForm.categoria}
                          onChange={(e) => {
                            if (e.target.value === "__nova__") setNovaCategoriaVar(true);
                            else setVarForm({ ...varForm, categoria: e.target.value });
                          }}
                        >
                          {cadastrosBase.categorias.map((c) => <option key={c} value={c}>{c}</option>)}
                          <option value="__nova__">+ Criar nova categoria…</option>
                        </Select>
                        {novaCategoriaVar && (
                          <div className="pxf-nova-cat">
                            <Input
                              label="Nome da categoria"
                              hideLabel
                              value={textoNovaCategoriaVar}
                              onChange={(e) => setTextoNovaCategoriaVar(e.target.value)}
                              onKeyDown={(e) => e.key === "Enter" && confirmNovaCategoriaVar()}
                              placeholder="Nome da categoria"
                              autoFocus
                            />
                            <IconButton label="Adicionar categoria" icon={<Check size={16} />} onClick={confirmNovaCategoriaVar} />
                            <IconButton label="Cancelar" icon={<X size={16} />} onClick={() => { setNovaCategoriaVar(false); setTextoNovaCategoriaVar(""); }} />
                          </div>
                        )}
                      </div>
                      <Input
                        label="Valor (R$)"
                        value={varForm.valor}
                        onChange={(e) => setVarForm({ ...varForm, valor: e.target.value })}
                        onKeyDown={(e) => e.key === "Enter" && submitVar()}
                        placeholder="0,00"
                        inputMode="decimal"
                      />
                      <div className="pxf-form__acoes">
                        <Button variant="primary" onClick={submitVar} disabled={salvandoVar}>
                          {salvandoVar ? "Salvando…" : editingVarId ? "Salvar alterações" : "Adicionar"}
                        </Button>
                        <Button variant="secondary" onClick={resetVarForm} disabled={salvandoVar}>Cancelar</Button>
                      </div>
                    </div>
                  )}

                  {custosHook.loading ? (
                    <p className="pxf-vazio" data-f7-vazio="">Carregando…</p>
                  ) : filteredVariable.length === 0 ? (
                    <p className="pxf-vazio" data-f7-vazio="">Nenhum custo pontual em {monthLabel(currentMonth)}.</p>
                  ) : (
                    <ul className="pxf-itens">
                      {filteredVariable.map((entry) => (
                        <li className="pxf-item" key={entry.id} data-f7-item="">
                          <div className="pxf-item__texto">
                            <p className="pxf-item__desc"><span data-f7-desc="">{entry.descricao}</span></p>
                            <p className="pxf-item__meta" data-f7-cat="">{entry.categoria}</p>
                          </div>
                          <span className="pxf-item__valor" data-f7-v=""><Dinheiro texto={oculto(verPainelFinanceiro, formatBRL(entry.valor))} /></span>
                          <div className="pxf-item__acoes">
                            <IconButton label="Editar" icon={<Pencil size={16} />} onClick={() => editVar(entry)} data-f7-acao="" />
                            <IconButton label="Excluir" tone="danger" icon={<Trash2 size={16} />} onClick={() => setExclusaoPendente({ tipo: "pontual", id: entry.id, nome: entry.descricao, valor: entry.valor })} data-f7-acao="" />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Secao>
              </div>

              <Secao titulo="Por categoria" campo="categorias" id="pxf-custos-categorias" className="pxf-coluna-lateral">
                {porCategoria.length === 0 ? (
                  <p className="pxf-vazio" data-f7-vazio="">Sem dados neste mês.</p>
                ) : (
                  <ul className="pxf-categorias">
                    {porCategoria.map(([cat, val]) => (
                      <li className="pxf-categoria" key={cat} data-f7-item="">
                        <div className="pxf-categoria__topo">
                          <span className="pxf-categoria__nome" data-f7-l="">{cat}</span>
                          <span className="pxf-categoria__valor" data-f7-v=""><Dinheiro texto={oculto(verPainelFinanceiro, formatBRL(val))} /></span>
                        </div>
                        {verPainelFinanceiro && (
                          <div className="pxf-categoria__trilho" aria-hidden="true">
                            <div className="pxf-categoria__barra" data-f7-barra="" style={{ width: `${(val / maxCategoria) * 100}%` }} />
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Secao>
            </div>
          </div>
          {renderConfirmacaoExclusao()}
        </PrecisionRoot>
      )}

      {abaAtiva === "funcionarios" && abaPermitida && (
        <div className="stx-section">
            <p className="stx-panel-title">Funcionários</p>
            <p className="stx-panel-sub">Cadastre o salário base e todos os custos extras do funcionário. O custo por hora é calculado na aba "Custo por hora".</p>

            {!showFuncForm && (
              <button className="stx-add-btn blueprint" onClick={() => setShowFuncForm(true)}>+ Novo funcionário</button>
            )}

            {showFuncForm && (
              <div className="stx-form">
                <div>
                  <label className="stx-label">Nome</label>
                  <input
                    className="stx-input"
                    value={funcForm.nome}
                    onChange={(e) => setFuncForm({ ...funcForm, nome: e.target.value })}
                    placeholder="Ex: João"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="stx-label">Salário base (R$)</label>
                  <input
                    className="stx-input"
                    value={funcForm.salarioBase}
                    onChange={(e) => setFuncForm({ ...funcForm, salarioBase: e.target.value })}
                    placeholder="0,00"
                    inputMode="decimal"
                  />
                </div>
                <div className="stx-form-full">
                  <label className="stx-label">Operação</label>
                  <select
                    className="stx-select"
                    value={funcForm.operacao}
                    onChange={(e) => {
                      if (e.target.value === "__nova__") setNovaOperacao(true);
                      else setFuncForm({ ...funcForm, operacao: e.target.value });
                    }}
                  >
                    {cadastrosBase.operacoes.map((o) => <option key={o} value={o}>{o}</option>)}
                    <option value="__nova__">+ Criar nova operação…</option>
                  </select>
                  {novaOperacao && (
                    <div className="stx-nova-cat-row">
                      <input
                        className="stx-input"
                        value={textoNovaOperacao}
                        onChange={(e) => setTextoNovaOperacao(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && confirmNovaOperacao()}
                        placeholder="Nome da operação"
                        autoFocus
                      />
                      <button type="button" className="stx-icon-btn on" title="Adicionar operação" onClick={confirmNovaOperacao}>✓</button>
                      <button type="button" className="stx-icon-btn" title="Cancelar" onClick={() => { setNovaOperacao(false); setTextoNovaOperacao(""); }}>✕</button>
                    </div>
                  )}
                </div>

                <div className="stx-custos-builder">
                  <p className="stx-custos-builder-title">Custos extras (Prêmio, INSS, VT, VR, FGTS, 13º, férias...)</p>
                  {funcCustos.map((c) => (
                    <div className="stx-custo-item-row" key={c.id}>
                      <input
                        className="stx-input"
                        value={c.descricao}
                        onChange={(e) => updateFuncCustoItem(c.id, "descricao", e.target.value)}
                        placeholder="Ex: INSS, VT, 13º..."
                      />
                      <input
                        className="stx-input"
                        value={c.valor}
                        onChange={(e) => updateFuncCustoItem(c.id, "valor", e.target.value)}
                        placeholder="0,00"
                        inputMode="decimal"
                      />
                      <button type="button" className="stx-icon-btn danger" title="Remover" onClick={() => removeFuncCustoItem(c.id)}>✕</button>
                    </div>
                  ))}
                  <button type="button" className="stx-add-btn" style={{ marginTop: 4, marginBottom: 0 }} onClick={addFuncCustoItem}>+ Adicionar item de custo</button>
                  <p className="stx-custos-total">Total mensal (salário + extras): <b>{formatBRL(funcCustosTotalPreview)}</b></p>
                </div>

                <div className="stx-form-actions">
                  <button type="button" className="stx-btn-primary" onClick={submitFunc}>
                    {editingFuncId ? "Salvar alterações" : "Salvar funcionário"}
                  </button>
                  <button type="button" className="stx-btn-secondary" onClick={resetFuncForm}>Cancelar</button>
                </div>
              </div>
            )}

            {funcionariosHook.loading ? (
              <div className="stx-empty">Carregando…</div>
            ) : funcionariosHook.funcionarios.length === 0 ? (
              <div className="stx-empty">Nenhum funcionário cadastrado ainda.</div>
            ) : (
              <>
              <div className="pxcad-filtros" role="group" aria-label="Situação">
                {[["ativos", "Ativos"], ["inativos", "Inativos"], ["todos", "Todos"]].map(([k, rotulo]) => (
                  <button key={k} type="button" className={funcFiltro === k ? "stx-btn-primary" : "stx-btn-secondary"} onClick={() => setFuncFiltro(k)}>
                    {rotulo} ({filtrarPorSituacao(funcionariosHook.funcionarios, k).length})
                  </button>
                ))}
              </div>
              {filtrarPorSituacao(funcionariosHook.funcionarios, funcFiltro).length === 0 && (
                <div className="stx-empty">{funcFiltro === "inativos" ? "Nenhum funcionário inativo." : "Nenhum funcionário nesta lista."}</div>
              )}
              {filtrarPorSituacao(funcionariosHook.funcionarios, funcFiltro).map((f) => (
                <div className={`stx-func-card ${!f.ativo ? "paused" : ""}`} key={f.id}>
                  <div className="stx-func-top">
                    <div>
                      <p className="stx-func-nome">
                        {f.nome}
                        <span className="stx-badge blueprint">{f.operacao}</span>
                        {!f.ativo && <span className="stx-badge">Inativo</span>}
                      </p>
                      <p className="stx-func-itens">
                        Salário base {formatBRL(f.salarioBase)}
                        {f.custos.length > 0 ? " · " + f.custos.map((c) => `${c.descricao} ${formatBRL(c.valor)}`).join(" · ") : ""}
                      </p>
                    </div>
                    <div className="stx-entry-right">
                      {f.ativo && <button className="stx-icon-btn" title="Duplicar" onClick={() => duplicateFunc(f)}>⧉</button>}
                      {f.ativo && <button className="stx-icon-btn" title="Editar" onClick={() => editFunc(f)}>✎</button>}
                      {ehAdmin && f.ativo && <button className="stx-btn-secondary" title="Remove das operações futuras; o histórico é preservado (somente administrador)" onClick={() => mudarSituacaoFunc(f.id, "desativar")}>DESATIVAR FUNCIONÁRIO</button>}
                      {ehAdmin && !f.ativo && <button className="stx-btn-secondary" title="Volta a permitir o uso em operações futuras (somente administrador)" onClick={() => mudarSituacaoFunc(f.id, "reativar")}>REATIVAR FUNCIONÁRIO</button>}
                      {ehAdmin && <button className="stx-icon-btn" title="Unificar cadastro duplicado (somente administrador)" onClick={() => deleteFunc(f.id)}>⇄</button>}
                    </div>
                  </div>
                  <div className="stx-func-rates">
                    <div className="stx-func-rate">
                      <span className="stx-func-rate-label">Custo mensal total</span>
                      <span className="stx-func-rate-value">{formatBRL(custoMensalFunc(f))}</span>
                    </div>
                    <div className="stx-func-rate">
                      <span className="stx-func-rate-label">Custo/hora Sittech</span>
                      <span className="stx-func-rate-value highlight">{formatBRL(custoHoraSittech(f))}</span>
                    </div>
                  </div>
                </div>
              ))}
              </>
            )}
        </div>
      )}


      {abaAtiva === "faturamento" && abaPermitida && (
        // Precision UI (Fase 7, Frente C): Faturamento mensal. Mesmos handlers (idempotência, trava de duplo envio,
        // "cada tecla grava" do snapshot — D5 preservado), textos, ordem e cores por margem.
        <PrecisionRoot theme={tema} fontClassName={archivo.variable} className="pxf-root">
          <div className="pxf-page" data-f7-tela="faturamento">
            <PageHeader
              title="Faturamento mensal"
              extra={<NavegacaoMes rotulo={monthLabel(currentMonth)} onAnterior={() => setCurrentMonth(shiftMonth(currentMonth, -1))} onProximo={() => setCurrentMonth(shiftMonth(currentMonth, 1))} />}
              actions={
                <Leitura
                  campo="cabecalho"
                  size="lg"
                  className="pxf-total"
                  label="Lucro líquido do mês"
                  valor={oculto(verPainelFinanceiro, formatBRL(lucroLiquidoMes))}
                  tom={verPainelFinanceiro ? tomDaCor(corPorMargemPct(lucroLiquidoPctMes)) : "neutral"}
                  sub={`${oculto(verPainelFinanceiro, pctBR(lucroLiquidoPctMes))} · bruto ${oculto(verPainelFinanceiro, formatBRL(faturamentoBruto))}`}
                />
              }
            />
            {!verPainelFinanceiro && <div className="pxf-aviso"><AvisoPrecoOculto style={{ margin: 0 }} /></div>}

            <div className="pxf-colunas">
              <div className="pxf-coluna">
                <Secao
                  titulo={`Faturamento por data — ${monthLabel(currentMonth)}`}
                  descricao="Lance cada recebimento/nota do mês; a soma vira o faturamento bruto."
                  campo="lancamentos"
                  id="pxf-fat-lancamentos"
                  acao={!showReceitaForm ? <Button variant="secondary" size="sm" onClick={() => setShowReceitaForm(true)} data-f7-novo="">+ Novo lançamento</Button> : undefined}
                >
                  {showReceitaForm && (
                    <div className="pxf-form" data-f7-form="">
                      <div className="px-field">
                        <label className="px-field__label" htmlFor="pxf-receita-data">Data</label>
                        <DatePicker
                          id="pxf-receita-data"
                          className="px-input"
                          value={receitaForm.data}
                          onChange={(v) => setReceitaForm({ ...receitaForm, data: v })}
                          autoFocus
                        />
                      </div>
                      <Input
                        label="Valor (R$)"
                        value={receitaForm.valor}
                        onChange={(e) => setReceitaForm({ ...receitaForm, valor: e.target.value })}
                        onKeyDown={(e) => e.key === "Enter" && submitReceita()}
                        placeholder="0,00"
                        inputMode="decimal"
                      />
                      <Input
                        className="pxf-form__cheio"
                        label="Descrição (opcional)"
                        value={receitaForm.descricao}
                        onChange={(e) => setReceitaForm({ ...receitaForm, descricao: e.target.value })}
                        onKeyDown={(e) => e.key === "Enter" && submitReceita()}
                        placeholder="Ex: NF 1234 - Cliente X"
                      />
                      <div className="pxf-form__acoes">
                        <Button variant="primary" onClick={submitReceita} disabled={salvandoReceita}>
                          {salvandoReceita ? "Salvando…" : editingReceitaId ? "Salvar alterações" : "Adicionar"}
                        </Button>
                        <Button variant="secondary" onClick={resetReceitaForm} disabled={salvandoReceita}>Cancelar</Button>
                      </div>
                    </div>
                  )}

                  {faturamentosHook.loading ? (
                    <p className="pxf-vazio" data-f7-vazio="">Carregando…</p>
                  ) : receitasDoMes.length === 0 ? (
                    <p className="pxf-vazio" data-f7-vazio="">Nenhum lançamento em {monthLabel(currentMonth)}.</p>
                  ) : (
                    <ul className="pxf-itens">
                      {receitasDoMes.map((r) => (
                        <li className="pxf-item" key={r.id} data-f7-item="">
                          <div className="pxf-item__texto">
                            <p className="pxf-item__desc"><span data-f7-desc="">{r.descricao || "Faturamento"}</span></p>
                            <p className="pxf-item__meta" data-f7-cat="">{formatDataBR(r.data)}</p>
                          </div>
                          <span className="pxf-item__valor" data-f7-v=""><Dinheiro texto={oculto(verPainelFinanceiro, formatBRL(r.valor))} /></span>
                          <div className="pxf-item__acoes">
                            <IconButton label="Editar" icon={<Pencil size={16} />} onClick={() => editReceita(r)} data-f7-acao="" />
                            <IconButton label="Excluir" tone="danger" icon={<Trash2 size={16} />} onClick={() => setExclusaoPendente({ tipo: "receita", id: r.id, nome: r.descricao || "Faturamento", data: r.data, valor: r.valor })} data-f7-acao="" />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="pxf-soma" data-f7-bruto="">Faturamento bruto do mês: <b><Dinheiro texto={oculto(verPainelFinanceiro, formatBRL(faturamentoBruto))} /></b></p>
                </Secao>

                <Secao
                  titulo="Custos do mês"
                  descricao="Meses antigos (antes do sistema): preencha na mão, já que os custos eram diferentes de hoje. Mês atual: pode puxar os dados já cadastrados no app."
                  campo="custos"
                  id="pxf-fat-custos"
                >
                  <div>
                    {/* Fase 9 (B2/O1): sem ver o custo de pessoal o botão gravaria 0 funcionários e R$ 0 de custo no mês => desabilitado com explicação */}
                    <Button variant="secondary" size="sm" onClick={preencherComDadosAtuais} data-f7-preencher="" disabled={!verCustoPessoal}
                      title={verCustoPessoal ? undefined : "Indisponível para o seu perfil: o custo de funcionários não é visível e o mês ficaria com 0."}>↺ Preencher com dados atuais do sistema</Button>
                    {!verCustoPessoal && <AvisoPrecoOculto texto="Preencher com dados atuais exige ver o custo de funcionários (permissão Funcionários ou Custo por hora); os campos abaixo continuam editáveis à mão" />}
                  </div>
                  <div className="pxf-form pxf-form--uma">
                    <div data-f7-campo="">
                      <Input
                        label="Número de funcionários"
                        value={fatAtual.numFuncionarios}
                        onChange={(e) => updateFatCampos({ numFuncionarios: e.target.value })}
                        placeholder="Ex: 12"
                        inputMode="numeric"
                      />
                    </div>
                    <div data-f7-campo="">
                      <Input
                        label="Custo funcionários total (R$)"
                        value={fatAtual.custoFuncionariosTotal}
                        onChange={(e) => updateFatCampos({ custoFuncionariosTotal: e.target.value })}
                        placeholder="0,00"
                        inputMode="decimal"
                      />
                    </div>
                    <div data-f7-campo="">
                      <Input
                        label="Custo fixo total (R$)"
                        value={fatAtual.custoFixoTotal}
                        onChange={(e) => updateFatCampos({ custoFixoTotal: e.target.value })}
                        placeholder="0,00"
                        inputMode="decimal"
                      />
                    </div>
                  </div>
                </Secao>
              </div>

              <div className="pxf-coluna">
                <Secao titulo={`Resultado de ${monthLabel(currentMonth)}`} campo="resultado" id="pxf-fat-resultado" acao={currentMonth === mesAtualReal ? <Badge tone="warning" icon={<Clock size={13} />}>Mês em andamento</Badge> : undefined}>
                  <div className="pxf-linhas">
                    <LinhaValor label="Faturamento bruto" valor={oculto(verPainelFinanceiro, formatBRL(faturamentoBruto))} />
                    <LinhaValor label="Imposto (9%)" valor={`− ${oculto(verPainelFinanceiro, formatBRL(impostoMes))}`} />
                    <LinhaValor label="Custo total (func. + fixo)" valor={`− ${oculto(verPainelFinanceiro, formatBRL(custoTotalMes))}`} />
                  </div>
                  <div className="pxf-destaque">
                    <Leitura
                      campo="lucro"
                      size="lg"
                      label="Lucro líquido"
                      valor={oculto(verPainelFinanceiro, formatBRL(lucroLiquidoMes))}
                      tom={verPainelFinanceiro ? tomDaCor(corPorMargemPct(lucroLiquidoPctMes)) : "neutral"}
                      tomSub={verPainelFinanceiro ? tomDaCor(corPorMargemPct(lucroLiquidoPctMes)) : "neutral"}
                      sub={`${oculto(verPainelFinanceiro, pctBR(lucroLiquidoPctMes))} do faturamento bruto`}
                    />
                  </div>
                </Secao>
              </div>
            </div>

            <Secao titulo="Histórico mensal" campo="historico" id="pxf-fat-historico">
              {historicoFaturamento.length === 0 ? (
                <p className="pxf-vazio" data-f7-vazio="">Nenhum mês lançado ainda.</p>
              ) : (
                <div className="pxf-tabela-rolagem">
                  <table className="pxf-tabela">
                    <caption className="px-sr-only">Histórico mensal — clique num mês para abri-lo</caption>
                    <thead>
                      <tr><th scope="col">Mês</th><th scope="col">Bruto</th><th scope="col">Custo total</th><th scope="col">Lucro</th><th scope="col">%</th></tr>
                    </thead>
                    <tbody>
                      {historicoFaturamento.map((h) => (
                        <tr key={h.mes} onClick={() => setCurrentMonth(h.mes)} aria-current={h.mes === currentMonth ? "true" : undefined}>
                          <th scope="row"><button type="button" className="pxf-tabela__mes" data-parcial={h.mes === mesAtualReal ? "" : undefined} title={h.mes === mesAtualReal ? "Mês em andamento: valores parciais" : undefined}>{monthLabel(h.mes)}</button></th>
                          <td><Dinheiro texto={oculto(verPainelFinanceiro, formatBRL(h.bruto))} /></td>
                          <td><Dinheiro texto={oculto(verPainelFinanceiro, formatBRL(h.custoTotal))} /></td>
                          <td><span className={verPainelFinanceiro ? `pxf-tom-${tomDaCor(corPorMargemPct(h.pct))}` : undefined} data-tom={verPainelFinanceiro ? rotuloDoTom(tomDaCor(corPorMargemPct(h.pct))) : undefined}><Dinheiro texto={oculto(verPainelFinanceiro, formatBRL(h.lucro))} /></span></td>
                          <td><span className={verPainelFinanceiro ? `pxf-tom-${tomDaCor(corPorMargemPct(h.pct))}` : undefined} data-tom={verPainelFinanceiro ? rotuloDoTom(tomDaCor(corPorMargemPct(h.pct))) : undefined}>{oculto(verPainelFinanceiro, pctBR(h.pct))}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Secao>
          </div>
          {renderConfirmacaoExclusao()}
        </PrecisionRoot>
      )}

      {abaAtiva === "bi" && abaPermitida && (
        // Precision UI (Fase 7, Frente C): Análise de faturamento. Mesmos filtros, cartões, gráficos (as mesmas funções
        // de desenho, cores do tema e alternância Barra/Linha/Área), textos e regras. Sem exportação (C37).
        <PrecisionRoot theme={tema} fontClassName={archivo.variable} className="pxf-root">
          <div className="pxf-page" data-f7-tela="bi">
            <PageHeader
              title="Análise de faturamento"
              actions={
                <Leitura
                  campo="cabecalho"
                  size="sm"
                  className="pxf-total pxf-total--discreto"
                  label="Faturamento acumulado"
                  valor={oculto(verPainelFinanceiro, formatBRL(totalBrutoAcumulado))}
                  sub={`lucro acumulado ${oculto(verPainelFinanceiro, formatBRL(totalLucroAcumulado))}`}
                />
              }
            />
            {!verPainelFinanceiro && <div className="pxf-aviso"><AvisoPrecoOculto style={{ margin: 0 }} /></div>}

            <section className="px-plate pxf-filtro" aria-label="Período da análise">
              <div className="pxf-segmentos" role="group" aria-label="Período" data-f7="modos">
                <button type="button" className="pxf-segmento" aria-pressed={biFiltroModo === "todos"} onClick={() => setBiFiltroModo("todos")}>Todo o período</button>
                <button type="button" className="pxf-segmento" aria-pressed={biFiltroModo === "mes"} onClick={() => setBiFiltroModo("mes")}>Um mês específico</button>
                <button type="button" className="pxf-segmento" aria-pressed={biFiltroModo === "intervalo"} onClick={() => setBiFiltroModo("intervalo")}>Intervalo de meses</button>
              </div>
              <div className="pxf-filtro__campos" data-f7="campos">
                {biFiltroModo === "mes" && (
                  <div className="px-field" data-f7-campo="">
                    <label className="px-field__label" htmlFor="pxf-bi-mes">Mês</label>
                    <MonthPicker id="pxf-bi-mes" className="px-input" value={biMes} onChange={setBiMes} />
                  </div>
                )}
                {biFiltroModo === "intervalo" && (
                  <>
                    <div className="px-field" data-f7-campo="">
                      <label className="px-field__label" htmlFor="pxf-bi-de">De</label>
                      <MonthPicker id="pxf-bi-de" className="px-input" value={biMesInicio} onChange={setBiMesInicio} />
                    </div>
                    <div className="px-field" data-f7-campo="">
                      <label className="px-field__label" htmlFor="pxf-bi-ate">Até</label>
                      <MonthPicker id="pxf-bi-ate" className="px-input" value={biMesFim} onChange={setBiMesFim} />
                    </div>
                  </>
                )}
              </div>
            </section>

            <section className="px-plate pxf-cartoes" aria-label="Resumo do período" data-f7="cards">
              <Leitura stat label="Faturamento acumulado" valor={oculto(verPainelFinanceiro, formatBRL(totalBrutoAcumulado))} sub={`${dadosBI.length} mês(es) lançado(s)`} />
              <Leitura stat label="Lucro acumulado" valor={oculto(verPainelFinanceiro, formatBRL(totalLucroAcumulado))} tom={verPainelFinanceiro && totalLucroAcumulado < 0 ? "critical" : "neutral"} sub={`margem média ${oculto(verPainelFinanceiro, pctBR(margemMediaBI))}${dadosBI.some((d) => d.mes === mesAtualReal) ? " · inclui o mês parcial" : ""}`} />
              <Leitura stat label="Melhor mês" valor={oculto(verPainelFinanceiro, melhorMesBI ? formatBRL(melhorMesBI.lucro) : "—")} sub={melhorMesBI ? `${melhorMesBI.mesLabel}${melhorMesBI.mes === mesAtualReal ? " (parcial)" : ""}` : "sem dados"} />
              <Leitura stat label="Pior mês" valor={oculto(verPainelFinanceiro, piorMesBI ? formatBRL(piorMesBI.lucro) : "—")} tom={verPainelFinanceiro && piorMesBI && piorMesBI.lucro < 0 ? "critical" : "neutral"} sub={piorMesBI ? `${piorMesBI.mesLabel}${piorMesBI.mes === mesAtualReal ? " (parcial)" : ""}` : "sem dados"} />
            </section>

            {dadosBI.length === 0 ? (
              <section className="px-plate pxf-secao"><p className="pxf-vazio" data-f7="vazio">{dadosBITodos.length === 0 ? 'Lance alguns meses na aba "Faturamento mensal" pra ver os gráficos aqui.' : "Nenhum mês lançado dentro do período selecionado."}</p></section>
            ) : (
              <div className="pxf-graficos">
                {dadosBI.some((d) => d.mes === mesAtualReal) ? (
                  <p className="pxf-nota pxf-grafico--largo" data-f8="nota-parcial">{monthLabelShort(mesAtualReal)} está em andamento: nos gráficos e nos cartões acima ele entra com o faturamento lançado até {formatDataBR(toISODate(new Date()))} e os custos do mês inteiros (marcado como &quot;parcial&quot;).</p>
                ) : null}
                <Secao grafico titulo="Faturamento bruto x Custo total" id="pxf-bi-bruto" className="pxf-grafico pxf-grafico--largo" acao={<ChartTypeToggle value={tipoGraficoBrutoCusto} onChange={setTipoGraficoBrutoCusto} />}>
                  <ResponsiveContainer width="100%" height={260}>
                    {renderTimeSeriesChart({
                      tipo: tipoGraficoBrutoCusto,
                      data: dadosBI,
                      series: [
                        { key: "bruto", name: "Faturamento bruto", color: paletaGrafico(tema).serie1 },
                        { key: "custoTotal", name: "Custo total", color: paletaGrafico(tema).serie2 },
                      ],
                      yTickFormatter: eixoMilharesBRL(0),
                      unit: "currency",
                    })}
                  </ResponsiveContainer>
                </Secao>

                <Secao grafico titulo="Lucro líquido por mês" id="pxf-bi-lucro" className="pxf-grafico" acao={<ChartTypeToggle value={tipoGraficoLucro} onChange={setTipoGraficoLucro} />}>
                  <ResponsiveContainer width="100%" height={240}>
                    {renderLucroChart(tipoGraficoLucro)}
                  </ResponsiveContainer>
                  <p className="pxf-legenda" data-f7-legenda="">
                    <span><i style={{ background: corEstadoGrafico(tema, cores.danger, cores) }} />prejuízo (margem abaixo de 0%)</span>
                    <span><i style={{ background: corEstadoGrafico(tema, cores.warning, cores) }} />margem de 0% a menos de 20%</span>
                    <span><i style={{ background: corEstadoGrafico(tema, cores.accent, cores) }} />margem de 20% ou mais</span>
                  </p>
                </Secao>

                <Secao grafico titulo="Margem de lucro (%)" id="pxf-bi-margem" className="pxf-grafico" acao={<ChartTypeToggle value={tipoGraficoMargem} onChange={setTipoGraficoMargem} />}>
                  <ResponsiveContainer width="100%" height={dadosBI.some((d) => Math.abs(d.margem) > 100) ? 300 : 220}>
                    {renderMargemChart(tipoGraficoMargem)}
                  </ResponsiveContainer>
                  {/* Fase 9 (H2): nenhum valor é cortado nem escondido. Quando um mês tem margem muito fora da faixa usual,
                      a escala inteira fica ampliada por causa dele — a nota diz qual é, com o valor exato. */}
                  {dadosBI.some((d) => Math.abs(d.margem) > 100) ? (
                    <p className="pxf-grafico__nota" data-f9="nota-escala-margem">
                      Escala ampliada por {dadosBI.filter((d) => Math.abs(d.margem) > 100).map((d) => `${d.mesLabel}${d.mes === mesAtualReal ? " (parcial)" : ""} (${pctBR(d.margem)})`).join(", ")}. Todos os meses continuam no gráfico; passe o mouse ou use as setas para ler cada valor.
                    </p>
                  ) : null}
                  <p className="pxf-legenda" data-f7-legenda="">
                    <span><i style={{ background: corEstadoGrafico(tema, cores.danger, cores) }} />prejuízo (margem abaixo de 0%)</span>
                    <span><i style={{ background: corEstadoGrafico(tema, cores.warning, cores) }} />margem de 0% a menos de 20%</span>
                    <span><i style={{ background: corEstadoGrafico(tema, cores.accent, cores) }} />margem de 20% ou mais</span>
                  </p>
                </Secao>

                <Secao grafico titulo="Composição do custo (funcionários x fixo)" id="pxf-bi-composicao" className="pxf-grafico pxf-grafico--largo" acao={<ChartTypeToggle value={tipoGraficoComposicao} onChange={setTipoGraficoComposicao} />}>
                  <ResponsiveContainer width="100%" height={240}>
                    {renderTimeSeriesChart({
                      tipo: tipoGraficoComposicao,
                      data: dadosBI,
                      series: [
                        { key: "custoFunc", name: "Custo funcionários", color: paletaGrafico(tema).serie2 },
                        { key: "custoFixo", name: "Custo fixo", color: paletaGrafico(tema).neutro },
                      ],
                      yTickFormatter: eixoMilharesBRL(0),
                      unit: "currency",
                      stacked: true,
                    })}
                  </ResponsiveContainer>
                </Secao>

                <Secao grafico titulo="Número de funcionários" id="pxf-bi-funcionarios" className="pxf-grafico" acao={<ChartTypeToggle value={tipoGraficoFuncionarios} onChange={setTipoGraficoFuncionarios} />}>
                  <ResponsiveContainer width="100%" height={220}>
                    {renderTimeSeriesChart({
                      tipo: tipoGraficoFuncionarios,
                      data: dadosBI,
                      series: [{ key: "numFunc", name: "Funcionários", color: paletaGrafico(tema).neutro }],
                      yTickFormatter: undefined,
                      unit: "number",
                    })}
                  </ResponsiveContainer>
                </Secao>

                <Secao grafico titulo="Custo médio por funcionário" id="pxf-bi-custo-medio" className="pxf-grafico" acao={<ChartTypeToggle value={tipoGraficoCustoMedio} onChange={setTipoGraficoCustoMedio} />}>
                  <ResponsiveContainer width="100%" height={220}>
                    {renderTimeSeriesChart({
                      tipo: tipoGraficoCustoMedio,
                      data: dadosBI,
                      series: [{ key: "custoMedioFunc", name: "Custo médio/func.", color: paletaGrafico(tema).serie2 }],
                      yTickFormatter: eixoMilharesBRL(1),
                      unit: "currency",
                    })}
                  </ResponsiveContainer>
                </Secao>

                {pieCategoriasBI.length > 0 && verPainelFinanceiro && (
                  <Secao titulo="Custos do mês atual por categoria" descricao={`Referente a ${monthLabel(currentMonth)} (fixos ativos + pontuais).`} campo="pizza" id="pxf-bi-pizza" className="pxf-grafico pxf-grafico--largo">
                    {/* Fase 8 (E): barras horizontais ordenadas no lugar da pizza — mesmos dados (pieCategoriasBI, na mesma ordem),
                        mesmo tooltip; o nome de cada categoria fica sempre visível no eixo e o valor ao fim da barra. */}
                    <div className="pxf-categorias-grafico" data-f8="categorias-barras">
                      <ResponsiveContainer width="100%" height={pieCategoriasBI.length * 34 + 16}>
                        <BarChart data={pieCategoriasBI} layout="vertical" margin={{ top: 4, right: 96, left: 0, bottom: 4 }} barCategoryGap={6}>
                          <CartesianGrid strokeDasharray="3 3" stroke={paletaGrafico(tema).grade} horizontal={false} />
                          <XAxis type="number" hide domain={[0, "dataMax"]} />
                          <YAxis type="category" dataKey="name" interval={0} width={128} {...eixoProps(tema)} tick={{ fill: paletaGrafico(tema).tinta2, fontSize: 12 }} axisLine={false} />
                          <Tooltip content={<BITooltip unit="currency" />} cursor={{ fill: paletaGrafico(tema).cursor }} />
                          <Bar dataKey="value" name="Custo no mês" fill={paletaGrafico(tema).serie2} radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false}>
                            <LabelList dataKey="value" position="right" formatter={(v) => formatBRL(v)} fill={paletaGrafico(tema).tinta} fontSize={12} />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Secao>
                )}
              </div>
            )}
          </div>
        </PrecisionRoot>
      )}

      {abaAtiva === "importar" && abaPermitida && (
        <div className="stx-grid" style={{ gridTemplateColumns: "1fr" }}>
          <div className="stx-section">
            <p className="stx-panel-title">Backup completo (somente leitura)</p>
            <p className="stx-panel-sub">
              Gera um retrato dos dados atuais (custos, funcionários, produtos, máquinas, previsões e faturamento),
              lido direto do banco. Serve só como registro/consulta — restaurar um backup antigo por aqui não está
              disponível (ver explicação ao lado).
            </p>
            <div className="stx-form-actions" style={{ marginBottom: 10 }}>
              <button type="button" className="stx-btn-primary" onClick={handleGerarBackup}>Gerar backup</button>
              {backupTexto && <button type="button" className="stx-btn-secondary" onClick={handleCopiarBackup}>Copiar</button>}
              {backupTexto && <button type="button" className="stx-btn-secondary" onClick={handleBaixarBackup}>Baixar arquivo</button>}
            </div>
            {backupTexto && (
              <textarea
                className="stx-textarea"
                readOnly
                value={backupTexto}
                onClick={(e) => e.target.select()}
                style={{ minHeight: 100 }}
              />
            )}
          </div>

          <div className="stx-section">
            <p className="stx-panel-title">Restaurar backup</p>
            <p className="stx-panel-sub">
              A restauração de backup não está disponível nesta versão. Os dados do sistema agora vivem no Supabase
              (banco compartilhado, não mais no navegador) — restaurar um backup antigo com segurança exige
              substituir dados reais em várias tabelas relacionadas, o que essa tela ainda não faz. Se precisar
              restaurar dados de um backup antigo, fale com quem administra o banco (Supabase) diretamente.
            </p>
          </div>

          <div className="stx-section">
            <p className="stx-panel-title">Importar funcionários em massa</p>
            <p className="stx-panel-sub">Uma linha por funcionário. Cola várias linhas de uma vez.</p>
            <p className="stx-import-formato">
              Nome;Operação;SalárioBase;Item1:Valor1;Item2:Valor2;...{"\n"}
              {"\n"}
              Exemplo:{"\n"}
              Clarice Marques;Produção;2536,77;Premio:250;INSS:226,49;Refeição:123;Vale combustível:130;FGTS:222,94;13º:211,40;Férias:211,40;1/3 das férias:70,50;Multa FGTS 40%:98,20;Desconto Sindicato:16,91;FGTS Ferias 1/3:5,64
            </p>
            <textarea
              className="stx-textarea"
              value={textoImportFunc}
              onChange={(e) => setTextoImportFunc(e.target.value)}
              placeholder="Cole aqui, uma linha por funcionário..."
            />
            <div className="stx-form-actions" style={{ marginTop: 10 }}>
              <button type="button" className="stx-btn-primary" onClick={importarFuncionarios}>Importar funcionários</button>
            </div>
            {resultadoImportFunc && <p className="stx-import-resultado">{resultadoImportFunc}</p>}
          </div>

          <div className="stx-section">
            <p className="stx-panel-title">Importar dados mensais (Faturamento → Custos do mês)</p>
            <p className="stx-panel-sub">Uma linha por mês. Preenche número de funcionários, custo funcionários e custo fixo daquele mês.</p>
            <p className="stx-import-formato">
              AAAA-MM;NúmeroFuncionários;CustoFuncionariosTotal;CustoFixoTotal{"\n"}
              {"\n"}
              Exemplo:{"\n"}
              2025-07;10;38000;15000{"\n"}
              2025-08;10;38500;15200
            </p>
            <textarea
              className="stx-textarea"
              value={textoImportFatMeses}
              onChange={(e) => setTextoImportFatMeses(e.target.value)}
              placeholder="Cole aqui, uma linha por mês..."
            />
            <div className="stx-form-actions" style={{ marginTop: 10 }}>
              <button type="button" className="stx-btn-primary" onClick={importarFatMeses}>Importar meses</button>
            </div>
            {resultadoImportFatMeses && <p className="stx-import-resultado">{resultadoImportFatMeses}</p>}
          </div>

          <div className="stx-section">
            <p className="stx-panel-title">Importar faturamento por data</p>
            <p className="stx-panel-sub">Uma linha por lançamento/nota. O mês é identificado automaticamente pela data.</p>
            <p className="stx-import-formato">
              AAAA-MM-DD;Valor;Descrição (opcional){"\n"}
              {"\n"}
              Exemplo:{"\n"}
              2025-07-05;12500;NF 1001 - Cliente A{"\n"}
              2025-07-18;8300;NF 1002 - Cliente B
            </p>
            <textarea
              className="stx-textarea"
              value={textoImportReceitas}
              onChange={(e) => setTextoImportReceitas(e.target.value)}
              placeholder="Cole aqui, uma linha por lançamento..."
            />
            <div className="stx-form-actions" style={{ marginTop: 10 }}>
              <button type="button" className="stx-btn-primary" onClick={importarReceitas}>Importar lançamentos</button>
            </div>
            {resultadoImportReceitas && <p className="stx-import-resultado">{resultadoImportReceitas}</p>}
          </div>
        </div>
      )}

      {abaAtiva === "prVisaoGeral" && (
        <div>
          <PainelAguardandoIntegracao
            icone={Factory}
            titulo="Visão Geral da Produção Real"
            pergunta="Estamos atingindo a meta? Estamos eficientes? Onde estamos perdendo produção?"
            descricao="Vai mostrar meta x produzido, disponibilidade/performance/qualidade, decomposição de onde a produção está sendo perdida (paradas, baixa performance, qualidade, não explicado), e as maiores oportunidades ordenadas por impacto financeiro."
          />
        </div>
      )}

      {abaAtiva === "prProdutividade" && (
        <div>
          <PainelAguardandoIntegracao
            icone={Activity}
            titulo="Produtividade real"
            pergunta="Quanto cada produto realmente produz, em cada máquina?"
            descricao="Produtividade sempre pela combinação Produto + Operação + Máquina (nunca só pela máquina, já que produtos diferentes rendem diferente). Mostra média, mediana, nº de amostras e comparação com a meta teórica cadastrada."
          />
        </div>
      )}

      {abaAtiva === "prFuncionarios" && (
        <div>
          <PainelAguardandoIntegracao
            icone={Users}
            titulo="Funcionários — Produção Real"
            pergunta="Como cada funcionário performa, e quanto resultado ele gera?"
            descricao="Performance sempre contextualizada por produto/operação/máquina (não é ranking bruto de quantidade). Mostra resultado financeiro estimado e resultado por hora de cada funcionário, com a fórmula sempre documentada."
          />
        </div>
      )}

      {abaAtiva === "prDesvios" && (
        <div>
          <PainelAguardandoIntegracao
            icone={AlertTriangle}
            titulo="Análise de desvios"
            pergunta="Por que não atingimos a meta?"
            descricao="Decompõe o déficit entre meta e produção real em disponibilidade, performance, qualidade e não-explicado — nunca forçando 100% da diferença numa categoria só. Permite abrir o detalhe até chegar no apontamento específico."
          />
        </div>
      )}

      {abaAtiva === "prParadas" && (
        <div>
          <PainelAguardandoIntegracao
            icone={PauseCircle}
            titulo="Paradas de máquinas"
            pergunta="Quanto as paradas estão nos custando?"
            descricao="Consolida paradas por máquina, motivo, produto afetado e período, convertendo em produção potencial perdida e impacto financeiro estimado — pra saber qual problema de manutenção mais custa dinheiro."
          />
        </div>
      )}

      {abaAtiva === "prValidacao" && (
        <div>
          <PainelAguardandoIntegracao
            icone={ClipboardCheck}
            titulo="Validação da Previsão"
            pergunta="O que programei na Previsão Semanal é realmente possível, dado o histórico real?"
            descricao="Pega a mesma programação já lançada na Previsão Semanal e faz uma segunda análise, baseada em capacidade histórica real (não só cadastro teórico). Mostra três cenários (conservador, realista, potencial) e status por máquina — sem nunca alterar a Previsão Semanal original."
          />
        </div>
      )}

      {abaAtiva === "prDadosImportados" && (
        <div>
          <PainelAguardandoIntegracao
            icone={Database}
            titulo="Dados importados"
            pergunta="De onde vieram os dados, e estão íntegros?"
            descricao="Área administrativa mostrando origem dos dados de produção, última sincronização, quantidade de registros, período coberto, erros e registros sem mapeamento — quando a integração com a Plataforma Ninja estiver ativa."
          />
        </div>
      )}

      {abaLegadaProtegida(abaAtiva) && abaAtiva !== "usuarios" && !abaPermitida && <AcessoNegado />}

      {abaAtiva === "usuarios" && usuarioLogado?.papel !== "admin" && (
        <div className="stx-section">
          <p className="stx-panel-title">Acesso restrito</p>
          <p className="stx-panel-sub">Essa área é só para administradores.</p>
        </div>
      )}
      {abaAtiva === "usuarios" && usuarioLogado?.papel === "admin" && (
        <div>
          <div className="stx-section">
            <div className="stx-panel-title-row">
              <p className="stx-panel-title">Usuários com acesso ao sistema</p>
              {!showUsuarioForm && (
                <button className="stx-add-btn" onClick={() => { setShowUsuarioForm(true); setUsuarioFormErro(""); }}>+ Novo usuário</button>
              )}
            </div>
            <p className="stx-panel-sub">
              Administrador tem acesso completo, incluindo essa tela. Usuário acessa o resto do sistema normalmente.
              Nunca é possível ficar sem nenhum administrador ativo.
            </p>

            {showUsuarioForm && (
              <div className="stx-form-grid" style={{ marginTop: 14 }}>
                <div>
                  <label className="stx-label">Nome</label>
                  <input className="stx-input" value={usuarioForm.nome} onChange={(e) => setUsuarioForm({ ...usuarioForm, nome: e.target.value })} placeholder="Nome completo" />
                </div>
                <div>
                  <label className="stx-label">E-mail</label>
                  <input className="stx-input" value={usuarioForm.email} onChange={(e) => setUsuarioForm({ ...usuarioForm, email: e.target.value })} placeholder="usuario@empresa.com" disabled={!!editingUsuarioId} />
                </div>
                <div>
                  <label className="stx-label">Papel</label>
                  <select className="stx-select" value={usuarioForm.papel} onChange={(e) => setUsuarioForm({ ...usuarioForm, papel: e.target.value })}>
                    <option value="usuario">Usuário</option>
                    <option value="admin">Administrador</option>
                  </select>
                </div>
                {!editingUsuarioId && (
                  <div>
                    <label className="stx-label">Senha inicial</label>
                    <input type="password" className="stx-input" value={novaSenhaForm} onChange={(e) => setNovaSenhaForm(e.target.value)} placeholder="mínimo 6 caracteres" />
                  </div>
                )}

                {usuarioForm.papel === "admin" ? (
                  <p className="stx-form-full stx-panel-sub" style={{ marginTop: 4 }}>
                    Administrador tem acesso completo a todas as áreas automaticamente — não precisa marcar permissão nenhuma.
                  </p>
                ) : (
                  <div className="stx-form-full">
                    <div className="stx-panel-title-row">
                      <label className="stx-label" style={{ marginBottom: 0 }}>Permissões de acesso</label>
                      <button type="button" className="stx-btn-secondary" onClick={aplicarPresetSupervisaoProducao} style={{ padding: "4px 10px", fontSize: 12 }}>
                        Supervisão de Produção
                      </button>
                    </div>
                    <p className="stx-panel-sub" style={{ marginTop: -4, marginBottom: 8 }}>
                      O atalho acima só marca um conjunto inicial — pode marcar/desmarcar qualquer item individualmente depois.
                    </p>
                    {/* Fase 8 (Frente D): mesmos grupos, itens, ordem, textos e handlers; só a disposição muda (grupo extenso em
                        colunas, grupos curtos lado a lado). O rótulo "Área — Permissão" aparece em duas linhas; o texto é o mesmo. */}
                    <div className="stx-permissoes-grupos">
                      <div className="pxcad-perm-grade">
                      {GRUPOS_PERMISSOES.map((grupo) => (
                        <div key={grupo.titulo} className={`pxcad-perm-grupo${grupo.itens.length > 4 ? " pxcad-perm-amplo" : ""}`} role="group" aria-label={grupo.titulo}>
                          <p className="stx-permissoes-grupo-titulo">{grupo.titulo}</p>
                          <div className="pxcad-perm-itens">
                          {grupo.itens.map((item) => {
                            const corte = item.label.indexOf(" — ");
                            return (
                              <label key={item.chave} className="stx-permissoes-item">
                                <input
                                  type="checkbox"
                                  checked={permissoesForm.includes(item.chave)}
                                  onChange={() => togglePermissaoForm(item.chave)}
                                />
                                {corte < 0 ? (
                                  <span className="pxcad-perm-rotulo"><span className="pxcad-perm-nome">{item.label}</span></span>
                                ) : (
                                  <span className="pxcad-perm-rotulo">
                                    <span className="pxcad-perm-area">{item.label.slice(0, corte)}</span>
                                    <span className="pxcad-perm-sep">{" — "}</span>
                                    <span className="pxcad-perm-nome">{item.label.slice(corte + 3)}</span>
                                  </span>
                                )}
                              </label>
                            );
                          })}
                          </div>
                        </div>
                      ))}
                      </div>
                    </div>
                  </div>
                )}

                {usuarioFormErro && <p className="stx-form-full" style={{ color: "var(--danger)", fontSize: 12.5 }}>{usuarioFormErro}</p>}
                <div className="stx-form-actions stx-form-full">
                  <button type="button" className="stx-btn-primary" onClick={submitUsuario}>{editingUsuarioId ? "Salvar alterações" : "Criar usuário"}</button>
                  <button type="button" className="stx-btn-secondary" onClick={resetUsuarioForm}>Cancelar</button>
                </div>
              </div>
            )}

            {usuariosHook.usuarios.length === 0 ? (
              <div className="stx-empty">Nenhum usuário cadastrado ainda.</div>
            ) : (
              usuariosHook.usuarios.map((u) => (
                <div key={u.id}>
                  <div className={`stx-entry ${!u.ativo ? "paused" : ""}`}>
                    <div>
                      <p className="stx-entry-desc">
                        {u.nome}
                        <span className={`stx-badge ${u.papel === "admin" ? "blueprint" : ""}`}>{u.papel === "admin" ? "Administrador" : "Usuário"}</span>
                        {!u.ativo && <span className="stx-badge" style={{ background: "rgba(217,83,79,0.15)", color: "var(--danger)" }}>inativo</span>}
                      </p>
                      <p className="stx-entry-meta">
                        {u.email} · criado em {new Date(u.criadoEm).toLocaleDateString("pt-BR")}
                        {u.ultimoAcesso && ` · último acesso ${new Date(u.ultimoAcesso).toLocaleDateString("pt-BR")}`}
                      </p>
                    </div>
                    <div className="stx-entry-right">
                      <button className="stx-icon-btn" title="Redefinir senha" onClick={() => { setResetandoSenhaId(resetandoSenhaId === u.id ? null : u.id); setSenhaResetForm(""); setUsuarioFormErro(""); }}>🔑</button>
                      <button className={`stx-icon-btn ${u.ativo ? "on" : ""}`} title={u.ativo ? "Desativar" : "Ativar"} onClick={() => toggleAtivoUsuario(u)}>{u.ativo ? "⏸" : "▶"}</button>
                      <button className="stx-icon-btn" title="Editar" onClick={() => editUsuario(u)}>✎</button>
                    </div>
                  </div>
                  {resetandoSenhaId === u.id && (
                    <div className="stx-reset-senha-box">
                      <input type="password" className="stx-input" value={senhaResetForm} onChange={(e) => setSenhaResetForm(e.target.value)} placeholder="Nova senha (mínimo 6 caracteres)" />
                      <button className="stx-btn-primary" onClick={() => confirmarResetSenha(u)}>Confirmar</button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="stx-section">
            <p className="stx-panel-title">Registro de atividade</p>
            {auditoriaHook.registros.length === 0 ? (
              <div className="stx-empty">Nenhuma ação administrativa registrada ainda.</div>
            ) : (
              auditoriaHook.registros.map((a) => (
                <div className="stx-op-func-line" key={a.id}>
                  <span className="n">{a.quem} — {a.acao}{a.usuarioAfetado ? ` (${a.usuarioAfetado})` : ""}</span>
                  <span className="v" style={{ fontSize: 11 }}>{new Date(a.quando).toLocaleString("pt-BR")}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

        </div>
      </EscopoPrecisionD>
        </div>
      </div>

      <AccountModal
        usuarioLogado={usuarioLogado}
        aberta={minhaContaAberta}
        onFechar={() => setMinhaContaAberta(false)}
        minhaSenhaAtual={minhaSenhaAtual}
        setMinhaSenhaAtual={setMinhaSenhaAtual}
        minhaSenhaNova={minhaSenhaNova}
        setMinhaSenhaNova={setMinhaSenhaNova}
        minhaSenhaConfirma={minhaSenhaConfirma}
        setMinhaSenhaConfirma={setMinhaSenhaConfirma}
        minhaContaMsg={minhaContaMsg}
        onSalvar={alterarMinhaSenha}
      />
      </>
      )}
    </div>
  );
}

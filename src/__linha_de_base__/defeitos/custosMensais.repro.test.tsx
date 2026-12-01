// REPRODUÇÃO DE DEFEITO PREEXISTENTE — "Custos mensais" quebra ao renderizar a lista de custos fixos.
//
// O QUE ESTE TESTE PROVA (com o código REAL de src/features/legacy/SittechApp.tsx, sem cópia):
//   - aba "custos" com ZERO custos fixos  -> renderiza normalmente (controle);
//   - aba "custos" com >= 1 custo fixo    -> TypeError ao ler `f.nome.trim()` (SittechApp.tsx ~1350),
//     porque custo fixo só tem `descricao` (useCustos.ts mapeia id/descricao/categoria/valor/ativo).
//   Na cópia isolada de PROD há 14 custos fixos (todos ativos) e a tabela `fixed_costs` NÃO tem coluna `nome`:
//   portanto em produção a aba quebra sempre. Ver docs/precision-ui/defeitos/custos-mensais.md.
//
// Só os hooks de dados (Supabase), a navegação do Next e o cliente Supabase são simulados (vi.mock);
// os dados sintéticos seguem exatamente o formato que os hooks reais devolvem.
//
// QUANDO A CORREÇÃO FOR AUTORIZADA (docs/precision-ui/defeitos/custos-mensais.patch):
//   INVERTER o segundo teste — trocar `toThrow(TypeError)` por "renderiza a lista e mostra as descrições"
//   e renomear de "defeito preexistente: ..." para "custos mensais: lista custos fixos sem erro".
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

// ---- estado controlado pelo teste -----------------------------------------
const estado = vi.hoisted(() => ({
  fixedCosts: [] as Array<{ id: string; descricao: string; categoria: string; valor: number; ativo: boolean }>,
}));

const noop = () => {};
const asyncNoop = async () => null;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: noop, replace: noop, refresh: noop, back: noop, prefetch: noop }),
  useSearchParams: () => new URLSearchParams("aba=custos"),
  usePathname: () => "/",
}));
vi.mock("@/services/supabase-client", () => ({ supabase: {} }));

vi.mock("@/hooks/useAuthSession", () => ({
  useAuthSession: () => ({
    autenticado: true,
    usuarioLogado: { id: "u-1", nome: "Admin Teste", email: "admin@teste.local", papel: "admin", ativo: true, permissoes: [] },
    restaurandoSessao: false,
    loginUsuario: "", setLoginUsuario: noop, loginSenha: "", setLoginSenha: noop, loginErro: "", loginCarregando: false,
    handleLogin: noop, handleLogout: noop, registrarAuditoria: noop,
    minhaContaAberta: false, setMinhaContaAberta: noop, abrirMinhaConta: noop,
    minhaSenhaAtual: "", setMinhaSenhaAtual: noop, minhaSenhaNova: "", setMinhaSenhaNova: noop,
    minhaSenhaConfirma: "", setMinhaSenhaConfirma: noop, minhaContaMsg: "", alterarMinhaSenha: noop,
    emModoRecovery: false, novaSenhaRecovery: "", setNovaSenhaRecovery: noop, confirmarSenhaRecovery: "", setConfirmarSenhaRecovery: noop,
    recoveryMsg: "", recoverySalvando: false, recoverySucesso: false, definirNovaSenhaRecovery: noop, concluirRecovery: noop,
  }),
}));
vi.mock("@/hooks/useCadastrosBase", () => ({
  useCadastrosBase: () => ({
    loading: false, erro: null,
    categorias: ["Aluguel", "Energia"], operacoes: ["Torno"],
    periodos: [{ id: 1, nome: "M1", inicio: "07:00", fim: "09:00" }],
    diasUteis: "22", diasUteisSemana: "5",
    criarCategoria: asyncNoop, criarOperacao: asyncNoop,
  }),
}));
vi.mock("@/hooks/useFuncionarios", () => ({
  useFuncionarios: () => ({
    loading: false, erro: null,
    // formato de useFuncionarios: nome + criadoEm (created_at); nomes distintos => nomesRepetidos vazio
    funcionarios: [
      { id: "f-1", nome: "Funcionario A", criadoEm: "2026-01-01T10:00:00Z", operacao: "Torno", salarioBase: 3000, ativo: true, custos: [] },
    ],
    criarFuncionario: asyncNoop, atualizarFuncionario: asyncNoop, duplicarFuncionario: asyncNoop, recarregarFuncionarios: asyncNoop,
  }),
}));
vi.mock("@/hooks/useMaquinas", () => ({ useMaquinas: () => ({ loading: false, erro: null, maquinas: [] }) }));
vi.mock("@/hooks/useProdutos", () => ({ useProdutos: () => ({ loading: false, erro: null, produtos: [] }) }));
vi.mock("@/hooks/usePrevisoes", () => ({ usePrevisoes: () => ({ loading: false, erro: null, previsoes: [] }) }));
vi.mock("@/hooks/useCustos", () => ({
  useCustos: () => ({
    loading: false, erro: null,
    fixedCosts: estado.fixedCosts,
    variableEntries: [],
    criarFixedCost: asyncNoop, atualizarFixedCost: asyncNoop, alternarFixedCostAtivo: asyncNoop, removerFixedCost: asyncNoop,
    criarVariableEntry: asyncNoop, atualizarVariableEntry: asyncNoop, removerVariableEntry: asyncNoop,
  }),
}));
vi.mock("@/hooks/useFaturamentos", () => ({
  useFaturamentos: () => ({
    loading: false, erro: null, faturamentos: [],
    salvarReceita: asyncNoop, removerReceita: asyncNoop, atualizarCamposMes: asyncNoop,
  }),
}));
vi.mock("@/hooks/useUsuarios", () => ({
  useUsuarios: () => ({
    erro: null, usuarios: [],
    criarUsuario: asyncNoop, atualizarUsuario: asyncNoop, alternarUsuarioAtivo: asyncNoop,
    carregarPermissoesUsuario: async () => [], salvarPermissoesUsuario: asyncNoop, resetarSenhaUsuario: asyncNoop,
  }),
}));
vi.mock("@/hooks/useAuditoria", () => ({ useAuditoria: () => ({ registros: [], recarregar: asyncNoop }) }));

import SittechApp from "@/features/legacy/SittechApp";

// formato EXATO do mapeamento de useCustos.ts (fixed_costs -> FixedCost): sem `nome`
const CUSTO_FIXO_SINTETICO = { id: "fc-001", descricao: "Aluguel do galpao (sintetico)", categoria: "Aluguel", valor: 5000, ativo: true };

describe("Custos mensais (SittechApp, aba custos) — reprodução", () => {
  let erroConsole: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    // o React registra o erro de renderização no console; silenciamos só a saída, o erro continua sendo verificado
    erroConsole = vi.spyOn(console, "error").mockImplementation(() => {});
    // jsdom não implementa matchMedia (usado pelo hook de tema/sidebar); stub de AMBIENTE, sem relação com o defeito
    if (typeof window.matchMedia !== "function") {
      Object.defineProperty(window, "matchMedia", {
        configurable: true, writable: true,
        value: (q: string) => ({ matches: false, media: q, onchange: null, addListener: noop, removeListener: noop, addEventListener: noop, removeEventListener: noop, dispatchEvent: () => false }),
      });
    }
  });
  afterEach(() => {
    cleanup();
    erroConsole.mockRestore();
    estado.fixedCosts = [];
  });

  it("controle: sem custos fixos a aba renderiza (o problema está só na lista)", () => {
    estado.fixedCosts = [];
    render(<SittechApp />);
    expect(screen.getByText("Nenhum custo fixo cadastrado ainda.")).toBeInTheDocument();
  });

  it("defeito preexistente: com 1 custo fixo a aba lança TypeError em f.nome.trim() (custo fixo não tem `nome`)", () => {
    estado.fixedCosts = [CUSTO_FIXO_SINTETICO];
    // INVERTER quando a correção for autorizada (ver cabeçalho)
    let erro: unknown = null;
    try { render(<SittechApp />); } catch (e) { erro = e; }
    expect(erro).toBeInstanceOf(TypeError);
    // mensagem exata do V8: prova que é o `.trim()` em `undefined` (f.nome), não outro erro de ambiente
    expect(String((erro as Error).message)).toMatch(/Cannot read properties of undefined \(reading 'trim'\)/);
    // e o ponto de origem é o componente real
    expect(String((erro as Error).stack)).toMatch(/SittechApp\.tsx/);
  });

  it("contraprova: o MESMO custo com um campo `nome` (que o hook real nunca entrega) renderiza — a causa é só a falta de `nome`", () => {
    estado.fixedCosts = [{ ...CUSTO_FIXO_SINTETICO, nome: "x" } as typeof CUSTO_FIXO_SINTETICO];
    render(<SittechApp />);
    expect(screen.getByText("Aluguel do galpao (sintetico)")).toBeInTheDocument();
  });
});

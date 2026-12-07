// Segurança (Fase 9, PV1): bloqueio PRÓPRIO das abas legadas do monólito (`/?aba=<chave>`), independente do menu.
// As chaves são EXATAMENTE as que o menu usa para mostrar cada aba (rc2: src/components/shell/navegacao/mapa.ts, `visivel`):
//   Custos mensais, Faturamento mensal e Análise de faturamento = `financeiro`; Funcionários (cadastro) = `funcionarios`;
//   Usuários e Importar dados = só administrador.
// Isto é a camada de TELA. A proteção dos DADOS continua sendo a RLS (fixed_costs, variable_entries, faturamentos,
// receitas, funcionarios, funcionario_custos): sem a chave, o banco devolve 0 linhas e recusa gravações.
// Abas fora desta lista não são bloqueadas aqui (Início e os painéis "aguardando integração" seguem como antes).
import { temPermissao, type Permissao } from "@/lib/permissoes";

type Usuario = { papel: "admin" | "usuario"; permissoes?: string[] } | null | undefined;

export const ABAS_LEGADAS_PROTEGIDAS: Record<string, Permissao | "admin"> = {
  custos: "financeiro",
  faturamento: "financeiro",
  bi: "financeiro",
  funcionarios: "funcionarios",
  importar: "admin",
  usuarios: "admin",
};

export function abaLegadaProtegida(aba: string): boolean {
  return Object.prototype.hasOwnProperty.call(ABAS_LEGADAS_PROTEGIDAS, aba);
}

export function podeAbrirAbaLegada(usuario: Usuario, aba: string): boolean {
  if (!abaLegadaProtegida(aba)) return true;
  const exigida = ABAS_LEGADAS_PROTEGIDAS[aba];
  if (exigida === "admin") return usuario?.papel === "admin";
  return temPermissao(usuario, exigida);
}

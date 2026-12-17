// A3 — SERVER-ONLY (recebe o cliente service_role; nunca importar no navegador).
// Monta, com as MESMAS leituras da tela (lib/planejamento/leituras) e a MESMA indisponibilidade efetiva,
// a entrada completa do planejamento — preço, salários e custos fixos incluídos — e calcula a alocação da semana
// com a MESMA função da tela do administrador (features/capacidade/planoAlocacao). Só a resposta é reduzida.
import type { SupabaseClient } from "@supabase/supabase-js";
import { lerCadastrosBase, lerCustosFixos, lerFuncionarios, lerMaquinas, lerMaquinasIndisponiveisAgora, lerPrevisoes, lerProdutos } from "@/lib/planejamento/leituras";
import { lerModelosVigentes, type ClienteModelosVigentes } from "@/features/produto-canonico/rotasAlternativasDb";
import { aplicarIndisponibilidadeEfetiva } from "@/features/capacidade/indisponibilidadeEfetiva";
import { dataHoraNoFuso } from "@/features/escala/tempo";
import { calcularAlocacaoDaSemana, type EntradaPlanoAlocacao } from "@/features/capacidade/planoAlocacao";
import { montarRespostaProtegida, type RespostaAlocacaoProtegida } from "@/features/capacidade/alocacaoProtegida";

export class LeituraPlanejamentoError extends Error {
  name = "LeituraPlanejamentoError";
}

// `admin` (service_role): dados completos, inclusive preço, salários e custos fixos (F1: só as colunas concedidas pela
// migration 20261217100000 em categorias, configuracoes_empresa, fixed_costs e funcionario_custos; custos variáveis não são lidos).
// `usuario` (cliente do próprio usuário): só a RPC de máquinas indisponíveis AGORA, a mesma que a tela dele chama
// (em PROD o service_role não tem EXECUTE nela — conferido em leitura de 11/12).
// O preço dos ITENS da previsão não é lido: a alocação usa só o preço do PRODUTO (lucro/hora).
export async function carregarEntradaPlano(admin: SupabaseClient, usuario: SupabaseClient, agoraMs = Date.now()): Promise<EntradaPlanoAlocacao> {
  const [cad, funcionarios, maquinas, produtos, previsoes, fixedCosts, indisp, modelosRotas] = await Promise.all([
    lerCadastrosBase(admin), lerFuncionarios(admin), lerMaquinas(admin), lerProdutos(admin, true), lerPrevisoes(admin, undefined, false),
    lerCustosFixos(admin), lerMaquinasIndisponiveisAgora(usuario), lerModelosVigentes(admin as unknown as ClienteModelosVigentes),
  ]);
  // Qualquer leitura incompleta => erro (nunca calcular com dado faltando: daria um plano diferente do admin).
  if (!cad || !funcionarios || !maquinas || !produtos || !previsoes || !fixedCosts || !indisp) throw new LeituraPlanejamentoError("leitura incompleta");
  // Preço do produto obrigatório (lerPrecosProdutos devolve "oculto" em silêncio se a view falhar): sem ele o lucro/hora seria falso.
  if (produtos.some((p) => p.precoOculto)) throw new LeituraPlanejamentoError("preço indisponível no servidor");
  const efetivas = aplicarIndisponibilidadeEfetiva(previsoes, new Set(indisp.map((l) => l.maquina_id)), dataHoraNoFuso(agoraMs).data);
  return {
    operacoes: cad.operacoes, periodos: cad.periodos,
    diasUteis: cad.config?.diasUteis ?? "22", diasUteisSemana: cad.config?.diasUteisSemana ?? "5", // mesmos padrões do useCadastrosBase
    maquinas, funcionarios, fixedCosts, produtos, previsoes: efetivas, modelosRotas,
  };
}

export async function calcularAlocacaoProtegida(admin: SupabaseClient, usuario: SupabaseClient, semana: string): Promise<RespostaAlocacaoProtegida> {
  const entrada = await carregarEntradaPlano(admin, usuario);
  return montarRespostaProtegida(calcularAlocacaoDaSemana(entrada, semana), entrada.produtos);
}

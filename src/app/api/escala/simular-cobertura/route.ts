// Cobertura da equipe na Previsão Semanal — SOMENTE LEITURA (nada é gravado).
// Exige a permissão `previsao`. Usa o MESMO motor que gera a Escala (simularCobertura →
// montarEntradaEscala + gerarEscala); o diagnóstico só conta o que o motor produziu.
//
// Corpo: { semana_inicio: "AAAA-MM-DD", sugerir?: boolean,
//          itens?: [{ produto_id, quantidade?, quantidade_adicional?, adicional_etapas?: { etapaId: peças }, maquinas_por_etapa?, valor_unitario? }] }
// Com o parâmetro wip_modo = "ativo" a resposta traz `modoWip: true` e `sugestaoWip` (acabado + estoque intermediário).
// `itens` (opcional) substitui os itens previstos salvos — usado pelo modo simulação e pela
// edição manual da carga adicional ANTES de salvar, para mostrar a consequência na hora.

import { NextResponse } from "next/server";
import { criarClienteAdmin } from "@/lib/supabase-admin";
import { autenticarRequisicaoIntelligence } from "@/features/intelligence/auth";
import { temPermissao } from "@/lib/permissoes";
import { criarEscalaIO, resolverPrevisaoPorSemana } from "@/lib/escala/supabaseIO";
import { aplicarRascunhoItens, RascunhoInvalidoError, simularCobertura } from "@/lib/escala/simularCobertura";
import { INDISPONIVEL } from "@/features/produto-canonico/indicadores";
import { podeVerPrecoVenda, semValoresDeVenda } from "@/lib/precoVenda";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  const auth = await autenticarRequisicaoIntelligence(request);
  if (!auth || !(temPermissao(auth.usuario, "previsao") || temPermissao(auth.usuario, "escala_producao"))) {
    return NextResponse.json({ erro: "Não autorizado." }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const semana = typeof body?.semana_inicio === "string" ? body.semana_inicio : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(semana)) return NextResponse.json({ erro: "semana_inicio inválida." }, { status: 400 });

  try {
    const admin = criarClienteAdmin();
    const previsaoId = await resolverPrevisaoPorSemana(admin, semana);
    if (!previsaoId) return NextResponse.json({ erro: "Salve a Previsão desta semana antes de analisar a cobertura." }, { status: 404 });

    const estadoBase = await criarEscalaIO(admin, previsaoId).carregarEstado();
    let estado = estadoBase;
    if (Array.isArray(body.itens)) {
      try {
        estado = aplicarRascunhoItens(estadoBase, body.itens);
      } catch (e) {
        if (e instanceof RascunhoInvalidoError) return NextResponse.json({ erro: e.message }, { status: 400 });
        throw e;
      }
    }

    // Semana com o produto único (rotas alternativas): o simulador usa o motor LEGADO (cadeia linear por ordem) e daria número enganoso. Preferimos ausência de indicador a indicador errado.
    if (estado.produtoUnico) return NextResponse.json({ ok: true, indisponivel: true, mensagem: INDISPONIVEL.mensagem });

    const resultado = simularCobertura(estado, Date.now(), { sugerir: body.sugerir === true });
    // V15 (02/12): a simulação roda como service_role (com o preço gravado) — o CÁLCULO não muda. Para quem
    // não pode ver preço (ex.: só `escala_producao`), a RESPOSTA sai sem os valores de venda
    // (valorUnitario, valorPotencial, valorEmRisco, valorMarginal). Mesmo critério de pode_ver_preco_venda().
    const visivel = podeVerPrecoVenda(auth.usuario) ? resultado : semValoresDeVenda(resultado);
    return NextResponse.json({ ok: true, ...visivel });
  } catch (e) {
    console.error("escala/simular-cobertura:", e instanceof Error ? e.message : e);
    return NextResponse.json({ erro: "Falha ao simular a cobertura." }, { status: 500 });
  }
}

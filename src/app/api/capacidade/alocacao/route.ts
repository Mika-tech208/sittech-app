// A3 — Capacidade protegida (SOMENTE LEITURA; nada é gravado).
// Calcula a alocação da semana NO SERVIDOR com os dados completos (preço, salários, custos fixos), com a MESMA
// função da tela do administrador, e devolve só o resultado operacional (quantidades, déficit, gargalo, situação,
// uso das operações), por ordem de código/nome do produto. Assim quem tem `capacidade` sem acesso financeiro vê
// EXATAMENTE o plano do administrador, sem receber preço, custo, margem, lucro/hora nem a ordem de prioridade.
// Corpo: { semana_inicio: "AAAA-MM-DD" }. Exige a permissão `capacidade`.
import { NextResponse } from "next/server";
import { criarClienteAdmin } from "@/lib/supabase-admin";
import { autenticarRequisicaoIntelligence } from "@/features/intelligence/auth";
import { temPermissao } from "@/lib/permissoes";
import { calcularAlocacaoProtegida } from "@/lib/capacidade/alocacaoServidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Resposta por usuário e por instante: nunca guardar em cache (nem no navegador, nem em proxy/CDN).
const SEM_CACHE = { "Cache-Control": "private, no-store, max-age=0", Vary: "Authorization" };
const responder = (corpo: unknown, status = 200) => NextResponse.json(corpo, { status, headers: SEM_CACHE });

export async function POST(request: Request) {
  const auth = await autenticarRequisicaoIntelligence(request);
  if (!auth || !temPermissao(auth.usuario, "capacidade")) return responder({ erro: "Não autorizado." }, 403);
  const body = await request.json().catch(() => null);
  const semana = typeof body?.semana_inicio === "string" ? body.semana_inicio : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(semana)) return responder({ erro: "semana_inicio inválida." }, 400);
  try {
    const resultado = await calcularAlocacaoProtegida(criarClienteAdmin(), auth.supabaseAsUser, semana);
    return responder({ ok: true, ...resultado });
  } catch (e) {
    // só o tipo do erro vai para o log (nunca dados, valores ou a pilha com conteúdo)
    console.error("capacidade/alocacao: falha", e instanceof Error ? e.name : typeof e);
    return responder({ erro: "Não foi possível calcular a alocação agora." }, 500);
  }
}

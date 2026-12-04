// Refino do Apontamento (Precision UI): prova que "N paradas agora" da legenda é EXATAMENTE o número de ocorrências de
// parada ABERTAS das máquinas da grade — a mesma fonte que marca o cartão "PARADA AGORA" — e que a parada (CONDIÇÃO)
// aparece junto da SITUAÇÃO do apontamento (pendente, apontada, sem produção). Só no banco LOCAL sittech_e2e_apont.
// Acrescenta, só neste teste, paradas abertas numa máquina APONTADA, numa SEM PRODUÇÃO e numa máquina INATIVA (fora da grade).
import { test, expect, recriarBanco, novaPagina, abrirPainel, irParaPeriodo, sql } from "./comum";
import type { Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

const EXTRAS: [string, string][] = [["Montagem 19", "Manutenção"], ["Montagem 20", "Quebra"], ["Embalagem 21 (sint.)", "Manutenção"]];

function abrirParadasExtras() {
  const valores = EXTRAS.map(([m, mot]) => `('${m.replace(/'/g, "''")}','${mot}')`).join(",");
  sql(`insert into ocorrencias_maquina(maquina_id, tipo, motivo_id, produto_id, etapa_id, operacao_id, funcionario_id, periodo_id_abertura, descricao, aberta_em, criado_por)
    select m.id, (select categoria from motivos_parada where nome = x.mot), (select id from motivos_parada where nome = x.mot), mod.produto_id, mod.etapa_id, mod.operacao_id, mod.funcionario_id,
      'm2', 'Sintético refino — ' || x.mot, '2026-12-01 10:10:00-03', mod.criado_por
    from (values ${valores}) x(maq, mot) join maquinas m on trim(m.nome) = x.maq
    cross join lateral (select * from ocorrencias_maquina order by aberta_em desc limit 1) mod`);
}

/** Lê a legenda, os cartões e confere contra o banco (ocorrências com encerrada_em nulo das máquinas mostradas na grade). */
async function conferir(page: Page) {
  const legenda = page.locator(".pxap-legend-parada");
  await expect(legenda).toBeVisible();
  const n = Number(await legenda.getAttribute("data-paradas-agora"));
  expect(await legenda.textContent()).toContain(`${n} paradas agora`);

  const cartoes = await page.locator(".stx-ap-tile").evaluateAll((els) => els.map((el) => ({
    nome: (el.querySelector(".stx-ap-tile-nome")?.textContent ?? "").trim(),
    parada: el.classList.contains("parada"),
    situacao: el.getAttribute("data-estado"),
    situacaoVisivel: (el.querySelector(".pxap-estado-sob-parada")?.textContent ?? "").replace(/\s+/g, " ").trim(),
    faixa: (el.querySelector(".stx-ap-tile-pill.parada-agora")?.textContent ?? "").replace(/\s+/g, " ").trim(),
  })));
  const nomesGrade = cartoes.map((c) => c.nome);
  const paradasCartao = cartoes.filter((c) => c.parada).map((c) => c.nome).sort();

  const lista = nomesGrade.map((x) => `'${x.replace(/'/g, "''")}'`).join(",");
  const doBanco = sql(`select coalesce(string_agg(trim(m.nome), '|' order by trim(m.nome)), '') from ocorrencias_maquina o join maquinas m on m.id = o.maquina_id
    where o.encerrada_em is null and trim(m.nome) in (${lista})`).split("|").filter(Boolean).sort();
  const totalAbertas = Number(sql("select count(*) from ocorrencias_maquina where encerrada_em is null"));

  expect(n, "legenda = cartões PARADA AGORA").toBe(paradasCartao.length);
  expect(n, "legenda = ocorrências abertas das máquinas da grade").toBe(doBanco.length);
  expect(paradasCartao).toEqual(doBanco);
  // cada cartão parado mostra os dois eixos: condição (faixa) e situação do apontamento
  for (const c of cartoes.filter((x) => x.parada)) {
    expect(c.faixa).toContain("Parada agora");
    const rotulo = { pendente: "PENDENTE", apontado: "APONTADO", sem_producao: "SEM PRODUÇÃO" }[c.situacao as "pendente"];
    expect(c.situacaoVisivel, c.nome).toBe(`Situação do apontamento: ${rotulo}`);
  }
  return { n, totalAbertas, situacoes: [...new Set(cartoes.filter((c) => c.parada).map((c) => c.situacao))].sort(), paradasCartao };
}

test("N paradas agora = ocorrências abertas das máquinas da grade (período atual e retroativo; pendente, apontada, sem produção)", async ({ browser }) => {
  await recriarBanco(22);
  const { ctx, page } = await novaPagina(browser, "admin", { w: 1024, h: 768, tema: "light" });

  // 1) semente: 3 paradas abertas
  await abrirPainel(page);
  const r1 = await conferir(page);
  expect(r1.n).toBe(3);

  // 2) + parada numa APONTADA, numa SEM PRODUÇÃO e numa INATIVA (fora da grade: aberta no banco, mas não conta)
  abrirParadasExtras();
  await abrirPainel(page);
  const r2 = await conferir(page);
  expect(r2.n).toBe(5);
  expect(r2.totalAbertas).toBe(6);
  expect(r2.situacoes).toEqual(["apontado", "pendente", "sem_producao"]);

  // 3) a ocorrência é da máquina, não do período: outro período mostra as mesmas paradas
  await irParaPeriodo(page, "M1 · 07:12–08:48");
  const r3 = await conferir(page);
  expect(r3.paradasCartao).toEqual(r2.paradasCartao);
  console.log(`paradas: semente ${r1.n} · com extras ${r2.n} na grade (abertas no banco: ${r2.totalAbertas}) · situações ${r2.situacoes.join(", ")}`);
  await ctx.close();
});

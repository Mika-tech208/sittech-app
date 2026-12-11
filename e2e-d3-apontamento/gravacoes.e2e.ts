// Fluxos que GRAVAM (banco recriado no início). Depois de cada fluxo, retrato NORMALIZADO do banco (dump-gravacoes.sql:
// sem ids nem carimbos de tempo) → retratos/<rotulo>/gravacoes/<fluxo>.json. O projeto "comparar" exige ANTES == DEPOIS.
// Relógio do navegador fixo (01/12 10:30); o servidor usa o real → os lançamentos usam "Outro período" (RPC retroativa),
// como os testes antigos (o lançamento no período "atual" iria para a data/hora real do servidor).
import { test, expect, recriarBanco, novaPagina, abrirPainel, abrirRealizados, irParaPeriodo, agoraBanco, retratoBanco, gravarRetrato, flags, foto, senhaDeTeste, GATEWAY, sql, type PerfilId } from "./comum";
import type { Browser, Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });
const tile = (p: Page, nome: string) => p.locator(".stx-ap-tile").filter({ has: p.locator(".stx-ap-tile-nome", { hasText: new RegExp(`^${nome.replace(/[()]/g, "\\$&")}$`) }) });

// Chamadas RPC que a tela fez (corpo com ids trocados por nomes; chave de idempotência só como "<uuid>") e a resposta (status).
// Compara o que a tela PEDE ao banco, inclusive quando o banco recusa por regra de horário do SERVIDOR (ver abrir ocorrência).
function nomesPorId(): Map<string, string> {
  const linhas = sql("select id||'|'||trim(nome) from maquinas union all select id||'|'||nome from produtos union all select id||'|'||nome from funcionarios union all select id||'|'||nome from motivos_parada union all select a.id||'|apontamento '||a.data||' '||a.periodo_id||' '||trim(m.nome) from apontamentos_producao a join maquinas m on m.id=a.maquina_id where a.data >= '2026-11-01'");
  return new Map(linhas.split(/\r?\n/).filter(Boolean).map((l) => [l.slice(0, 36), l.slice(37)]));
}
async function fluxo(browser: Browser, nome: string, perfil: PerfilId, passos: (p: Page) => Promise<void>, opts: { w?: number; h?: number; toque?: boolean } = {}) {
  const t0 = agoraBanco();
  const nomes = nomesPorId();
  const { ctx, page, externos } = await novaPagina(browser, perfil, { w: opts.w, h: opts.h, toque: opts.toque, tema: "light" });
  const rpcs: { rpc: string; corpo: unknown; status?: number; resposta?: string }[] = [];
  page.on("response", async (resp) => {
    const u = resp.url();
    if (!u.includes("/rest/v1/rpc/") || resp.request().method() !== "POST") return;
    const rpc = u.split("/rpc/")[1].split("?")[0];
    if (/^(resolver_periodo|regularizacao_historica_estado|obter_|escala_)/.test(rpc)) return; // leituras
    const troca = (v: unknown): unknown => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-/.test(v) ? (nomes.get(v) ?? "<uuid>") : Array.isArray(v) ? v.map(troca) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, troca(x)])) : v;
    let corpo: unknown = null; try { corpo = troca(resp.request().postDataJSON()); } catch { /* */ }
    let resposta = ""; try { resposta = resp.ok() ? "" : (await resp.text()).slice(0, 200); } catch { /* */ }
    rpcs.push({ rpc, corpo, status: resp.status(), resposta });
  });
  await passos(page);
  await page.waitForTimeout(1500);
  await ctx.close();
  expect(externos).toEqual([]);
  const r = { ...(retratoBanco(t0) as Record<string, unknown>), rpcs: rpcs.map((x) => ({ ...x, resposta: x.resposta?.replace(/Horário [\d:.]+/, "Horário <servidor>") })) };
  gravarRetrato(`gravacoes/${nome}`, r);
  return r as Record<string, unknown> & { apontamentos_tocados: unknown[]; rpcs: typeof rpcs };
}
async function preencherProducao(p: Page, qtd: string, refugo: string) {
  const s = p.locator(".stx-modal-backdrop .stx-ap-select");
  await expect(s.first().locator("option").nth(1)).toBeAttached();
  await s.nth(0).selectOption({ index: 1 });
  await s.nth(1).selectOption({ index: 1 });
  const n = p.locator(".stx-modal-backdrop input.stx-ap-input[type=number]");
  await n.nth(0).fill(qtd); await n.nth(1).fill(refugo);
}
const token = async (email: string) => (await (await fetch(`${GATEWAY}/auth/v1/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: senhaDeTeste() }) })).json()).access_token as string;

test.beforeAll(async () => { await recriarBanco(22); });

test("lançar com refugo e parada manual (01/12 M1, Rosqueadeira 7)", async ({ browser }) => {
  const r = await fluxo(browser, "01-lancar-refugo-parada", "supervisao", async (p) => {
    await abrirPainel(p);
    await irParaPeriodo(p, "M1 · 07:12–08:48");
    await tile(p, "Rosqueadeira 7").click();
    await p.getByRole("button", { name: "Registrar produção" }).click();
    await preencherProducao(p, "500", "12");
    await p.getByRole("button", { name: "+ Adicionar parada" }).click();
    await p.locator(".stx-ap-parada-form select").selectOption({ label: "Regulagem" });
    await p.getByPlaceholder("Minutos").fill("15");
    await p.getByRole("button", { name: "Adicionar", exact: true }).click();
    await foto(p, "70-form-preenchido-com-parada");
    await p.getByRole("button", { name: "Salvar apontamento" }).click();
    await expect(p.locator(".stx-modal-backdrop").getByText("Performance").first()).toBeVisible();
    await foto(p, "71-confirmacao-apontamento");
  });
  expect(r.apontamentos_tocados.length).toBe(1);
});

test("sem produção (01/12 M1, Parafusadeira 10)", async ({ browser }) => {
  const r = await fluxo(browser, "02-sem-producao", "supervisao", async (p) => {
    await abrirPainel(p);
    await irParaPeriodo(p, "M1 · 07:12–08:48");
    await tile(p, "Parafusadeira 10").click();
    await p.getByRole("button", { name: "Sem produção neste período" }).click();
    await p.locator(".stx-ap-motivo-btn", { hasText: "Falta de operador" }).click();
    await p.getByRole("button", { name: "Confirmar" }).click();
    await expect(p.getByText("Sem produção — Falta de operador")).toBeVisible();
    await foto(p, "72-confirmacao-sem-producao");
  });
  expect(r.apontamentos_tocados.length).toBe(1);
});

test("retroativo em data anterior (30/11 T2, Montagem 18B)", async ({ browser }) => {
  const r = await fluxo(browser, "03-retroativo", "supervisao", async (p) => {
    await abrirPainel(p);
    await irParaPeriodo(p, "T2 · 14:20–15:40", "30/11/2026");
    await foto(p, "73-retroativo-3011-t2");
    await tile(p, "Montagem 18B").click();
    await p.getByRole("button", { name: "Registrar produção" }).click();
    await preencherProducao(p, "300", "0");
    await p.getByRole("button", { name: "Salvar apontamento" }).click();
    await expect(p.locator(".stx-modal-backdrop").getByText("Performance").first()).toBeVisible();
  });
  expect(r.apontamentos_tocados.length).toBe(1);
});

test("editar (01/12 M2, Embalagem 17B: 2950 → 2955)", async ({ browser }) => {
  const r = await fluxo(browser, "04-editar", "admin", async (p) => {
    await abrirPainel(p);
    await tile(p, "Embalagem 17B").click();
    await p.getByRole("button", { name: "Editar apontamento" }).click();
    const q = p.locator(".stx-modal-backdrop input.stx-ap-input[type=number]").first();
    await q.fill("2955");
    await p.getByPlaceholder(/^Ex: balança/).fill("conferência na balança (teste e2e)");
    await p.getByRole("button", { name: /^Salvar/ }).click();
    await expect(p.getByRole("button", { name: "Editar apontamento" })).toBeVisible();
  });
  expect(r.apontamentos_tocados.length).toBe(1);
});

test("excluir permitido (admin, 01/12 M2, Rosqueadeira 6)", async ({ browser }) => {
  const r = await fluxo(browser, "05-excluir-permitido", "admin", async (p) => {
    await abrirPainel(p);
    await tile(p, "Rosqueadeira 6").click();
    await p.getByRole("button", { name: "Excluir apontamento" }).click();
    await foto(p, "74-confirmar-exclusao");
    // D3: a tela nova pede "Motivo da exclusão (obrigatório)"; a antiga não tem o campo (o retrato do banco mostra a diferença)
    const motivo = p.getByPlaceholder(/duplicidade/);
    if (await motivo.count()) await motivo.fill("lançado em duplicidade (teste e2e)");
    const [resp] = await Promise.all([
      // D3 (transição): com o banco ainda sem a versão com motivo, o app novo recebe 404 (PGRST202) e repete a chamada de
      // hoje; vale a resposta final (≠ 404). Com o banco novo há uma chamada só.
      p.waitForResponse((x) => x.url().includes("/rpc/excluir_apontamento_producao") && x.status() !== 404),
      p.getByRole("button", { name: "Sim, excluir apontamento" }).click(),
    ]);
    expect(resp.ok()).toBe(true);
  });
  expect(r.apontamentos_total).toBeDefined();
});

test("excluir recusado (supervisão sem histórico: sem botão; RPC recusa)", async ({ browser }) => {
  let status = 0;
  const r = await fluxo(browser, "06-excluir-recusado", "supervisao_fech", async (p) => {
    await abrirPainel(p);
    await tile(p, "Parafusadeira 12").click();
    await expect(p.getByRole("button", { name: "Editar apontamento" })).toBeVisible();
    await expect(p.getByRole("button", { name: "Excluir apontamento" })).toHaveCount(0);
    const id = sql("select a.id from apontamentos_producao a join maquinas m on m.id=a.maquina_id where a.data='2026-12-01' and a.periodo_id='m2' and trim(m.nome)='Parafusadeira 12'");
    const t = await token("usuario2@e2e.invalid");
    const resp = await p.request.post(`${GATEWAY}/rest/v1/rpc/excluir_apontamento_producao`, { headers: { authorization: `Bearer ${t}`, apikey: t, "content-type": "application/json" }, data: { p_apontamento_id: id } });
    status = resp.status();
  });
  expect(status).toBeGreaterThanOrEqual(400);
  expect(r.apontamentos_tocados).toEqual([]);
});

test("ocorrência: informar máquina parada (Rosqueadeira 7) e encerrar (Parafusadeira 11)", async ({ browser }) => {
  const oc = await fluxo(browser, "07-ocorrencia-abrir", "supervisao", async (p) => {
    await abrirPainel(p);
    await p.getByRole("button", { name: "Informar máquina parada" }).click();
    const s = p.locator(".stx-modal-backdrop .stx-ap-select");
    await s.nth(0).selectOption({ label: "Rosqueadeira 7" });
    await expect(s.nth(1).locator("option").nth(1)).toBeAttached();
    await s.nth(1).selectOption({ index: 1 });
    await s.nth(2).selectOption({ index: 1 });
    await expect(s.nth(3).locator("option").nth(1)).toBeAttached();
    await s.nth(3).selectOption({ label: "Manutenção" });
    await p.getByPlaceholder("Descreva o problema").fill("vazamento de óleo (teste e2e)");
    await foto(p, "75-informar-parada-preenchido");
    const [resp] = await Promise.all([
      p.waitForResponse((x) => x.url().includes("/rpc/abrir_ocorrencia_maquina")),
      p.locator(".stx-modal-backdrop").getByRole("button", { name: "Informar máquina parada" }).click(),
    ]);
    // A RPC usa o relógio REAL do servidor: fora dos períodos cadastrados (ex.: à noite) o banco recusa ("Horário … não está
    // dentro de nenhum período"). Nos dois casos a tela tem de reagir igual ANTES e DEPOIS (o retrato compara pedido e resposta).
    if (resp.ok()) await expect(p.locator(".stx-ap-confirm-check")).toHaveText("🔴 Máquina parada");
    else await expect(p.locator(".stx-modal-backdrop .stx-ap-error")).toHaveText("Não foi possível salvar. Tente novamente.");
    await foto(p, "77-informar-parada-resposta");
  });
  const ocRpc = oc.rpcs.find((x) => x.rpc === "abrir_ocorrencia_maquina")!;
  expect((oc as { ocorrencias_tocadas: unknown[] }).ocorrencias_tocadas.length, "ocorrência gravada se o servidor aceitou").toBe(ocRpc.status! < 300 ? 1 : 0);
  await fluxo(browser, "08-ocorrencia-encerrar", "supervisao", async (p) => {
    await abrirPainel(p);
    await tile(p, "Parafusadeira 11").getByRole("button", { name: "Parada agora" }).click();
    await p.getByPlaceholder("Descreva a solução").fill("troca do rolamento (teste e2e)");
    const [resp] = await Promise.all([
      p.waitForResponse((x) => x.url().includes("/rpc/encerrar_ocorrencia_maquina")),
      p.getByRole("button", { name: "Encerrar parada" }).click(),
    ]);
    expect(resp.ok()).toBe(true);
    // comportamento atual: ao encerrar, o cartão deixa de estar parado e o modal some na hora (a confirmação não chega a aparecer)
    await expect(tile(p, "Parafusadeira 11")).not.toHaveClass(/parada/);
  });
});

test("reabrir período confirmado (06/11 M3, Montagem 18; flags ligadas SÓ no banco local)", async ({ browser }) => {
  flags("ligar");
  try {
    await fluxo(browser, "09-reabrir-periodo", "supervisao_fech", async (p) => {
      await abrirRealizados(p);
      await p.getByRole("button", { name: "Filtros" }).click();
      const datas = p.getByPlaceholder("dd/mm/aaaa");
      await datas.nth(0).fill("06/11/2026"); await datas.nth(0).press("Escape");
      await datas.nth(1).fill("06/11/2026"); await datas.nth(1).press("Escape");
      await p.getByRole("button", { name: "Filtrar" }).click();
      const linha = p.locator(".stx-apr-row").filter({ has: p.getByText("06/11/2026 · M3 · Montagem 18", { exact: true }) });
      await expect(linha).toHaveCount(1);
      await linha.click();
      await p.getByRole("button", { name: "Editar apontamento" }).click();
      const qtd = p.locator(".stx-modal-backdrop input.stx-ap-input[type=number]").first();
      const qAntes = Number(await qtd.inputValue());
      await qtd.fill(String(qAntes + 1));
      await p.getByPlaceholder(/^Ex: balança/).fill("teste e2e: período confirmado");
      await p.getByRole("button", { name: /^Salvar/ }).click();
      const reabrir = p.getByRole("button", { name: /REABRIR PER/ });
      await expect(reabrir).toBeVisible();
      await p.getByPlaceholder("Motivo da reabertura (obrigatório)").fill("correção de lançamento (teste e2e)");
      await foto(p, "76-reabrir-periodo");
      await reabrir.click();
      await expect(reabrir).toHaveCount(0);
      await p.getByRole("button", { name: /^Salvar/ }).click();
      const q = "select a.quantidade_produzida from apontamentos_producao a join maquinas m on m.id=a.maquina_id where a.data='2026-11-06' and a.periodo_id='m3' and trim(m.nome)='Montagem 18'";
      await expect.poll(() => Number(sql(q))).toBe(qAntes + 1);
    });
  } finally { flags("restaurar"); }
});

test("duplicidade: duplo clique e duplo toque em Salvar não geram dois lançamentos", async ({ browser }) => {
  const r1 = await fluxo(browser, "10-duplo-clique", "supervisao", async (p) => {
    await abrirPainel(p);
    await irParaPeriodo(p, "M1 · 07:12–08:48");
    await tile(p, "Montagem 18B").click();
    await p.getByRole("button", { name: "Registrar produção" }).click();
    await preencherProducao(p, "410", "3");
    await p.getByRole("button", { name: "Salvar apontamento" }).dblclick();
    await expect(p.locator(".stx-modal-backdrop").getByText("Performance").first()).toBeVisible();
  });
  expect(r1.apontamentos_tocados.length, "duplo clique = 1 linha").toBe(1);
  const r2 = await fluxo(browser, "11-duplo-toque", "supervisao", async (p) => {
    await abrirPainel(p);
    await irParaPeriodo(p, "M1 · 07:12–08:48");
    await tile(p, "Parafusadeira 9").tap();
    await p.getByRole("button", { name: "Registrar produção" }).tap();
    await preencherProducao(p, "620", "0");
    const b = p.getByRole("button", { name: "Salvar apontamento" });
    const caixa = (await b.boundingBox())!;  // duplo toque real: dois toques seguidos no mesmo ponto, sem esperar a tela
    await p.touchscreen.tap(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await p.touchscreen.tap(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await expect(p.locator(".stx-modal-backdrop").getByText("Performance").first()).toBeVisible();
  }, { w: 768, h: 1024, toque: true });
  expect(r2.apontamentos_tocados.length, "duplo toque = 1 linha").toBe(1);
  // duplo toque no "Sem produção → Confirmar"
  const r3 = await fluxo(browser, "12-duplo-toque-sem-producao", "supervisao", async (p) => {
    await abrirPainel(p);
    await tile(p, "Rosqueadeira 7").tap();
    await p.getByRole("button", { name: "Sem produção neste período" }).tap();
    await p.locator(".stx-ap-motivo-btn", { hasText: "Falta de material" }).tap();
    const b = p.getByRole("button", { name: "Confirmar" });
    const caixa = (await b.boundingBox())!;  // duplo toque real: dois toques seguidos no mesmo ponto, sem esperar a tela
    await p.touchscreen.tap(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await p.touchscreen.tap(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await p.waitForTimeout(1500);
  }, { w: 768, h: 1024, toque: true });
  // período atual (M2) usa a RPC NÃO retroativa: o servidor grava na data/hora REAL; o que importa aqui é "no máximo 1 linha"
  expect(r3.apontamentos_tocados.length, "duplo toque sem produção ≤ 1 linha").toBeLessThanOrEqual(1);
});

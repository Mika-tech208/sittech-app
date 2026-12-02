// Fluxos da Escala que dependem do SERVIDOR (software original): gerar, regerar, gerar PDF e fechamento.
// Só no banco anonimizado sittech_e2e. Registra o comportamento ATUAL (inclusive recusas), sem julgar.
import { test, expect } from "./fixtures";
import { consultar, contar, tokenDe } from "../ambiente/ambiente";

const SEMANA = "2026-11-30";
const limpar = (o: unknown): unknown =>
  JSON.parse(JSON.stringify(o, (k, v) => (/(^id$|_id$|_em$|^at$|hash|sha|versao_id|token)/i.test(k) || /Em$/.test(k) ? "<volátil>" : v)));

test("gerar escala pela tela: resposta do servidor e efeito no banco", async ({ abrirComo }) => {
  test.setTimeout(180_000);
  const p = await abrirComo("admin", "/escala-producao");
  await expect(p.getByText("Semana de 30/11 a 06/12/2026")).toBeVisible();
  const botao = p.getByRole("button", { name: /^(Gerar escala|Regerar a partir do próximo período)$/ });
  const rotulo = await botao.innerText();
  const diasAntes = await contar("escala_producao_dias", `data=gte.${SEMANA}&data=lte.2026-12-06`);
  const [resp] = await Promise.all([
    p.waitForResponse((r) => r.url().includes("/api/escala/gerar"), { timeout: 120_000 }),
    botao.click(),
  ]);
  const corpo = await resp.json().catch(() => ({}));
  const diasDepois = await contar("escala_producao_dias", `data=gte.${SEMANA}&data=lte.2026-12-06`);
  expect(JSON.stringify(limpar({ rotulo, status: resp.status(), corpo, diasAntes, diasDepois }), null, 2)).toMatchSnapshot("gerar-escala.json");
  if (resp.ok() && (corpo as { ok?: boolean }).ok) expect(diasDepois).toBeGreaterThanOrEqual(diasAntes);
});

test("regerar: segunda chamada é aceita ou recusada de forma consistente (sem duplicar dias)", async ({ request }) => {
  const t = await tokenDe("admin1@e2e.invalid");
  const r = await request.post("/api/escala/gerar", { headers: { authorization: `Bearer ${t}` }, data: { semana_inicio: SEMANA } });
  const dias = await consultar<{ data: string }[]>(`escala_producao_dias?select=data&data=gte.${SEMANA}&data=lte.2026-12-06`);
  expect(new Set(dias.map((d) => d.data)).size, "um registro por dia").toBe(dias.length);
  expect(JSON.stringify(limpar({ status: r.status(), corpo: await r.json().catch(() => null) }), null, 2)).toMatchSnapshot("regerar.json");
});

test("gerar PDF da escala planejada pela tela: nova versão gravada e PDF válido para download", async ({ abrirComo }) => {
  test.setTimeout(180_000);
  const antes = await contar("escala_relatorios");
  const p = await abrirComo("admin", "/escala-producao");
  await p.getByRole("button", { name: /^GERAR PDF/ }).click();
  const gerarPlanejada = p.getByRole("button", { name: /^Escala planejada \(nova versão v\d+\)$/ });
  await expect(gerarPlanejada).toBeEnabled();
  const [resp] = await Promise.all([p.waitForResponse((r) => r.url().endsWith("/api/escala/relatorios") && r.request().method() === "POST", { timeout: 120_000 }), gerarPlanejada.click()]);
  const corpo = await resp.json().catch(() => ({}));
  const depois = await contar("escala_relatorios");
  expect(JSON.stringify(limpar({ status: resp.status(), corpo, novasLinhas: depois - antes }), null, 2)).toMatchSnapshot("gerar-pdf.json");
  if (resp.ok()) {
    const [download] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Baixar PDF" }).first().click()]);
    const caminho = await download.path();
    const bytes = (await import("node:fs")).readFileSync(caminho!);
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    // Registra o nome ATUAL. O inventário (D3) mostra 3 padrões de nome diferentes; o baixado pela lista é o do servidor.
    // Defeito preexistente D3: o nome depende do botão (lista = padrão do cliente; resumo = padrão do servidor). Ambos registrados.
    expect(download.suggestedFilename()).toMatch(/^SITTECH_Revezamento_2026-11-30_(a_2026-12-06_v\d+|v\d+_planejado)\.pdf$/);
  }
});

test("fechamento de período (API usada pelo Apontamento): perfil com permissão × sem permissão", async ({ request }) => {
  const comPerm = await tokenDe("usuario2@e2e.invalid"); // escala_fechamento
  const semPerm = await tokenDe("semperm@e2e.invalid");
  const corpo = { data: "2026-12-01", periodo_id: "m1" };
  const a = await request.post("/api/escala/fechamento/abrir", { headers: { authorization: `Bearer ${comPerm}` }, data: corpo });
  const b = await request.post("/api/escala/fechamento/abrir", { headers: { authorization: `Bearer ${semPerm}` }, data: corpo });
  expect(b.status(), "sem permissão é recusado").toBe(403);
  expect(JSON.stringify(limpar({ comPermissao: { status: a.status(), corpo: await a.json().catch(() => null) }, semPermissao: { status: b.status() } }), null, 2)).toMatchSnapshot("fechamento-abrir.json");
});

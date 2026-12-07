// DEPOIS (Precision UI — Fase 4): mesma lista do ANTES (ordem, textos, valores, tons), mesmos fluxos de gravação,
// perfis e modo privado. Banco isolado sittech_e2e_produtos; a gravação é conferida direto no banco pelo gateway.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import type { Page } from "@playwright/test";
import { test, expect, abrirProdutos, estadoDe, extrairDepois, PASTA_REF, rest } from "./comum";

test.describe.configure({ mode: "serial" });
test.use({ storageState: estadoDe("admin") });

const ref = (arq: string) => JSON.parse(fs.readFileSync(path.join(PASTA_REF, arq), "utf8"));
const linha = (p: Page, nome: string) => p.getByTestId("produto-linha").filter({ has: p.getByRole("heading", { name: nome, exact: true }) });
const NOME = "E2E Fase 4 — Produto criado pela tela";
const NOME_EDITADO = "E2E Fase 4 — Produto editado pela tela";
const NOVA_OP = "Operação E2E Fase 4";

function pngMinimo(): Buffer {
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; } return (c ^ 0xffffffff) >>> 0; };
  const ch = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const W = 64, cru = Buffer.alloc((W * 3 + 1) * W, 0x9a);
  for (let y = 0; y < W; y++) cru[y * (W * 3 + 1)] = 0;
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(W, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch("IHDR", ih), ch("IDAT", zlib.deflateSync(cru)), ch("IEND", Buffer.alloc(0))]);
}

test("lista do admin idêntica ao ANTES (ordem, nomes, referências, fluxo, valores, tons) + cabeçalho e nota", async ({ page }) => {
  await abrirProdutos(page);
  const antes = ref("lista-admin.json");
  await expect(page.getByText(antes.cabecalho)).toBeVisible();
  await expect(page.getByText(antes.nota)).toBeVisible();
  expect(await extrairDepois(page)).toEqual(antes.lista);
});

test("modo privado: mesmos valores ocultos do ANTES", async ({ page }) => {
  await abrirProdutos(page);
  await page.getByRole("button", { name: "Ocultar valores" }).click();
  const depois = await extrairDepois(page);
  expect(depois).toEqual(ref("lista-admin-privado.json"));
  expect(JSON.stringify(depois)).not.toMatch(/R\$ \d/); // nenhum valor em reais visível
});

test("perfil só Produtos (sem Financeiro): mesma lista; perfil sem Produtos: acesso restrito como antes", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: estadoDe("produtos"), viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const p = await ctx.newPage();
  await abrirProdutos(p);
  expect(await extrairDepois(p)).toEqual(ref("lista-produtos.json"));
  await ctx.close();
  const ctx2 = await browser.newContext({ storageState: estadoDe("usuario1"), viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const p2 = await ctx2.newPage();
  await p2.goto("/produtos");
  await expect(p2.getByText("Você não tem permissão para acessar esta área.")).toBeVisible({ timeout: 60_000 });
  await expect(p2.getByTestId("produto-linha")).toHaveCount(0);
  await expect(p2.getByRole("button", { name: "+ Novo produto" })).toHaveCount(0);
  await ctx2.close();
});

test("produto único com rotas: duas rotas, etapas comuns marcadas, melhor rota pelo mesmo lucro/hora da ordenação", async ({ page }) => {
  await abrirProdutos(page);
  const pu = linha(page, 'Conector 3/4" (Produto Único)');
  await expect(pu.getByText("Produto único · 2 rotas")).toBeVisible();
  await expect(pu.getByTestId("rota")).toHaveCount(2);
  await expect(pu.getByText("comum às rotas")).toHaveCount(4); // Etiquetar e Embalar nas duas rotas
  const lucros = await pu.getByTestId("lucro-hora").allTextContents(); // ["R$ 36,60", "R$ 59,72"]
  await expect(pu.getByTestId("rota").nth(lucros[1] > lucros[0] ? 1 : 0).getByText("maior lucro/hora")).toBeVisible();
  await expect(pu.getByText("maior lucro/hora")).toHaveCount(1);
  // pausado nunca recebe destaque de melhor rota nem tom
  await expect(page.locator('[data-pausado] [data-tom]')).toHaveCount(0);
});

test("validação: sem nome/valor nada é gravado e o formulário continua aberto (como antes); foto inválida mostra o mesmo erro", async ({ page }) => {
  await abrirProdutos(page);
  const antes = (await rest<unknown[]>("produtos?select=id")).length;
  await page.getByRole("button", { name: "+ Novo produto" }).click();
  await page.getByRole("button", { name: "Adicionar produto" }).click();
  await page.waitForTimeout(800);
  await expect(page.getByRole("button", { name: "Adicionar produto" })).toBeVisible();
  expect((await rest<unknown[]>("produtos?select=id")).length).toBe(antes);
  await page.getByTestId("arquivo-imagem").setInputFiles({ name: "nota.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
  await expect(page.getByRole("alert").filter({ hasText: "Use uma foto JPG, PNG ou WebP." })).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("button", { name: "+ Novo produto" })).toBeVisible();
});

test("criar: campos, prioridade, etapas (operação nova incluída), metas, máquina e foto gravados", async ({ page }) => {
  await abrirProdutos(page);
  await page.getByRole("button", { name: "+ Novo produto" }).click();
  await page.getByPlaceholder("Ex: Suporte de fixação industrial").fill(NOME);
  await page.getByPlaceholder("Ex: SF-1024").fill("E2E-F4");
  await page.getByPlaceholder("0,00").fill("1,50");
  await page.getByLabel("Prioridade").selectOption("alta");
  await page.getByTestId("arquivo-imagem").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: pngMinimo() });
  await expect(page.getByRole("button", { name: "Trocar foto" })).toBeVisible();
  await page.getByRole("button", { name: "+ Adicionar etapa" }).click();
  await page.getByLabel("Operação da etapa 1").selectOption("Rosquear");
  const e1 = page.getByTestId("form-etapa").nth(0);
  for (const [i, per] of ["M1", "M2", "M3", "T1", "T2", "T3"].entries()) await e1.getByLabel(per, { exact: true }).fill(String(1000 + i * 100));
  await e1.getByRole("checkbox", { name: "Rosqueadeira 3" }).check();
  await page.getByRole("button", { name: "+ Adicionar etapa" }).click();
  await page.getByLabel("Operação da etapa 2").selectOption("__nova__");
  await page.getByPlaceholder("Ex: Rosquear, Parafusar…").fill(NOVA_OP);
  await page.getByPlaceholder("Ex: Rosquear, Parafusar…").press("Enter");
  await expect(page.getByLabel("Operação da etapa 2")).toHaveValue(NOVA_OP);
  const e2 = page.getByTestId("form-etapa").nth(1);
  await expect(e2.getByText(`Nenhuma máquina cadastrada pra "${NOVA_OP}" ainda — cadastre na aba Máquinas.`)).toBeVisible();
  await e2.getByLabel("M1", { exact: true }).fill("500");
  await page.getByRole("button", { name: "Adicionar produto" }).click();

  const l = linha(page, NOME);
  await expect(l).toBeVisible();
  await expect(l.getByTestId("produto-ref")).toHaveText("E2E-F4");
  await expect(l.getByTestId("valor-recebido")).toHaveText("R$ 1,50");
  await expect(l.getByTestId("etapa")).toHaveCount(2);
  await expect(l.getByTestId("etapa").nth(0).getByTestId("etapa-maquinas")).toHaveText("Rosqueadeira 3");
  await expect(l.getByTestId("etapa").nth(0).getByTestId("etapa-meta-valor")).toHaveText(["1.000", "1.100", "1.200", "1.300", "1.400", "1.500"]);
  await expect(l.getByTitle("Ver foto")).toBeVisible();

  const [prod] = await rest<{ id: string; referencia: string; valor_unitario: number; prioridade: string; ativo: boolean; imagem_path: string | null }[]>(`produtos?select=id,referencia,valor_unitario,prioridade,ativo,imagem_path&nome=eq.${encodeURIComponent(NOME)}`);
  expect(prod).toMatchObject({ referencia: "E2E-F4", valor_unitario: 1.5, prioridade: "alta", ativo: true });
  expect(prod.imagem_path).toBeTruthy();
  const etapas = await rest<{ ordem: number; meta_m1: number; meta_t3: number; operacoes: { nome: string }; roteiro_etapa_maquinas: unknown[] }[]>(`roteiro_etapas?select=ordem,meta_m1,meta_t3,operacoes(nome),roteiro_etapa_maquinas(maquina_id)&produto_id=eq.${prod.id}&order=ordem`);
  expect(etapas.map((e) => [e.operacoes.nome, e.meta_m1, e.meta_t3, e.roteiro_etapa_maquinas.length])).toEqual([["Rosquear", 1000, 1500, 1], [NOVA_OP, 500, 0, 0]]);
});

test("editar: nome, valor, remover etapa, meta e tirar foto — gravados pela mesma RPC", async ({ page }) => {
  await abrirProdutos(page);
  await linha(page, NOME).getByRole("button", { name: `Editar ${NOME}` }).click();
  await expect(page.getByRole("button", { name: "Salvar alterações" })).toBeVisible();
  await expect(page.getByPlaceholder("Ex: Suporte de fixação industrial")).toHaveValue(NOME);
  await expect(page.getByLabel("Prioridade")).toHaveValue("alta");
  await page.getByPlaceholder("Ex: Suporte de fixação industrial").fill(NOME_EDITADO);
  await page.getByPlaceholder("0,00").fill("2,25");
  await page.getByTestId("form-etapa").nth(1).getByRole("button", { name: "Remover etapa" }).click();
  await page.getByTestId("form-etapa").nth(0).getByLabel("T3", { exact: true }).fill("1600");
  await page.getByRole("button", { name: "Tirar foto" }).click();
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  const l = linha(page, NOME_EDITADO);
  await expect(l).toBeVisible();
  await expect(l.getByTestId("etapa")).toHaveCount(1);
  await expect(l.getByTestId("valor-recebido")).toHaveText("R$ 2,25");
  await expect(l.getByTestId("sem-imagem")).toBeVisible();
  const [prod] = await rest<{ id: string; valor_unitario: number; imagem_path: string | null }[]>(`produtos?select=id,valor_unitario,imagem_path&nome=eq.${encodeURIComponent(NOME_EDITADO)}`);
  expect(prod.valor_unitario).toBe(2.25);
  expect(prod.imagem_path).toBeNull();
  const etapas = await rest<{ meta_t3: number }[]>(`roteiro_etapas?select=meta_t3&produto_id=eq.${prod.id}`);
  expect(etapas.map((e) => e.meta_t3)).toEqual([1600]);
});

test("pausar vai para o grupo Pausados; retomar volta — campo ativo gravado", async ({ page }) => {
  await abrirProdutos(page);
  await linha(page, NOME_EDITADO).getByRole("button", { name: `Pausar ${NOME_EDITADO}` }).click();
  await expect(linha(page, NOME_EDITADO)).toHaveAttribute("data-pausado", "true");
  await expect(linha(page, NOME_EDITADO).getByTestId("produto-pausado")).toHaveText("pausado");
  await expect(linha(page, NOME_EDITADO).locator("[data-tom]")).toHaveCount(0);
  const nomes = await page.getByTestId("produto-nome").allTextContents();
  const iPausados = (await extrairDepois(page)).findIndex((x) => x.pausado);
  expect(nomes.indexOf(NOME_EDITADO)).toBeGreaterThanOrEqual(iPausados);
  await expect.poll(async () => (await rest<{ ativo: boolean }[]>(`produtos?select=ativo&nome=eq.${encodeURIComponent(NOME_EDITADO)}`))[0].ativo).toBe(false);
  await linha(page, NOME_EDITADO).getByRole("button", { name: `Retomar ${NOME_EDITADO}` }).click();
  await expect(linha(page, NOME_EDITADO)).not.toHaveAttribute("data-pausado", /.*/);
  await expect.poll(async () => (await rest<{ ativo: boolean }[]>(`produtos?select=ativo&nome=eq.${encodeURIComponent(NOME_EDITADO)}`))[0].ativo).toBe(true);
});

// Fase 9 (G1): excluir passou a pedir confirmação. Mudança PRETENDIDA: o roteiro confirma no diálogo; a mensagem de recusa
// (a mesma de antes) aparece no diálogo; a gravação e o resultado no banco continuam os mesmos.
test("excluir: com confirmação (Fase 9 G1); produto em previsão mostra a mesma mensagem e continua na lista", async ({ page }) => {
  await abrirProdutos(page);
  await linha(page, 'Luva 3/4"').getByRole("button", { name: 'Excluir Luva 3/4"' }).click();
  await page.locator("[data-f9-confirmar]").click();
  await expect(page.getByText("Esse produto está referenciado em uma previsão lançada e não pode ser excluído — pause ele em vez de excluir.").first()).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(linha(page, 'Luva 3/4"')).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Produtos", level: 1 })).toBeVisible({ timeout: 90_000 });
  await linha(page, NOME_EDITADO).getByRole("button", { name: `Excluir ${NOME_EDITADO}` }).click();
  await page.locator("[data-f9-confirmar]").click();
  await expect(linha(page, NOME_EDITADO)).toHaveCount(0);
  await expect.poll(async () => (await rest<unknown[]>(`produtos?select=id&nome=eq.${encodeURIComponent(NOME_EDITADO)}`)).length).toBe(0);
});

test("depois dos fluxos a lista volta a ser idêntica ao ANTES", async ({ page }) => {
  await abrirProdutos(page);
  expect(await extrairDepois(page)).toEqual(ref("lista-admin.json").lista);
});

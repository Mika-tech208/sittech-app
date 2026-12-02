// Navegação e permissões do SOFTWARE ORIGINAL: o que cada perfil vê e o que é recusado (tela E servidor).
import { test, expect } from "./fixtures";
import { PERFIS, lerEnvE2e, GATEWAY } from "../ambiente/ambiente";

const ROTAS_PROTEGIDAS = [
  "/produtos", "/maquinas", "/custo-hora", "/previsao", "/capacidade", "/escala-producao", "/relatorios",
  "/producao-real", "/producao-real/apontamentos", "/producao-real/visao-geral", "/producao-real/indicadores",
  "/producao-real/funcionarios", "/producao-real/desvios", "/producao-real/paradas", "/producao-real/validacao-previsao",
  "/producao-real/ausencias",
];

async function itensDoMenu(p: import("@playwright/test").Page) {
  // abre todos os grupos e lista os itens visíveis (ordem do menu)
  const nav = p.locator(".stx-sidebar-itens").first();
  await nav.waitFor();
  return (await nav.innerText()).split("\n").map((s) => s.trim()).filter(Boolean);
}

for (const perfil of PERFIS.filter((x) => x.loginValido)) {
  test(`menu e acesso por rota — ${perfil.id}`, async ({ abrirComo }) => {
    test.setTimeout(300_000);
    const p = await abrirComo(perfil.id, "/");
    await expect(p.getByPlaceholder("senha")).toHaveCount(0);
    const menu = await itensDoMenu(p);
    const acesso: Record<string, "permitido" | "acesso restrito"> = {};
    for (const rota of ROTAS_PROTEGIDAS) {
      await p.goto(rota);
      // (não usar networkidle: várias telas fazem polling e a rede nunca fica ociosa)
      const negado = p.getByText("Você não tem permissão para acessar esta área.");
      await p.waitForLoadState("load");
      await p.waitForFunction(() => !/Carregando/.test(document.body.innerText), undefined, { timeout: 15_000 }).catch(() => {});
      await p.waitForTimeout(1500);
      acesso[rota] = (await negado.count()) > 0 ? "acesso restrito" : "permitido";
    }
    expect(JSON.stringify({ menu: menu.filter((m) => !/^R\$|^A\d$|E2E|Meta semanal|da previsão/.test(m)), acesso }, null, 2)).toMatchSnapshot(`acesso-${perfil.id}.json`);
  });
}

test("usuário inativo não entra (mensagem e nenhuma sessão)", async ({ page }) => {
  const { E2E_SENHA_TESTE } = lerEnvE2e();
  await page.goto("/");
  await page.getByPlaceholder("seu@email.com").fill("inativo@e2e.invalid");
  await page.getByPlaceholder("senha").fill(E2E_SENHA_TESTE);
  await page.getByRole("button", { name: "Entrar" }).click();
  // COMPORTAMENTO ATUAL: a conta autentica, mas a RLS esconde a linha do usuário inativo, então o app mostra
  // "Não encontramos um perfil vinculado a essa conta." — a mensagem "Esse usuário está inativo." (useAuthSession.ts:57)
  // é inalcançável. Defeito preexistente de MENSAGEM (o bloqueio funciona). Ver docs/precision-ui/testes-interface.md.
  await expect(page.getByText("Não encontramos um perfil vinculado a essa conta.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Início" })).toHaveCount(0);
});

test("senha errada é recusada com a mensagem atual", async ({ page }) => {
  await page.goto("/");
  await page.getByPlaceholder("seu@email.com").fill("admin1@e2e.invalid");
  await page.getByPlaceholder("senha").fill("senha-errada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
});

test("sem sessão: rota protegida mostra a tela de login", async ({ page }) => {
  await page.goto("/previsao");
  await expect(page.getByPlaceholder("senha")).toBeVisible();
});

test("servidor: API protegida recusa sem token e recusa perfil sem permissão", async ({ request }) => {
  const semToken = await request.post("/api/escala/gerar", { data: {} });
  expect(semToken.status(), "sem token (comportamento atual: 403 'Não autorizado.')").toBe(403);
  const { E2E_SENHA_TESTE } = lerEnvE2e();
  const login = await request.post(`${GATEWAY}/auth/v1/token?grant_type=password`, { data: { email: "semperm@e2e.invalid", password: E2E_SENHA_TESTE } });
  expect(login.ok()).toBe(true);
  const token = (await login.json()).access_token as string;
  const semPerm = await request.post("/api/escala/gerar", { data: {}, headers: { authorization: `Bearer ${token}` } });
  expect(semPerm.status(), "sem permissão escala_producao").toBe(403);
});

// Navegação e permissões do SOFTWARE ORIGINAL: o que cada perfil vê e o que é recusado (tela E servidor).
import { test, expect } from "./fixtures";
import { PERFIS, lerEnvE2e, GATEWAY } from "../ambiente/ambiente";

const ROTAS_PROTEGIDAS = [
  "/produtos", "/maquinas", "/custo-hora", "/previsao", "/capacidade", "/escala-producao", "/relatorios",
  "/producao-real", "/producao-real/apontamentos", "/producao-real/visao-geral", "/producao-real/indicadores",
  "/producao-real/funcionarios", "/producao-real/desvios", "/producao-real/paradas", "/producao-real/validacao-previsao",
  "/producao-real/ausencias",
];

// Referência dividida em 03/12/2026 (Precision UI — navegação global): o snapshot antigo `acesso-<perfil>.json` guardava o
// TEXTO do menu antigo (grupos do acordeão + itens), que muda de formato com o menu por contexto. Agora são dois snapshots
// independentes do formato do menu:
//   rotas-<perfil>.json   → mapa rota→permitido/negado (copiado literalmente da referência antiga; NÃO pode mudar)
//   modulos-<perfil>.json → módulos alcançáveis pelo menu, identificados pelo DESTINO (rota ou ?aba= do monólito), gerado
//                           com o menu ANTIGO; o menu novo tem de dar a MESMA lista.
// Ver docs/precision-ui/testes-interface.md (seção "Referência da navegação dividida").

type Pagina = import("@playwright/test").Page;

/** Qual moldura está na tela: a nova (barra superior + menu por contexto) ou a antiga (menu lateral único). */
async function moldura(p: Pagina): Promise<"nova" | "antiga"> {
  await p.locator(".pxn-topo, .stx-sidebar-itens").first().waitFor();
  return (await p.locator(".pxn-topo").count()) ? "nova" : "antiga";
}

// Menu antigo: itens do monólito são botões sem destino no DOM; o título identifica a aba (mesmas chaves do onNavigateTab).
const ABA_DO_TITULO_ANTIGO: Record<string, string> = {
  "Início": "inicio", "Custos mensais": "custos", "Funcionários": "funcionarios", "Faturamento mensal": "faturamento",
  "Análise de faturamento": "bi", "Dados importados": "prDadosImportados", "Usuários": "usuarios", "Importar dados": "importar",
};

/** Módulos alcançáveis pelo menu (destino de cada item), em ordem alfabética — o mesmo resultado nas duas molduras. */
async function modulosDoMenu(p: Pagina): Promise<string[]> {
  const destinos = new Set<string>();
  const coletar = async (sel: string) => {
    const lista = await p.locator(sel).evaluateAll((els, mapa) => els.map((el) => {
      if (el.tagName === "A") return new URL((el as HTMLAnchorElement).href).pathname;
      const id = el.getAttribute("data-nav-item") ?? (mapa as Record<string, string>)[el.getAttribute("title") ?? ""] ?? `?titulo=${el.getAttribute("title")}`;
      return `?aba=${id}`;
    }), ABA_DO_TITULO_ANTIGO);
    lista.forEach((d) => destinos.add(d));
  };
  if ((await moldura(p)) === "antiga") {
    // acordeão: cada cabeçalho é clicado duas vezes (abre/fecha) e os itens são coletados nos dois estados
    const cabecalhos = p.locator(".stx-sidebar-itens .stx-sidebar-grupo-header");
    await coletar(".stx-sidebar-itens .stx-tab-v");
    for (let i = 0; i < (await cabecalhos.count()); i++) {
      for (let k = 0; k < 2; k++) {
        await cabecalhos.nth(i).click();
        await coletar(".stx-sidebar-itens .stx-tab-v");
      }
    }
  } else {
    // menu por contexto: lido pela gaveta (largura de smartphone), que tem uma aba por contexto e mostra o menu de cada um
    // sem navegar — pela barra superior não daria: "Início" do perfil de supervisão redireciona para /producao-real (como
    // sempre foi), então o contexto Gestão não fica ativo. A Administração fica no rodapé da gaveta.
    const janela = p.viewportSize();
    await p.setViewportSize({ width: 390, height: 844 });
    await p.getByRole("button", { name: "Abrir menu" }).click();
    const abas = p.locator(".pxn-gaveta-cx .pxn-cx-aba");
    await abas.first().waitFor();
    for (let i = 0; i < (await abas.count()); i++) {
      await abas.nth(i).click();
      await expect(abas.nth(i)).toHaveAttribute("aria-pressed", "true");
      await coletar(".pxn-lateral [data-nav-item]");
    }
    await p.keyboard.press("Escape");
    if (janela) await p.setViewportSize(janela);
  }
  return [...destinos].sort();
}

for (const perfil of PERFIS.filter((x) => x.loginValido)) {
  test(`menu e acesso por rota — ${perfil.id}`, async ({ abrirComo }) => {
    test.setTimeout(300_000);
    const p = await abrirComo(perfil.id, "/");
    await expect(p.getByPlaceholder("senha")).toHaveCount(0);
    const modulos = await modulosDoMenu(p);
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
    expect(JSON.stringify({ acesso }, null, 2), "mapa rota→permitido/negado").toMatchSnapshot(`rotas-${perfil.id}.json`);
    expect(JSON.stringify({ modulos }, null, 2), "módulos alcançáveis pelo menu").toMatchSnapshot(`modulos-${perfil.id}.json`);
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

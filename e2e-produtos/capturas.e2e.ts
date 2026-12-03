// Capturas do DEPOIS (Precision UI — Fase 4) em fase4/imagens. Filtro opcional: $env:CAP="parte-do-nome".
import type { Page } from "@playwright/test";
import { test, capturar, type Captura } from "./comum";

const linha = (p: Page, nome: string) => p.getByTestId("produto-linha").filter({ has: p.getByRole("heading", { name: nome, exact: true }) });
const rolarAte = (nome: string) => async (p: Page) => { await linha(p, nome).scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, -90)); };
const novo = async (p: Page) => { await p.getByRole("button", { name: "+ Novo produto" }).click(); await p.waitForTimeout(300); };
const editar = (nome: string) => async (p: Page) => { await linha(p, nome).getByRole("button", { name: `Editar ${nome}` }).click(); await p.waitForTimeout(400); };

const CAPTURAS: Captura[] = [
  { nome: "01-produtos-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light" },
  { nome: "02-produtos-1920-escuro", perfil: "admin", w: 1920, h: 1080, tema: "dark" },
  { nome: "03-produtos-1366-claro", perfil: "admin", w: 1366, h: 768, tema: "light" },
  { nome: "04-produtos-1366-escuro", perfil: "admin", w: 1366, h: 768, tema: "dark" },
  { nome: "05-produtos-pagina-inteira-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", inteira: true },
  { nome: "06-produtos-pagina-inteira-1920-escuro", perfil: "admin", w: 1920, h: 1080, tema: "dark", inteira: true },
  { nome: "07-produto-simples-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", antes: rolarAte("Sintético — Produto simples") },
  { nome: "08-muitas-etapas-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", antes: rolarAte("Sintético — Muitas etapas e máquinas") },
  { nome: "09-produto-unico-rotas-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", antes: rolarAte('Conector 3/4" (Produto Único)') },
  { nome: "10-produto-unico-rotas-1366-escuro", perfil: "admin", w: 1366, h: 768, tema: "dark", antes: rolarAte('Conector 3/4" (Produto Único)') },
  { nome: "11-pausados-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", antes: async (p) => { await p.getByText(/^Pausados \(/).scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, -120)); } },
  { nome: "12-margens-negativa-zero-sem-fluxo-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", antes: rolarAte("Sintético — Margem negativa") },
  { nome: "13-formulario-cadastro-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", antes: novo },
  { nome: "14-formulario-edicao-muitas-etapas-pagina-inteira-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", inteira: true, antes: editar("Sintético — Muitas etapas e máquinas") },
  { nome: "15-formulario-edicao-1366-escuro", perfil: "admin", w: 1366, h: 768, tema: "dark", antes: editar("Pino") },
  { nome: "16-formulario-nova-operacao-e-foto-1366-claro", perfil: "admin", w: 1366, h: 768, tema: "light", antes: async (p) => { await novo(p); await p.getByRole("button", { name: "+ Adicionar etapa" }).click(); await p.getByLabel("Operação da etapa 1").selectOption("__nova__"); await p.waitForTimeout(200); } },
  { nome: "17-modal-foto-ampliada-1366-claro", perfil: "admin", w: 1366, h: 768, tema: "light", antes: async (p) => { await linha(p, "Pino").getByTitle("Ver foto").click(); await p.waitForTimeout(300); } },
  { nome: "18-modo-privado-1366-claro", perfil: "admin", w: 1366, h: 768, tema: "light", antes: async (p) => { await p.getByRole("button", { name: "Ocultar valores" }).click(); await p.waitForTimeout(300); } },
  { nome: "19-tablet-768-claro", perfil: "admin", w: 768, h: 1024, tema: "light" },
  { nome: "20-tablet-768-rotas-escuro", perfil: "admin", w: 768, h: 1024, tema: "dark", antes: rolarAte('Conector 3/4" (Produto Único)') },
  { nome: "21-tablet-768-formulario-claro", perfil: "admin", w: 768, h: 1024, tema: "light", inteira: true, antes: editar("Pino") },
  { nome: "22-smartphone-390-claro", perfil: "admin", w: 390, h: 844, tema: "light" },
  { nome: "23-smartphone-390-rotas-claro", perfil: "admin", w: 390, h: 844, tema: "light", antes: rolarAte('Conector 3/4" (Produto Único)') },
  { nome: "24-smartphone-390-formulario-escuro", perfil: "admin", w: 390, h: 844, tema: "dark", inteira: true, antes: editar("Pino") },
  { nome: "25-perfil-so-produtos-1366-claro", perfil: "produtos", w: 1366, h: 768, tema: "light" },
];

test("capturas da tela de Produtos", async ({ browser }) => {
  test.setTimeout(1_200_000);
  const filtro = process.env.CAP;
  for (const c of CAPTURAS) if (!filtro || c.nome.includes(filtro)) await capturar(browser, c);
});

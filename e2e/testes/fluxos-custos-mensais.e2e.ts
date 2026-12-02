// Custos mensais — APÓS a correção autorizada em 02/12/2026 (commit "fix(custos)…", branch fix/custos-mensais).
// Antes: a aba quebrava com "Cannot read properties of undefined (reading 'trim')" (registrado na Fase 1).
// Agora: abre, lista os custos fixos do banco, soma o total, edita e grava; custo pontual grava e entra no total.
import { test, expect } from "./fixtures";
import { consultar } from "../ambiente/ambiente";

type Fixo = { id: string; descricao: string; valor: number; ativo: boolean };
const brl = (n: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n).replace(/ /g, " ");
const normal = (s: string) => s.replace(/ /g, " ");

test("Custos mensais abre sem erro e mostra os custos fixos e o total do banco", async ({ abrirComo, errosPagina }) => {
  const fixos = await consultar<Fixo[]>("fixed_costs?select=id,descricao,valor,ativo&order=created_at");
  expect(fixos.length, "há custos fixos no banco de teste").toBeGreaterThan(0);
  const p = await abrirComo("admin", "/?aba=custos");
  await expect(p.getByText("Custos fixos", { exact: true })).toBeVisible();
  for (const f of fixos) await expect(p.getByText(f.descricao, { exact: true }).first(), f.descricao).toBeVisible();
  const totalFixo = fixos.filter((f) => f.ativo).reduce((s, f) => s + Number(f.valor), 0);
  const corpo = normal(await p.locator("body").innerText());
  expect(corpo).toContain(`fixo ${brl(totalFixo)}`);
  expect(errosPagina, "nenhum erro de JavaScript").toEqual([]);
});

test("Custos mensais: editar custo fixo grava no banco e atualiza o total; custo pontual grava e soma", async ({ abrirComo, errosPagina }) => {
  const [primeiro] = await consultar<Fixo[]>("fixed_costs?select=id,descricao,valor,ativo&order=created_at&limit=1");
  const p = await abrirComo("admin", "/?aba=custos");
  await expect(p.getByText("Custos fixos", { exact: true })).toBeVisible();
  // edição do primeiro custo fixo (+100)
  await p.getByRole("button", { name: "✎" }).first().click();
  const valor = p.getByPlaceholder("0,00").first();
  await valor.fill(String(Number(primeiro.valor) + 100));
  await p.getByRole("button", { name: "Salvar alterações" }).click();
  await expect.poll(async () => Number((await consultar<Fixo[]>(`fixed_costs?select=valor&id=eq.${primeiro.id}`))[0].valor)).toBe(Number(primeiro.valor) + 100);
  const fixos = await consultar<Fixo[]>("fixed_costs?select=valor,ativo");
  const totalFixo = fixos.filter((f) => f.ativo).reduce((s, f) => s + Number(f.valor), 0);
  await expect.poll(async () => normal(await p.locator("body").innerText())).toContain(`fixo ${brl(totalFixo)}`);

  // custo pontual do mês exibido
  await p.getByRole("button", { name: "+ Novo custo pontual" }).click();
  await p.getByPlaceholder(/^Ex:/).last().fill("Teste E2E pontual");
  await p.getByPlaceholder("0,00").last().fill("123,45");
  await p.getByRole("button", { name: /^(Adicionar|Salvar|Lançar)/ }).last().click();
  await expect.poll(async () => (await consultar<{ descricao: string; valor: number }[]>("variable_entries?select=descricao,valor&descricao=eq.Teste%20E2E%20pontual")).map((v) => Number(v.valor))).toEqual([123.45]);
  await expect.poll(async () => normal(await p.locator("body").innerText())).toContain(`pontual ${brl(123.45)}`);
  expect(errosPagina).toEqual([]);
});

test("Custos mensais: perfil sem Financeiro não recebe os custos (RLS) e a aba não quebra", async ({ abrirComo, errosPagina }) => {
  const p = await abrirComo("supervisao_ausencias", "/?aba=custos");
  await p.waitForTimeout(4000);
  const corpo = await p.locator("body").innerText();
  // Comportamento atual registrado: a aba legada não tem guarda própria (achado da Fase 0); os dados vêm vazios pela RLS.
  expect(corpo).not.toContain("Aluguel");
  expect(errosPagina).toEqual([]);
});

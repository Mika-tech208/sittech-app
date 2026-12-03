// Cenários comparados ANTES × DEPOIS (mesmo banco, mesmo relógio, mesmo perfil, mesma semana, mesmas ações).
import type { Page } from "@playwright/test";
import { expect, SEMANAS, expandirStatus, type PerfilId } from "./comum";

export type Cenario = { nome: string; perfil: PerfilId; semana: string; acoes?: (p: Page) => Promise<void>; extras?: (p: Page) => Promise<Record<string, string[]>> };

const tokensDe = (p: Page, sel: string) => p.locator(sel).evaluateAll((els) => els.flatMap((e) => (e.textContent || "").replace(/\s+/g, " ").trim()).filter(Boolean));

export const ocultarValores = async (p: Page) => { await p.getByRole("button", { name: "Ocultar valores" }).click(); await p.waitForTimeout(300); };
export const entrarSimulacao = async (p: Page) => { await p.getByRole("button", { name: /Modo simulação/ }).click(); await p.waitForTimeout(300); };

export const CENARIOS: Cenario[] = [
  { nome: "admin-rotas-alternativas", perfil: "admin", semana: SEMANAS.rotas, acoes: expandirStatus },
  { nome: "admin-atingivel", perfil: "admin", semana: SEMANAS.atingivel, acoes: expandirStatus },
  {
    nome: "admin-nao-atingivel", perfil: "admin", semana: SEMANAS.naoAtingivel, acoes: expandirStatus,
    extras: async (p) => {
      await p.getByRole("button", { name: "AJUSTAR PARA CAPACIDADE" }).click();
      const modal = await tokensDe(p, ".stx-modal-card");
      await p.getByRole("button", { name: "Cancelar" }).last().click();
      return { modalAjuste: modal };
    },
  },
  { nome: "admin-semana-vazia", perfil: "admin", semana: SEMANAS.vazia },
  { nome: "admin-legado", perfil: "admin", semana: SEMANAS.legado, acoes: expandirStatus },
  { nome: "admin-privado-atingivel", perfil: "admin", semana: SEMANAS.atingivel, acoes: async (p) => { await ocultarValores(p); await expandirStatus(p); } },
  { nome: "previsao-sem-financeiro-atingivel", perfil: "previsao", semana: SEMANAS.atingivel, acoes: expandirStatus },
  { nome: "previsao-sem-financeiro-rotas", perfil: "previsao", semana: SEMANAS.rotas },
  // refino (Fase 5b): perfil Financeiro sem admin (financeiro-integ@, existe nos bancos *_integ_modelo e cópias)
  { nome: "financeiro-atingivel", perfil: "financeiro", semana: SEMANAS.atingivel, acoes: expandirStatus },
  {
    nome: "admin-simulacao", perfil: "admin", semana: SEMANAS.naoAtingivel,
    acoes: async (p) => {
      await entrarSimulacao(p);
      await p.locator(".stx-simulacao-input").first().fill("2000");
      await p.waitForTimeout(600);
      await expandirStatus(p);
    },
  },
  {
    nome: "admin-formulario-novo-item", perfil: "admin", semana: SEMANAS.atingivel,
    acoes: async (p) => {
      await p.getByRole("button", { name: "+ Novo item" }).first().click();
      const sel = p.locator("select").filter({ has: p.locator("option", { hasText: "Selecione um produto…" }) }).first();
      const valor = await sel.locator("option", { hasText: "Sintético P — Gargalo" }).getAttribute("value");
      await sel.selectOption(valor!);
      await p.getByPlaceholder("Ex: 10").first().fill("9000");
      await p.waitForTimeout(300);
    },
  },
  {
    // semana anterior ao produto único em planejamento (09/11): a partir dela o servidor responde "indisponível" e a tela ANTIGA quebra
    // (defeito preexistente: CargaAdicionalEtapas lê analise.adicional de uma resposta sem esse campo) — ver docs fase5.
    nome: "admin-cobertura-analisada", perfil: "admin", semana: SEMANAS.legado,
    acoes: async (p) => {
      await p.getByRole("button", { name: "Cobertura da equipe" }).click();
      await p.getByRole("button", { name: "Analisar cobertura" }).click();
      await expect(p.getByText(/Analisando…/)).toHaveCount(0, { timeout: 90_000 });
      await p.waitForTimeout(1500);
    },
  },
];

import { describe, expect, it } from "vitest";
import { ehAmbienteDeTeste, SUPABASE_PROD_REF } from "@/lib/ambiente";

describe("faixa AMBIENTE DE TESTE (Frente I §9)", () => {
  it("nunca aparece com a URL do Supabase de PROD", () => {
    expect(ehAmbienteDeTeste(`https://${SUPABASE_PROD_REF}.supabase.co`)).toBe(false);
    expect(ehAmbienteDeTeste(`https://${SUPABASE_PROD_REF}.supabase.co/`)).toBe(false);
  });
  it("aparece em DEV, Preview e local", () => {
    expect(ehAmbienteDeTeste("https://zjwcomwjmhsloyxfypax.supabase.co")).toBe(true);
    expect(ehAmbienteDeTeste("http://127.0.0.1:54321")).toBe(true);
    expect(ehAmbienteDeTeste(`https://${SUPABASE_PROD_REF}.supabase.co.exemplo.test`)).toBe(true);
  });
  it("aparece quando a URL falta ou é inválida", () => {
    expect(ehAmbienteDeTeste(undefined)).toBe(true);
    expect(ehAmbienteDeTeste("")).toBe(true);
    expect(ehAmbienteDeTeste("nao-e-url")).toBe(true);
  });
});

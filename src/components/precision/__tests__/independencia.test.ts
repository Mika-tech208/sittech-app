import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Garante que o design system é só apresentação: nenhum arquivo de src/components/precision
 * pode importar dados, Supabase, motores (src/features), hooks do app, permissões ou lib do app.
 * Abordagem por LISTA DE PERMITIDOS: qualquer import novo fora dela reprova e precisa de revisão.
 */
const RAIZ = path.resolve(__dirname, "..");
const PERMITIDOS = [/^react$/, /^react\/jsx-runtime$/, /^lucide-react$/, /^\.\.?\//];
const SO_EM: Record<string, RegExp> = { "fonts.ts": /^next\/font\/local$/ };
const PROIBIDOS = [/supabase/i, /features/, /(^|\/)hooks(\/|$)/, /permissoes/, /^@\/lib/, /^@\/services/, /^@\/features/, /^@\/hooks/];

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) return n === "__tests__" ? [] : arquivos(p);
    return /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

function imports(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/(?:import|export)\s[^'"]*?from\s*["']([^"']+)["']/g)) out.push(m[1]);
  for (const m of src.matchAll(/import\s*["']([^"']+)["']/g)) out.push(m[1]);
  for (const m of src.matchAll(/(?:import|require)\(\s*["']([^"']+)["']\s*\)/g)) out.push(m[1]);
  return out;
}

describe("independência do design system", () => {
  const lista = arquivos(RAIZ);

  it("encontra os arquivos do design system", () => {
    expect(lista.length).toBeGreaterThan(15);
  });

  it.each(lista.map((f) => [path.relative(RAIZ, f), f]))("%s só importa o permitido", (rel, f) => {
    const specs = imports(readFileSync(f, "utf8"));
    for (const s of specs) {
      for (const p of PROIBIDOS) expect(s, `${rel} importa ${s}`).not.toMatch(p);
      const ok = PERMITIDOS.some((r) => r.test(s)) || (SO_EM[path.basename(f)]?.test(s) ?? false);
      expect(ok, `${rel} importa "${s}", fora da lista de permitidos`).toBe(true);
    }
  });

  it("imports relativos não saem da pasta (exceto o arquivo da fonte em src/app/fonts)", () => {
    for (const f of lista) {
      const src = readFileSync(f, "utf8");
      for (const s of imports(src).filter((x) => x.startsWith("."))) {
        const alvo = path.resolve(path.dirname(f), s);
        expect(alvo.startsWith(RAIZ), `${path.relative(RAIZ, f)} → ${s}`).toBe(true);
      }
      if (path.basename(f) === "fonts.ts") expect(src).toContain("app/fonts/archivo/");
    }
  });

  it("o detector pega um import proibido (sanidade)", () => {
    const specs = imports('import { supabase } from "@/lib/supabase";\nimport x from "@/features/escala/motor";');
    expect(specs).toEqual(["@/lib/supabase", "@/features/escala/motor"]);
  });
});

// Fase 7 (Frentes A e C): as peças de apresentação não mudam número, texto nem regra.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Dinheiro, Leitura, LinhaValor, tomDaCor } from "@/features/financeiro-ui/componentes";
import { corPorMargemPct, formatBRL, setModoPrivadoAtivo } from "@/lib/format";
import { podeVerPainelFinanceiro, temPermissao } from "@/lib/permissoes";

const texto = (html: string) => html.replace(/<[^>]+>/g, "");

describe("tomDaCor", () => {
  it("traduz exatamente as 3 cores da regra existente (corPorMargemPct) e nada mais", () => {
    for (const pct of [-50, -0.01, 0, 5, 19.99, 20, 35, 120]) {
      const cor = corPorMargemPct(pct);
      const esperado = pct < 0 ? "critical" : pct < 20 ? "warning" : "positive";
      expect(tomDaCor(cor)).toBe(esperado);
    }
    expect(tomDaCor("var(--text-3)")).toBe("neutral");
    expect(tomDaCor(undefined)).toBe("neutral");
  });
});

describe("Dinheiro / Leitura / LinhaValor", () => {
  it("o texto exibido é o mesmo texto formatado recebido (só o R$ ganha um span)", () => {
    for (const v of [0, 1, -1, 1234.5, -62448.73, 1e7]) {
      const s = formatBRL(v);
      expect(texto(renderToStaticMarkup(<Dinheiro texto={s} />))).toBe(s);
      expect(texto(renderToStaticMarkup(<LinhaValor label="X" valor={s} />))).toBe("X" + s);
    }
    expect(texto(renderToStaticMarkup(<Dinheiro texto="—" />))).toBe("—");
  });

  it("modo privado: o valor mascarado chega pronto e nenhum número vaza", () => {
    setModoPrivadoAtivo(true);
    try {
      const html = renderToStaticMarkup(<Leitura label="Lucro líquido do mês" valor={formatBRL(-62448.73)} sub="margem" />);
      expect(texto(html)).toContain("R$ ••••");
      expect(html).not.toMatch(/62/);
    } finally {
      setModoPrivadoAtivo(false);
    }
  });

  it("marca o tom como atributo (cor nunca é a única pista: o sinal/texto continuam)", () => {
    const html = renderToStaticMarkup(<Leitura label="L" valor="-R$ 1,00" tom="critical" />);
    expect(html).toContain('data-tom="critico"');
    expect(texto(html)).toBe("L-R$ 1,00");
  });
});

describe("gate do Início / Frente C", () => {
  it("temPermissao(u, 'financeiro') ≡ podeVerPainelFinanceiro(u) para todos os perfis", () => {
    const perfis = [null, undefined, { papel: "admin" as const, permissoes: [] }, { papel: "usuario" as const, permissoes: [] },
      ...["financeiro", "previsao", "produtos", "custo_hora", "capacidade", "producao_real_apontamento"].map((p) => ({ papel: "usuario" as const, permissoes: [p] }))];
    for (const u of perfis) expect(temPermissao(u, "financeiro")).toBe(podeVerPainelFinanceiro(u));
  });
});

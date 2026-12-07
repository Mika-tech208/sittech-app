// G4: alvos de toque < 44 px em 768×1024 e 390×844 (com toque). Mede, não corrige: imprime a lista e grava JSON por rótulo
// (E2E_ROTULO=antes|depois) em C:/dev/Sittech-Fase9/refinos/toque-<rotulo>.json, para comparar o antes (rc1) com o depois (esta branch).
import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { abrir, paginaDe } from "../comum";

const TELAS = [
  { id: "capacidade", url: "/capacidade" },
  { id: "faturamento", url: "/?aba=faturamento" },
  { id: "bi", url: "/?aba=bi" },
  { id: "visao-geral", url: "/producao-real/visao-geral" },
  { id: "previsao", url: "/previsao" },
  { id: "custos", url: "/?aba=custos" },
  { id: "inicio", url: "/" },
];
const TAMANHOS = [{ w: 768, h: 1024 }, { w: 390, h: 844 }];

test("alvos de toque < 44 px", async ({ browser }) => {
  const saida: Record<string, { total: number; caixa: number; pequenos: string[] }> = {};
  for (const t of TELAS) for (const s of TAMANHOS) {
    const { page, fechar } = await paginaDe(browser, "admin", { w: s.w, h: s.h });
    await abrir(page, t.url);
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => {
      // "efetivo": área que realmente recebe o toque. Testa 4 pontos a 21 px do centro (caixa de 42–44 px); um ::before/::after
      // que amplia o alvo conta (elementFromPoint devolve o próprio elemento). Só a caixa visível < 44 não basta para reprovar.
      const sel = 'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="tab"], summary';
      const caixa: string[] = []; const efetivo: string[] = []; let total = 0;
      const els = Array.from(document.querySelectorAll<HTMLElement>(sel));
      for (const el of els) {
        if (el.closest("nextjs-portal, [data-nextjs-toast]")) continue;
        let b = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        if (b.width === 0 || b.height === 0 || cs.visibility === "hidden" || cs.display === "none") continue;
        if (el.closest("[inert], [aria-hidden='true']")) continue;
        total++;
        if (b.width >= 44 && b.height >= 44) continue;
        const nome = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") || el.getAttribute("placeholder") || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40);
        const rot = `${el.tagName.toLowerCase()}.${(el.className && typeof el.className === "string" ? el.className.split(" ")[0] : "")} "${nome}" ${Math.round(b.width)}×${Math.round(b.height)}`;
        caixa.push(rot);
        el.scrollIntoView({ block: "center", inline: "center" });
        b = el.getBoundingClientRect();
        const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        const alvo = (x: number, y: number) => { const h = document.elementFromPoint(x, y); return !!h && (h === el || el.contains(h) || (el.tagName === "INPUT" && !!el.closest("label")?.contains(h))); };
        const ok = alvo(cx - 21, cy) && alvo(cx + 21, cy) && alvo(cx, cy - 21) && alvo(cx, cy + 21);
        if (!ok) efetivo.push(rot);
      }
      window.scrollTo(0, 0);
      return { total, caixa, pequenos: efetivo, coarse: matchMedia("(pointer: coarse)").matches };
    });
    saida[`${t.id}@${s.w}`] = { total: r.total, caixa: r.caixa.length, pequenos: r.pequenos };
    console.log(`${t.id}@${s.w} (coarse=${r.coarse}): caixa < 44 = ${r.caixa.length}; alvo EFETIVO < 44 = ${r.pequenos.length} (de ${r.total})`);
    for (const p of r.pequenos) console.log("   ", p);
    await fechar();
  }
  const pasta = "C:/dev/Sittech-Fase9/refinos"; fs.mkdirSync(pasta, { recursive: true }); // fora do outputDir (o Playwright limpa "resultados")
  fs.writeFileSync(path.join(pasta, `toque-${process.env.E2E_ROTULO || "depois"}.json`), JSON.stringify(saida, null, 2));
});

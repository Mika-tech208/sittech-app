// GUARDA da regra "Ajustar para capacidade" (revisão Fase 1 / Frente D).
//
// O golden `previsaoCapacidade.golden.test.ts` testa uma CÓPIA da regra (`ajustarParaCapacidade`), porque a regra
// original vive dentro do componente `PrevisaoSemanalPage` (função `aplicarAjusteCapacidade`) e não pode ser
// importada sem refatorar a tela (fora do escopo da Fase 0/1). Lacuna: se alguém mudar a regra na tela, o golden
// continuaria verde testando a cópia antiga.
//
// Este teste lê o FONTE da tela e falha se o texto de `aplicarAjusteCapacidade` mudar. Se falhar:
//   1. confira se a mudança altera a regra (quantidade := maximoPossivel; guarda de rotas alternativas; modo simulação);
//   2. atualize a cópia no golden E o texto abaixo, no MESMO commit, com revisão;
//   3. o certo, a médio prazo, é extrair a regra para um módulo puro e testar o original (plano de arquitetura).
//
// Diferenças conhecidas entre a cópia do golden e o original (o golden cobre só o miolo):
//   - o original sai sem ajustar quando `ehIndisponivel(capacidadeMaximaSemana)` (produto com rotas alternativas);
//   - o original usa `itensSimulados` no modo simulação e grava com `upsertSemana` fora dele.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

// GUARDA_FONTE_PREVISAO só serve para provar que a guarda detecta mudança (apontando para uma cópia alterada).
const FONTE = process.env.GUARDA_FONTE_PREVISAO ?? path.resolve(process.cwd(), "src/features/previsao/PrevisaoSemanalPage.tsx");

/** Extrai o texto da função (da assinatura até a chave que a fecha), com fim de linha normalizado. */
function extrairFuncao(fonte: string, assinatura: string): string | null {
  const texto = fonte.replace(/\r\n/g, "\n");
  const inicio = texto.indexOf(assinatura);
  if (inicio < 0 || texto.indexOf(assinatura, inicio + 1) >= 0) return null; // ausente ou ambígua
  const abre = texto.indexOf("{", inicio + assinatura.length - 1);
  let nivel = 0;
  for (let i = abre; i < texto.length; i++) {
    if (texto[i] === "{") nivel++;
    else if (texto[i] === "}" && --nivel === 0) return texto.slice(inicio, i + 1);
  }
  return null;
}

const ESPERADO = [
  "async function aplicarAjusteCapacidade() {",
  "    if (ehIndisponivel(capacidadeMaximaSemana)) { setShowAjustarModal(false); return; } // produto com rotas alternativas: NUNCA reduz a Previsão por capacidade linear",
  "    const base = modoSimulacao && itensSimulados ? itensSimulados : semanaAtualRec.itens;",
  "    const itensAjustados = base.map((it) => {",
  "      const resultado = resultadosCapacidade.find((r) => r.itemId === it.id);",
  "      if (!resultado) return it;",
  "      return { ...it, quantidade: resultado.maximoPossivel };",
  "    });",
  "    if (modoSimulacao) setItensSimulados(itensAjustados);",
  "    else await upsertSemana({ itens: itensAjustados });",
  "    setShowAjustarModal(false);",
  "  }",
].join("\n");

describe("guarda: regra 'Ajustar para capacidade' da tela × cópia do golden", () => {
  it("o texto de PrevisaoSemanalPage.aplicarAjusteCapacidade é o mesmo que a cópia do golden replica", () => {
    const atual = extrairFuncao(readFileSync(FONTE, "utf8"), "async function aplicarAjusteCapacidade() {");
    expect(atual, "aplicarAjusteCapacidade não encontrada (ou duplicada) em PrevisaoSemanalPage.tsx").not.toBeNull();
    expect(atual).toBe(ESPERADO);
  });

  it("a tela continua ligando o botão a esta função (onAplicar={aplicarAjusteCapacidade})", () => {
    expect(readFileSync(FONTE, "utf8")).toContain("onAplicar={aplicarAjusteCapacidade}");
  });
});

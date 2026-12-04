// ANTES (988cc99) × DEPOIS (redesign): os retratos da tela e do banco têm de ser IDÊNTICOS.
// Única normalização: a lista de botões do painel é comparada como CONJUNTO (o redesign agrupa "Informar máquina parada" e
// "REGULARIZAR…" no console do período; a ordem dos CARTÕES de máquina continua comparada posição a posição).
// Normalizações do banco (documentadas em docs/precision-ui/fase6/apontamento.md):
//  - historico_novo[].anteriores.apontamento_id: id gerado por gen_random_uuid() na semente (muda a cada recriação do banco);
//  - gravacoes/12 (duplo toque no "Confirmar" do período ATUAL): a RPC não retroativa é recusada pelo relógio real do servidor;
//    depois da recusa o botão volta a ficar ativo e o 2º toque pode cair nele ou não (a mensagem de erro desloca o botão).
//    Compara-se o banco inteiro e exige-se que TODAS as chamadas sejam idênticas entre si (mesma chave de idempotência
//    no modal) e nenhuma grave (status ≠ 2xx); o número de chamadas recusadas não é comparado.
import fs from "node:fs";
import path from "node:path";
import { test, expect, PASTA_RETRATOS, lerRetrato } from "./comum";

const listar = (pasta: string): string[] => fs.readdirSync(pasta, { withFileTypes: true }).flatMap((d) =>
  d.isDirectory() ? listar(path.join(pasta, d.name)).map((f) => `${d.name}/${f}`) : [d.name]);
const nomes = listar(path.join(PASTA_RETRATOS, "antes")).filter((f) => f.endsWith(".json") && !/^(alvos|teclado)/.test(f)).map((f) => f.replace(/\.json$/, ""));

for (const nome of nomes) {
  test(`idêntico: ${nome}`, () => {
    const a = lerRetrato(nome, "antes");
    const d = lerRetrato(nome, "depois");
    if (nome.startsWith("painel-") && a.botoes) { a.botoes = [...a.botoes].sort(); d.botoes = [...d.botoes].sort(); }
    for (const r of [a, d]) for (const h of r.historico_novo ?? []) if (h.anteriores?.apontamento_id) h.anteriores.apontamento_id = "<id da semente>";
    if (nome === "gravacoes/12-duplo-toque-sem-producao") {
      const so = (r: { rpcs: { rpc: string; status: number }[] }) => r.rpcs.filter((c) => c.rpc === "registrar_sem_producao");
      for (const r of [a, d]) { expect(so(r).length).toBeGreaterThanOrEqual(1); expect(so(r).every((c) => c.status >= 400)).toBe(true); }
      expect(new Set([...so(a), ...so(d)].map((c) => JSON.stringify(c))).size, "chamadas idênticas").toBe(1);
      a.rpcs = a.rpcs.filter((c: { rpc: string }) => c.rpc !== "registrar_sem_producao"); d.rpcs = d.rpcs.filter((c: { rpc: string }) => c.rpc !== "registrar_sem_producao");
    }
    expect(d).toEqual(a);
  });
}

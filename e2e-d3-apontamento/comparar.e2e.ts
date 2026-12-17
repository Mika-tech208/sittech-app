// CÓPIA (D3, Fase 10): antes = main + V15-4 (PROD) × depois = branch sec/auditoria-historica + D3 (E2E_D3=1).
// ANTES (988cc99) × DEPOIS (redesign): os retratos da tela e do banco têm de ser IDÊNTICOS.
// Única normalização: a lista de botões do painel é comparada como CONJUNTO (o redesign agrupa "Informar máquina parada" e
// "REGULARIZAR…" no console do período; a ordem dos CARTÕES de máquina continua comparada posição a posição).
// Normalizações do banco (documentadas em docs/precision-ui/fase6/apontamento.md):
//  - historico_novo[].anteriores.apontamento_id: id gerado por gen_random_uuid() na semente (muda a cada recriação do banco);
//  - gravacoes/12 (duplo toque no "Confirmar" do período ATUAL): a RPC não retroativa é recusada pelo relógio real do servidor;
//    depois da recusa o botão volta a ficar ativo e o 2º toque pode cair nele ou não (a mensagem de erro desloca o botão).
//    Compara-se o banco inteiro e exige-se que TODAS as chamadas sejam idênticas entre si (mesma chave de idempotência
//    no modal) e nenhuma grave (status ≠ 2xx); o número de chamadas recusadas não é comparado.
// Refino (Fase 7): E2E_COMPARAR_A / E2E_COMPARAR_B escolhem as pastas (padrão antes × depois; o refino compara tip × refino).
//  - legenda: o rótulo "Pendentes primeiro" virou "Máquinas do período" (a ordem real é alfabética; ver apontamento.md).
//    Só esse texto é trocado no lado A antes de comparar; contagens, cartões e ordem continuam exigidos iguais.
import fs from "node:fs";
import path from "node:path";
import { test, expect, PASTA_RETRATOS, lerRetrato } from "./comum";

const listar = (pasta: string): string[] => fs.readdirSync(pasta, { withFileTypes: true }).flatMap((d) =>
  d.isDirectory() ? listar(path.join(pasta, d.name)).map((f) => `${d.name}/${f}`) : [d.name]);
const A = process.env.E2E_COMPARAR_A || "antes";
const B = process.env.E2E_COMPARAR_B || "depois";
const nomes = listar(path.join(PASTA_RETRATOS, A)).filter((f) => f.endsWith(".json") && !/^(alvos|teclado)/.test(f)).map((f) => f.replace(/\.json$/, ""));

for (const nome of nomes) {
  test(`idêntico: ${nome}`, () => {
    const a = lerRetrato(nome, A);
    const d = lerRetrato(nome, B);
    if (a.legenda === "Pendentes primeiro" && d.legenda === "Máquinas do período") a.legenda = d.legenda;
    if (nome.startsWith("painel-") && a.botoes) { a.botoes = [...a.botoes].sort(); d.botoes = [...d.botoes].sort(); }
    for (const r of [a, d]) for (const h of r.historico_novo ?? []) if (h.anteriores?.apontamento_id) h.anteriores.apontamento_id = "<id da semente>";
    // De dia (relógio real do servidor dentro de um período) a RPC é ACEITA: aí exige-se 1 chamada 2xx de cada lado e 1 linha
    // gravada (duplo toque = um lançamento), com o banco inteiro comparado sem normalização. À noite vale a regra abaixo.
    const aceitas = (r: { rpcs: { rpc: string; status: number }[] }) => r.rpcs.filter((c) => c.rpc === "registrar_sem_producao" && c.status < 400);
    if (nome === "gravacoes/12-duplo-toque-sem-producao" && (aceitas(a).length || aceitas(d).length)) {
      for (const r of [a, d]) { expect(aceitas(r).length, "uma chamada aceita").toBe(1); expect(r.apontamentos_tocados.length, "uma linha").toBe(1); }
    } else if (nome === "gravacoes/12-duplo-toque-sem-producao") {
      const so = (r: { rpcs: { rpc: string; status: number }[] }) => r.rpcs.filter((c) => c.rpc === "registrar_sem_producao");
      for (const r of [a, d]) { expect(so(r).length).toBeGreaterThanOrEqual(1); expect(so(r).every((c) => c.status >= 400)).toBe(true); }
      expect(new Set([...so(a), ...so(d)].map((c) => JSON.stringify(c))).size, "chamadas idênticas").toBe(1);
      a.rpcs = a.rpcs.filter((c: { rpc: string }) => c.rpc !== "registrar_sem_producao"); d.rpcs = d.rpcs.filter((c: { rpc: string }) => c.rpc !== "registrar_sem_producao");
    }
    // D3: na exclusão (05) a tela nova envia p_motivo e o histórico guarda o motivo; a antiga não tinha o campo. Exige-se que
    // essa seja a ÚNICA diferença: motivo preenchido do lado B, null do lado A, mesmo p_apontamento_id e o resto do banco igual.
    if (nome === "gravacoes/05-excluir-permitido" && process.env.E2E_D3 === "1") {
      const ex = (r: { rpcs: { rpc: string; corpo: Record<string, unknown> }[] }) => r.rpcs.filter((c) => c.rpc === "excluir_apontamento_producao");
      expect(ex(a).length).toBe(1); expect(ex(d).length).toBe(1);
      expect(ex(a)[0].corpo.p_motivo).toBeUndefined();
      expect(ex(d)[0].corpo.p_motivo).toBe("lançado em duplicidade (teste e2e)");
      expect(ex(d)[0].corpo.p_apontamento_id).toBe(ex(a)[0].corpo.p_apontamento_id);
      delete ex(d)[0].corpo.p_motivo;
      expect(a.historico_novo.length).toBe(1); expect(d.historico_novo.length).toBe(1);
      expect(a.historico_novo[0].motivo).toBeNull();
      expect(d.historico_novo[0].motivo).toBe("lançado em duplicidade (teste e2e)");
      d.historico_novo[0].motivo = null;
    }
    expect(d).toEqual(a);
  });
}

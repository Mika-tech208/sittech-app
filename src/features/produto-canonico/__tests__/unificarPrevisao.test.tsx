import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import UnificarConectorBanner from "../components/UnificarConectorBanner";
import { mensagemErroUnificar, ofertaUnificar, ofertasUnificar } from "../unificarPrevisao";
import { produtosSelecionaveis, produtosVisiveis } from "../guard";
import type { GuardaProdutos } from "../guardaDb";

const CONV = "27c229d7", AUTO = "a027ac97", UNICO = "cb4e664a", OUTRO = "238ca607";
const guarda = (cutover: string | null): GuardaProdutos => ({ canonicos: new Set([UNICO]), legados: new Set([CONV, AUTO]), cutover });
const itens = [
  { id: "1", produtoId: CONV, produtoNome: 'Conector 3/4"', quantidade: 64800 },
  { id: "2", produtoId: AUTO, produtoNome: 'Conector 3/4" - Maquina Automatica', quantidade: 28500 },
  { id: "3", produtoId: OUTRO, produtoNome: "Caixa", quantidade: 10 },
];
const prods = [CONV, AUTO, UNICO, OUTRO].map((id) => ({ id, ativo: true }));

describe("seletor de produtos da Previsão (cutover)", () => {
  it("semana >= cutover: só o produto único (legados escondidos); semana anterior: só os legados", () => {
    const g = guarda("2026-11-09");
    expect(produtosSelecionaveis(prods, g.canonicos, g.legados, "2026-11-09", g.cutover).map((p) => p.id)).toEqual([UNICO, OUTRO]);
    expect(produtosSelecionaveis(prods, g.canonicos, g.legados, "2026-11-02", g.cutover).map((p) => p.id)).toEqual([CONV, AUTO, OUTRO]);
  });
  it("sem cutover: o produto único nunca aparece (comportamento atual)", () => {
    const g = guarda(null);
    expect(produtosSelecionaveis(prods, g.canonicos, g.legados, "2026-11-09", null).map((p) => p.id)).toEqual([CONV, AUTO, OUTRO]);
    expect(produtosVisiveis(prods, g.canonicos, null).map((p) => p.id)).toEqual([CONV, AUTO, OUTRO]);
  });
});

describe("ofertaUnificar (soma só por ação do usuário)", () => {
  it("semana >= cutover com itens legados: oferece 64.800 + 28.500 = 93.300", () => {
    const o = ofertaUnificar(itens, guarda("2026-11-09"), "2026-11-09");
    expect(o?.total).toBe(93300);
    expect(o?.itensLegados).toHaveLength(2);
    expect(o?.jaTemUnico).toBe(false);
  });
  it("não oferece sem cutover, em semana anterior ou sem itens legados", () => {
    expect(ofertaUnificar(itens, guarda(null), "2026-11-09")).toBeNull();
    expect(ofertaUnificar(itens, guarda("2026-11-09"), "2026-11-02")).toBeNull();
    expect(ofertaUnificar([itens[2]], guarda("2026-11-09"), "2026-11-09")).toBeNull();
  });
  it("já existe item único: sinaliza (o botão some)", () => {
    expect(ofertaUnificar([...itens, { id: "9", produtoId: UNICO, produtoNome: "Conector 3/4", quantidade: 1 }], guarda("2026-11-09"), "2026-11-09")?.jaTemUnico).toBe(true);
  });
  it("traduz erros do banco", () => {
    expect(mensagemErroUnificar("F2_ADICIONAL_NAO_SUPORTADO: x")).toContain("carga adicional");
    expect(mensagemErroUnificar("qualquer")).toContain("Nada foi alterado");
  });
});

describe("ofertasUnificar — mais de um produto único (Conector 3/4 e Conector 1\")", () => {
  const C1_CONV = "447e23d7", C1_AUTO = "c933d6da", UNICO_1 = "u1000000";
  const guarda2 = (): GuardaProdutos => ({
    canonicos: new Set([UNICO, UNICO_1]), legados: new Set([CONV, AUTO, C1_CONV, C1_AUTO]), cutover: null, planejamentoDesde: "2026-11-09",
    canonicoDoLegado: new Map([[CONV, UNICO], [AUTO, UNICO], [C1_CONV, UNICO_1], [C1_AUTO, UNICO_1]]),
    nomesCanonicos: new Map([[UNICO, 'Conector 3/4"'], [UNICO_1, 'Conector 1"']]),
  });
  const itens2 = [...itens,
    { id: "4", produtoId: C1_CONV, produtoNome: 'Conector 1"', quantidade: 20000 },
    { id: "5", produtoId: C1_AUTO, produtoNome: 'Conector 1" - Maquina Automatíca', quantidade: 5000 },
  ];
  it("uma oferta por produto, NUNCA somando legados de produtos diferentes", () => {
    const os = ofertasUnificar(itens2, guarda2(), "2026-11-30");
    expect(os.map((o) => [o.nome, o.produtoCanonicoId, o.total])).toEqual([['Conector 1"', UNICO_1, 25000], ['Conector 3/4"', UNICO, 93300]]);
  });
  it("só o produto que tem legados na semana aparece; jaTemUnico é do próprio produto", () => {
    const os = ofertasUnificar([itens2[3], itens2[4], { id: "9", produtoId: UNICO, produtoNome: "Conector 3/4", quantidade: 1 }], guarda2(), "2026-11-30");
    expect(os).toHaveLength(1);
    expect(os[0]).toMatchObject({ produtoCanonicoId: UNICO_1, total: 25000, jaTemUnico: false });
  });
  it("guarda antiga (sem vínculo legado -> único): cai na oferta agregada de antes", () => {
    expect(ofertasUnificar(itens, guarda("2026-11-09"), "2026-11-09")).toEqual([ofertaUnificar(itens, guarda("2026-11-09"), "2026-11-09")]);
  });
  it("sem planejamento: nenhuma oferta", () => {
    expect(ofertasUnificar(itens2, { ...guarda2(), planejamentoDesde: null }, "2026-11-30")).toEqual([]);
  });
  it("o aviso usa o nome do produto da oferta", () => {
    const [c1] = ofertasUnificar(itens2, guarda2(), "2026-11-30");
    render(<UnificarConectorBanner oferta={c1} onUnificar={async () => null} />);
    expect(screen.getByText('Unificar em Conector 1"')).toBeTruthy();
    expect(screen.queryByText(/Conector 3\/4/)).toBeNull();
  });
});

describe("UnificarConectorBanner", () => {
  const oferta = ofertaUnificar(itens, guarda("2026-11-09"), "2026-11-09")!;
  it("NÃO executa sozinho: só chama onUnificar após o clique E a confirmação", async () => {
    const onUnificar = vi.fn().mockResolvedValue(null);
    render(<UnificarConectorBanner oferta={oferta} onUnificar={onUnificar} />);
    expect(onUnificar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Unificar em Conector 3/4"));
    expect(onUnificar).not.toHaveBeenCalled();
    expect(screen.getByTestId("unificar-confirmacao").textContent).toContain("93.300");
    fireEvent.click(screen.getByText("Sim, unificar"));
    await waitFor(() => expect(onUnificar).toHaveBeenCalledTimes(1));
  });
  it("mostra o erro do banco e não some", async () => {
    render(<UnificarConectorBanner oferta={oferta} onUnificar={async () => "Não foi possível unificar. Nada foi alterado."} />);
    fireEvent.click(screen.getByText("Unificar em Conector 3/4"));
    fireEvent.click(screen.getByText("Sim, unificar"));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Nada foi alterado"));
  });
});

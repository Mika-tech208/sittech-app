import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import ItensPrevistos from "../components/ItensPrevistos";
import ProdutosProgramados from "../components/ProdutosProgramados";
import type { ProdutoProgramado, ResumoProgramacaoPecas } from "../progressoSemana";
import type { Previsao, PeriodoComDuracao, Produto } from "@/types/domain";

const PER = [{ id: "m1", nome: "M1", duracaoHoras: 1.5 }] as unknown as PeriodoComDuracao[];
const PROD = (id: string, nome: string) => ({ id, nome, referencia: "", valorUnitario: 1, ativo: true, prioridade: "media", roteiro: [] }) as Produto;
const semana: Previsao = {
  semanaInicio: "2026-12-07", itensRealizados: [], maquinasIndisponiveis: [],
  itens: [
    { id: "i1", produtoId: "p1", produtoNome: "Luva 3/4\"", valorUnitario: 1, quantidade: 10, maquinasPorEtapa: {} },
    { id: "i2", produtoId: "p2", produtoNome: "Plug", valorUnitario: 1, quantidade: 5, maquinasPorEtapa: {} },
  ],
} as unknown as Previsao;

function renderItens(fotos?: Record<string, string>) {
  return render(
    <ItensPrevistos
      loading={false} produtos={[PROD("p1", "Luva 3/4\""), PROD("p2", "Plug")]} maquinas={[]} periodosComDuracao={PER} horasPorMaquinaSemana={34} semana={semana}
      showForm={false} setShowForm={() => undefined} editingId={null} form={{ produtoId: "", quantidade: "", maquinasPorEtapa: {} }}
      onSelecionarProduto={() => undefined} onQuantidadeChange={() => undefined} onToggleMaquina={() => undefined} onSubmit={() => undefined} salvando={false}
      onCancelar={() => undefined} onEditar={() => undefined} onExcluir={() => undefined}
      analise={{ maquinas: [], gargalos: [], atingivel: true, maquinaMaisCarregada: null }} valorPrevistoSemana={0} equipeProdutivaCount={5} formatBRL={(v) => String(v)}
      fotos={fotos}
    />,
  );
}

describe("Previsão: foto na tabela Apontado real / Falta / %", () => {
  const linha = (produtoId: string, produtoNome: string) => ({
    itemId: `i-${produtoId}`, produtoId, produtoNome, previsto: 100, possivel: 100, valorUnitario: 1, apontadoReal: 40, apontadoAmbiguoPecas: 0,
    falta: 60, concluidoPct: 40, excedente: 0, encerrado: null, cancelado: null,
  });
  const resumo = { totalPrevisto: 0 } as unknown as ResumoProgramacaoPecas;
  it("cada produto da tabela e do 'Produzido fora da previsão' mostra a foto (ou o quadro neutro)", () => {
    render(
      <ProdutosProgramados
        produtos={[linha("p1", "Luva 3/4\""), linha("p2", "Plug")] as unknown as ProdutoProgramado[]}
        naoPrevistos={[{ produtoId: "p3", produtoNome: "Caixa", apontadoReal: 5 }]}
        resumoPecas={resumo}
        fotos={{ p1: "https://x/luva.webp", p3: "https://x/caixa.webp" }}
      />,
    );
    expect((screen.getByAltText("Luva 3/4\"") as HTMLImageElement).src).toBe("https://x/luva.webp");
    expect((screen.getByAltText("Caixa") as HTMLImageElement).src).toBe("https://x/caixa.webp");
    expect(screen.getAllByTestId("sem-imagem")).toHaveLength(1);
    expect(screen.getByText("Plug")).toBeTruthy();
  });
});

describe("Previsão: foto do produto em cada item", () => {
  it("item com foto mostra a miniatura do produto; item sem foto mostra o quadro neutro", () => {
    renderItens({ p1: "https://x/luva.webp" });
    expect((screen.getByAltText("Luva 3/4\"") as HTMLImageElement).src).toBe("https://x/luva.webp");
    expect(screen.getAllByTestId("sem-imagem")).toHaveLength(1);
  });
  it("sem o mapa de fotos (padrão): todos com quadro neutro, nada quebra", () => {
    renderItens();
    expect(screen.getAllByTestId("sem-imagem")).toHaveLength(2);
  });
});

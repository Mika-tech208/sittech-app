import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  CapacityMeter,
  DataTable,
  FinancialMetric,
  InstrumentConsole,
  MachineTile,
  Metric,
  MetricGroup,
  OperationalStatus,
  PageHeader,
  PeriodSelector,
  ProcessFlow,
  ProductionProgress,
  RouteFlow,
  SchedulingGrid,
  SectionHeader,
  SeverityIndicator,
  WeekSelector,
  formatMetricValue,
  type DataTableColumn,
} from "..";

describe("Metric — N/A nunca é 0", () => {
  it("null mostra N/A com motivo", () => {
    render(<Metric label="OEE" value={null} unavailableReason="Sem dados de rota." />);
    expect(screen.getByText("N/A")).toBeInTheDocument();
    expect(screen.getByText("Sem dados de rota.")).toBeInTheDocument();
    expect(screen.queryByText("0")).not.toBeInTheDocument();
  });

  it("0 mostra 0 (e não N/A)", () => {
    render(<Metric label="Sem apontamento" value={0} />);
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.queryByText("N/A")).not.toBeInTheDocument();
  });

  it("NaN/Infinity viram N/A; números usam pt-BR; format externo é respeitado", () => {
    expect(formatMetricValue(Number.NaN)).toBeNull();
    expect(formatMetricValue(Infinity)).toBeNull();
    expect(formatMetricValue(1234567)).toBe("1.234.567");
    expect(formatMetricValue(-5)).toBe("-5");
    expect(formatMetricValue(12.5, (n) => `${n} h`)).toBe("12.5 h");
    expect(formatMetricValue("999%")).toBe("999%");
  });

  it("tom e glifo vêm de fora; unidade e apoio aparecem", () => {
    const { container } = render(<Metric label="Falta" value={43448} unit="pç" tone="warning" glyph="◆" sub="da semana" />);
    expect(container.firstElementChild).toHaveClass("px-tone--warning");
    expect(screen.getByText("43.448")).toBeInTheDocument();
    expect(screen.getByText("pç")).toBeInTheDocument();
    expect(screen.getByText("◆")).toHaveAttribute("aria-hidden", "true");
  });

  it("MetricGroup é um grupo rotulado", () => {
    render(
      <MetricGroup label="Resumo">
        <Metric label="A" value={1} />
      </MetricGroup>,
    );
    expect(screen.getByRole("group", { name: "Resumo" })).toBeInTheDocument();
  });
});

describe("FinancialMetric — modo privado", () => {
  it("público mostra o valor", () => {
    const { container } = render(<FinancialMetric label="Faturamento" value="R$ 1.234.567,89" />);
    expect(container.querySelector(".px-metric__value")?.textContent).toBe("R$ 1.234.567,89");
    // símbolo em largura normal (decisão 02/12/2026): só o "R$" fica no span próprio
    expect(container.querySelector(".px-money__symbol")?.textContent).toBe("R$");
  });

  it("privado NÃO coloca o valor no DOM e anuncia que está oculto", () => {
    const { container } = render(<FinancialMetric label="Faturamento" value="R$ 1.234.567,89" private />);
    expect(container.textContent).not.toContain("1.234.567");
    expect(screen.getByText("Valor oculto (modo privado)")).toHaveClass("px-sr-only");
    const mascara = container.querySelector(".px-money-mask");
    expect(mascara?.textContent).toBe("R$ ••••••");
    expect(mascara).toHaveAttribute("aria-hidden", "true");
  });

  it("privado com valor indisponível também não vaza nem mostra N/A", () => {
    const { container } = render(<FinancialMetric label="Margem" value={null} private />);
    expect(container.textContent).not.toContain("N/A");
  });
});

describe("CapacityMeter — semântica acima de 100%", () => {
  it("abaixo de 100: preenche proporcional, sem excedente", () => {
    const { container } = render(<CapacityMeter percent={62} label="Operação 1" overflow="overload" />);
    expect(screen.getByRole("img", { name: "Operação 1: 62,0% de 100%" })).toBeInTheDocument();
    expect((container.querySelector(".px-meter__fill") as HTMLElement).style.width).toBe("62%");
    expect(container.querySelector(".px-meter__extra")).toBeNull();
  });

  it("capacidade acima de 100% (overload) ≠ produção acima do previsto ≠ acima da referência", () => {
    render(
      <>
        <CapacityMeter percent={112.5} label="C" overflow="overload" />
        <CapacityMeter percent={112.5} label="P" overflow="aboveForecast" />
        <CapacityMeter percent={112.5} label="R" overflow="aboveReference" />
      </>,
    );
    expect(screen.getByRole("img", { name: "C: 112,5% de 100%, capacidade acima de 100%" })).toHaveClass("px-meter--overload", "px-meter--over");
    expect(screen.getByRole("img", { name: "P: 112,5% de 100%, produção acima do previsto" })).toHaveClass("px-meter--aboveForecast");
    expect(screen.getByRole("img", { name: "R: 112,5% de 100%, acima da referência" })).toHaveClass("px-meter--aboveReference");
  });

  it("valores extremos não são cortados no texto (999%) e a régua marca o excesso com ›", () => {
    const { container } = render(<CapacityMeter percent={999} label="X" overflow="overload" />);
    expect(screen.getByText("999,0%")).toBeInTheDocument();
    expect((container.querySelector(".px-meter__fill") as HTMLElement).style.width).toBe("100%");
    expect((container.querySelector(".px-meter__extra") as HTMLElement).style.width).toBe("100%");
    expect(container.querySelector(".px-meter__more")).toHaveTextContent("›");
  });

  it("excedente pequeno é proporcional à zona de folga", () => {
    const { container } = render(<CapacityMeter percent={110} label="X" overflow="aboveForecast" />);
    expect((container.querySelector(".px-meter__extra") as HTMLElement).style.width).toBe("40%");
    expect(container.querySelector(".px-meter__more")).toBeNull();
  });

  it("null = indisponível (N/A, trilho tracejado), diferente de 0", () => {
    const { container, rerender } = render(<CapacityMeter percent={null} label="Y" />);
    expect(screen.getByRole("img", { name: "Y: indicador indisponível" })).toHaveClass("px-meter--na");
    expect(screen.getByText("N/A")).toBeInTheDocument();
    rerender(<CapacityMeter percent={0} label="Y" />);
    expect(screen.getByRole("img", { name: "Y: 0,0% de 100%" })).not.toHaveClass("px-meter--na");
    expect(container.querySelector(".px-meter__fill")).toHaveStyle({ width: "0%" });
  });

  it("valueText externo substitui a formatação padrão", () => {
    render(<CapacityMeter percent={50} label="Z" valueText="metade" />);
    expect(screen.getByRole("img", { name: "Z: metade de 100%" })).toBeInTheDocument();
  });
});

describe("ProductionProgress", () => {
  it("em produção acima do previsto usa overflow aboveForecast", () => {
    render(<ProductionProgress label="Produto B" percent={110} producedText="36.300" targetText="33.000" />);
    expect(screen.getByRole("img", { name: /produção acima do previsto/ })).toBeInTheDocument();
    expect(screen.getByText("36.300")).toBeInTheDocument();
  });

  it("pausada e encerrada mostram texto próprio (não só cor)", () => {
    const { rerender, container } = render(<ProductionProgress label="Produto C" percent={0} state="paused" />);
    expect(screen.getByText("Produção pausada")).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass("px-progress--paused");
    rerender(<ProductionProgress label="Produto E" percent={100} state="closed" />);
    expect(screen.getByText("Produção encerrada")).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass("px-progress--closed");
  });

  it("sem produzido mostra N/A no texto, não 0", () => {
    render(<ProductionProgress label="Produto D" percent={null} targetText="500" />);
    expect(screen.getAllByText("N/A").length).toBeGreaterThanOrEqual(1);
  });
});

describe("OperationalStatus e SeverityIndicator", () => {
  it.each([
    ["machine-stopped", "Máquina parada", "■"],
    ["machine-idle", "Sem produção", "—"],
    ["machine-reported", "Apontada", "✓"],
    ["machine-pending", "Pendente", "◐"],
    ["production-running", "Em produção", "▸"],
    ["production-paused", "Produção pausada", "Ⅱ"],
    ["production-closed", "Produção encerrada", "■"],
    ["indicator-unavailable", "Indicador indisponível", "·"],
  ] as const)("%s → texto “%s” + glifo", (kind, texto, glifo) => {
    render(<OperationalStatus kind={kind} />);
    expect(screen.getByText(texto)).toBeInTheDocument();
    expect(screen.getByText(glifo)).toHaveAttribute("aria-hidden", "true");
  });

  it("severidades distintas", () => {
    render(
      <>
        <SeverityIndicator severity="critical" />
        <SeverityIndicator severity="warning" />
        <SeverityIndicator severity="info" label="1 aviso" />
      </>,
    );
    expect(screen.getByText("Crítico")).toBeInTheDocument();
    expect(screen.getByText("Atenção")).toBeInTheDocument();
    expect(screen.getByText("1 aviso")).toBeInTheDocument();
  });
});

describe("MachineTile — parada, sem produção, apontada, pendente", () => {
  it("pendente: botão com resumo e chamada para apontar", () => {
    const fn = vi.fn();
    render(<MachineTile name="Máquina 01" state="pending" onSelect={fn} />);
    const b = screen.getByRole("button", { name: "Máquina 01: Pendente" });
    expect(b).toHaveTextContent("Tocar para apontar");
    fireEvent.click(b);
    expect(fn).toHaveBeenCalled();
  });

  it("apontada mostra produto e quantidade", () => {
    render(<MachineTile name="Máquina 02" state="reported" productText="Produto A" quantityText="1.200" detailText="2 lançamentos" />);
    expect(screen.getByText("APONTADA")).toBeInTheDocument();
    expect(screen.getByText("1.200")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("sem produção mostra motivo", () => {
    render(<MachineTile name="Máquina 03" state="idle" detailText="Falta de material" />);
    expect(screen.getByText("SEM PRODUÇÃO")).toBeInTheDocument();
    expect(screen.getByText("Falta de material")).toBeInTheDocument();
  });

  it("parada: banner próprio (botão irmão, sem interativo aninhado) e resumo inclui a parada", () => {
    const encerrar = vi.fn();
    const abrir = vi.fn();
    const { container } = render(
      <MachineTile name="Máquina 04" state="pending" stop={{ reasonText: "Manutenção", durationText: "42 min", onAction: encerrar }} onSelect={abrir} />,
    );
    expect(container.firstElementChild).toHaveClass("px-tile--stopped");
    const corpo = screen.getByRole("button", { name: "Máquina 04: Pendente, máquina parada agora" });
    const banner = screen.getByRole("button", { name: /Máquina parada agora.*Manutenção.*42 min.*Encerrar parada/ });
    expect(corpo.contains(banner)).toBe(false);
    expect(banner.contains(corpo)).toBe(false);
    fireEvent.click(banner);
    expect(encerrar).toHaveBeenCalled();
    expect(abrir).not.toHaveBeenCalled();
  });
});

describe("DataTable", () => {
  type L = { id: string; nome: string; qtd: number | null };
  const rows: L[] = [
    { id: "1", nome: "Produto B", qtd: 10 },
    { id: "2", nome: "Produto A", qtd: null },
  ];
  const cols: DataTableColumn<L>[] = [
    { key: "nome", header: "Produto", rowHeader: true, sortable: true },
    { key: "qtd", header: "Qtd", numeric: true, sortable: true, render: (l) => (l.qtd === null ? "N/A" : String(l.qtd)), footer: "10" },
  ];

  it("tabela com legenda, cabeçalhos de coluna/linha e números à direita", () => {
    render(<DataTable caption="Andamento" columns={cols} rows={rows} getRowKey={(r) => r.id} />);
    const t = screen.getByRole("table", { name: "Andamento" });
    expect(within(t).getAllByRole("columnheader")).toHaveLength(2);
    expect(within(t).getByRole("rowheader", { name: "Produto B" })).toBeInTheDocument();
    const cel = within(t).getByText("N/A").closest("td")!;
    expect(cel).toHaveClass("px-al-right", "px-num");
    expect(within(t).getAllByRole("cell", { name: "10" }).length).toBeGreaterThanOrEqual(1);
  });

  it("NÃO ordena sozinha: mantém a ordem recebida e só avisa o clique", () => {
    const fn = vi.fn();
    render(<DataTable caption="T" columns={cols} rows={rows} getRowKey={(r) => r.id} sort={{ key: "nome", direction: "asc" }} onSortChange={fn} />);
    const linhas = screen.getAllByRole("rowheader").map((c) => c.textContent);
    expect(linhas).toEqual(["Produto B", "Produto A"]);
    expect(screen.getByRole("columnheader", { name: /Produto/ })).toHaveAttribute("aria-sort", "ascending");
    expect(screen.getByRole("columnheader", { name: /Qtd/ })).toHaveAttribute("aria-sort", "none");
    fireEvent.click(screen.getByRole("button", { name: /Produto/ }));
    expect(fn).toHaveBeenCalledWith({ key: "nome", direction: "desc" });
    fireEvent.click(screen.getByRole("button", { name: /Qtd/ }));
    expect(fn).toHaveBeenLastCalledWith({ key: "qtd", direction: "asc" });
  });

  it("sem onSortChange o cabeçalho não é botão", () => {
    render(<DataTable caption="T" columns={cols} rows={rows} getRowKey={(r) => r.id} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("estados: carregando, vazio, erro", () => {
    const retry = vi.fn();
    const { rerender } = render(<DataTable caption="T" columns={cols} rows={[]} getRowKey={(r) => r.id} status="loading" loadingLabel="Carregando a previsão…" />);
    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Carregando a previsão…");
    rerender(<DataTable caption="T" columns={cols} rows={[]} getRowKey={(r) => r.id} emptyTitle="Sem produtos" />);
    expect(screen.getByText("Sem produtos")).toBeInTheDocument();
    expect(screen.queryByText("10")).not.toBeInTheDocument();
    rerender(<DataTable caption="T" columns={cols} rows={rows} getRowKey={(r) => r.id} status="error" onRetry={retry} />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(retry).toHaveBeenCalled();
  });

  it("densidade e estado de linha (encerrada)", () => {
    const { container } = render(
      <DataTable caption="T" columns={cols} rows={rows} getRowKey={(r) => r.id} density="compact" rowState={(r) => (r.id === "2" ? "closed" : undefined)} />,
    );
    expect(container.firstElementChild).toHaveAttribute("data-density", "compact");
    expect(container.querySelector("tr.px-row--closed")).not.toBeNull();
  });
});

describe("Fluxos", () => {
  it("ProcessFlow numera etapas e marca a compartilhada com texto", () => {
    render(
      <ProcessFlow
        valueHeaders={["M1"]}
        steps={[
          { id: "1", label: "Operação 1", resource: "Máquina 01", values: ["1.200"] },
          { id: "2", label: "Operação 2", shared: true, current: true },
        ]}
      />,
    );
    const lista = screen.getByRole("list", { name: "Etapas do processo" });
    expect(within(lista).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("comum às rotas")).toBeInTheDocument();
    expect(screen.getByText("(etapa atual)", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("M1:", { exact: false })).toHaveClass("px-sr-only");
  });

  it("RouteFlow mostra rotas alternativas e etapas comuns uma vez", () => {
    render(
      <RouteFlow
        sharedBefore={[{ id: "s", label: "Operação 1" }]}
        routes={[
          { id: "r1", name: "ROTA 1", steps: [{ id: "a", label: "Operação 2" }] },
          { id: "r2", name: "ROTA 2", steps: [{ id: "b", label: "Operação 2A" }], highlighted: true },
        ]}
      />,
    );
    expect(screen.getByRole("list", { name: "2 rotas alternativas" })).toBeInTheDocument();
    expect(screen.getAllByText("Operação 1")).toHaveLength(1);
    expect(screen.getAllByText("comum às rotas")).toHaveLength(1);
    expect(screen.getByRole("list", { name: "Etapas de ROTA 2" })).toBeInTheDocument();
  });
});

describe("Seletores", () => {
  it("PeriodSelector: grupo de radios com legenda; troca chama onChange; atual tem texto", () => {
    const fn = vi.fn();
    render(
      <PeriodSelector
        label="Período"
        value="M2"
        onChange={fn}
        options={[
          { id: "M1", label: "M1", time: "past" },
          { id: "M2", label: "M2", time: "current" },
          { id: "T1", label: "T1", time: "future", disabled: true },
        ]}
      />,
    );
    expect(screen.getByRole("group", { name: "Período" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /M2/ })).toBeChecked();
    expect(screen.getByText("em andamento")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /T1/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("radio", { name: /M1/ }));
    expect(fn).toHaveBeenCalledWith("M1");
  });

  it("WeekSelector: botões rotulados; sem callback ficam desabilitados", () => {
    const prev = vi.fn();
    render(<WeekSelector label="Semana de 07/12 a 13/12" onPrevious={prev} />);
    fireEvent.click(screen.getByRole("button", { name: "Semana anterior" }));
    expect(prev).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Próxima semana" })).toBeDisabled();
  });
});

describe("SchedulingGrid", () => {
  const cols = [
    { id: "M1", label: "M1", time: "past" as const },
    { id: "M3", label: "M3", time: "current" as const },
    { id: "T1", label: "T1", time: "future" as const, released: false },
  ];

  it("tabela com cabeçalhos de linha/coluna; atual e não liberado com texto; só células interativas viram botão", () => {
    const fn = vi.fn();
    render(
      <SchedulingGrid
        caption="Escala"
        rowHeader="Funcionário"
        rows={[{ id: "p1", label: "Pessoa 01" }, { id: "p2", label: "Pessoa 02" }]}
        columns={cols}
        getCell={(r, c) =>
          r === "p2" ? { kind: "absent" } : { kind: "assigned", primary: `Máquina ${c}`, interactive: c === "T1", actionLabel: `Trocar ${c}` }
        }
        onCellSelect={fn}
      />,
    );
    expect(screen.getByRole("table", { name: "Escala" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Pessoa 01" })).toBeInTheDocument();
    expect(screen.getByText("em andamento")).toBeInTheDocument();
    expect(screen.getByText("ESTIMADO — NÃO LIBERADO")).toBeInTheDocument();
    expect(screen.getAllByText("— ausente / fora da equipe")).toHaveLength(3);
    const botoes = screen.getAllByRole("button");
    expect(botoes).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Trocar T1" }));
    expect(fn).toHaveBeenCalledWith("p1", "T1");
  });

  it("sem onCellSelect nada é clicável", () => {
    render(
      <SchedulingGrid caption="E" rowHeader="F" rows={[{ id: "p1", label: "P" }]} columns={cols} getCell={() => ({ kind: "assigned", primary: "M", interactive: true })} />,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("região rolável é focável pelo teclado", () => {
    render(<SchedulingGrid caption="Escala" rowHeader="F" rows={[]} columns={cols} getCell={() => ({ kind: "empty" })} />);
    expect(screen.getByRole("region", { name: "Escala" })).toHaveAttribute("tabindex", "0");
  });
});

describe("Cabeçalhos e console", () => {
  it("PageHeader: h1, trilha e ações", () => {
    render(<PageHeader title="Previsão semanal" breadcrumb={["Planejamento", "Semana"]} actions={<button type="button">Nova</button>} />);
    expect(screen.getByRole("heading", { level: 1, name: "Previsão semanal" })).toBeInTheDocument();
    expect(within(screen.getByRole("navigation", { name: "Trilha" })).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Nova" })).toBeInTheDocument();
  });

  it("SectionHeader respeita o nível e mostra contador", () => {
    render(<SectionHeader title="Atenções" level={3} count="3 críticas" countTone="critical" />);
    expect(screen.getByRole("heading", { level: 3, name: "Atenções" })).toBeInTheDocument();
    expect(screen.getByText("3 críticas")).toHaveClass("px-sh__count--critical");
  });

  it("InstrumentConsole é uma região rotulada; colunas customizadas via variável", () => {
    render(
      <InstrumentConsole label="Indicadores" columns="1fr 2fr">
        <Metric label="OEE" value="72,4%" />
      </InstrumentConsole>,
    );
    const r = screen.getByRole("region", { name: "Indicadores" });
    expect(r).toHaveAttribute("data-columns", "custom");
    expect(r.style.getPropertyValue("--px-console-cols")).toBe("1fr 2fr");
  });
});

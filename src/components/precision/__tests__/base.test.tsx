import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  LoadingState,
  PrecisionRoot,
  RadioGroup,
  Select,
  Skeleton,
  Tooltip,
} from "..";

describe("PrecisionRoot", () => {
  it("liga o escopo data-ui, tema e densidade", () => {
    const { container } = render(<PrecisionRoot theme="dark" density="compact">x</PrecisionRoot>);
    const el = container.firstElementChild!;
    expect(el).toHaveAttribute("data-ui", "precision");
    expect(el).toHaveAttribute("data-theme", "dark");
    expect(el).toHaveAttribute("data-density", "compact");
  });
});

describe("Button", () => {
  it("é um <button type=button> com o texto e chama onClick", () => {
    const fn = vi.fn();
    render(<Button onClick={fn}>Salvar previsão</Button>);
    const b = screen.getByRole("button", { name: "Salvar previsão" });
    expect(b).toHaveAttribute("type", "button");
    fireEvent.click(b);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("variantes e tamanhos viram classes", () => {
    render(<Button variant="primary" size="lg">Ok</Button>);
    expect(screen.getByRole("button")).toHaveClass("px-btn--primary", "px-btn--lg");
  });

  it("desabilitado não dispara clique", () => {
    const fn = vi.fn();
    render(<Button disabled onClick={fn}>Ok</Button>);
    fireEvent.click(screen.getByRole("button"));
    expect(fn).not.toHaveBeenCalled();
    expect(screen.getByRole("button")).toBeDisabled();
  });

  it("carregando: aria-busy, bloqueado e anuncia o rótulo", () => {
    const fn = vi.fn();
    render(<Button loading loadingLabel="Salvando…" onClick={fn}>Salvar</Button>);
    const b = screen.getByRole("button");
    expect(b).toHaveAttribute("aria-busy", "true");
    expect(b).toBeDisabled();
    expect(b).toHaveTextContent("Salvando…");
    fireEvent.click(b);
    expect(fn).not.toHaveBeenCalled();
  });

  it("recebe foco pelo teclado", () => {
    render(<Button>Foco</Button>);
    const b = screen.getByRole("button");
    b.focus();
    expect(b).toHaveFocus();
  });
});

describe("IconButton", () => {
  it("exige nome acessível e esconde o ícone", () => {
    render(<IconButton label="Editar Produto A" icon={<svg data-testid="ic" />} />);
    const b = screen.getByRole("button", { name: "Editar Produto A" });
    expect(screen.getByTestId("ic").parentElement).toHaveAttribute("aria-hidden", "true");
    expect(b).toHaveAttribute("title", "Editar Produto A");
  });

  it("alternância expõe aria-pressed", () => {
    render(<IconButton label="Modo privado" icon="o" pressed />);
    expect(screen.getByRole("button", { name: "Modo privado" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("Input / Select", () => {
  it("rótulo associado, dica em aria-describedby", () => {
    render(<Input label="Quantidade" hint="Peças na semana." />);
    const i = screen.getByLabelText("Quantidade");
    expect(i).toHaveAccessibleDescription("Peças na semana.");
    expect(i).not.toHaveAttribute("aria-invalid");
  });

  it("erro liga aria-invalid e descreve o campo", () => {
    render(<Input label="Quantidade" hint="ignorada" error="Informe um número." />);
    const i = screen.getByLabelText("Quantidade");
    expect(i).toHaveAttribute("aria-invalid", "true");
    expect(i).toHaveAccessibleDescription(/Informe um número\./);
  });

  it("preserva aria-describedby externo", () => {
    render(
      <>
        <p id="ext">extra</p>
        <Input label="Campo" hint="dica" aria-describedby="ext" />
      </>,
    );
    expect(screen.getByLabelText("Campo")).toHaveAccessibleDescription("dica extra");
  });

  it("select nativo com placeholder e opções", () => {
    const fn = vi.fn();
    render(<Select label="Máquina" placeholder="Selecione…" options={[{ value: "m1", label: "Máquina 01" }]} defaultValue="" onChange={fn} />);
    const s = screen.getByLabelText("Máquina") as HTMLSelectElement;
    expect(s.tagName).toBe("SELECT");
    expect(screen.getAllByRole("option")).toHaveLength(2);
    fireEvent.change(s, { target: { value: "m1" } });
    expect(fn).toHaveBeenCalled();
    expect(s.value).toBe("m1");
  });

  it("desabilitado", () => {
    render(<Input label="X" disabled />);
    expect(screen.getByLabelText("X")).toBeDisabled();
  });
});

describe("Checkbox", () => {
  it("checkbox nativo, focável, clique no rótulo alterna", () => {
    const fn = vi.fn();
    render(<Checkbox label="Mostrar encerrados" onChange={fn} />);
    const c = screen.getByRole("checkbox", { name: "Mostrar encerrados" });
    c.focus();
    expect(c).toHaveFocus();
    fireEvent.click(screen.getByText("Mostrar encerrados"));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(c).toBeChecked();
  });

  it("indeterminado vira estado misto", () => {
    render(<Checkbox label="Todos" indeterminate checked={false} onChange={() => undefined} />);
    const c = screen.getByRole("checkbox") as HTMLInputElement;
    expect(c.indeterminate).toBe(true);
    expect(c).toHaveAttribute("aria-checked", "mixed");
  });

  it("descrição associada", () => {
    render(<Checkbox label="Com descrição" description="Texto de apoio." />);
    expect(screen.getByRole("checkbox")).toHaveAccessibleDescription("Texto de apoio.");
  });
});

describe("RadioGroup", () => {
  const opts = [
    { value: "a", label: "Manhã 1" },
    { value: "b", label: "Manhã 2" },
    { value: "c", label: "Tarde (desab.)", disabled: true },
  ];

  it("fieldset com legenda; radios nativos com o mesmo name (setas nativas do navegador)", () => {
    render(<RadioGroup legend="Período" name="per" options={opts} value="a" onChange={() => undefined} />);
    expect(screen.getByRole("group", { name: "Período" })).toBeInTheDocument();
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(3);
    radios.forEach((r) => expect(r).toHaveAttribute("name", "per"));
    expect(radios[0]).toBeChecked();
    expect(radios[2]).toBeDisabled();
  });

  it("selecionar avisa o valor", () => {
    const fn = vi.fn();
    render(<RadioGroup legend="Período" name="per" options={opts} value="a" onChange={fn} />);
    fireEvent.click(screen.getByRole("radio", { name: "Manhã 2" }));
    expect(fn).toHaveBeenCalledWith("b");
  });

  it("erro descreve o grupo", () => {
    render(<RadioGroup legend="Período" name="per" options={opts} value={null} onChange={() => undefined} error="Escolha uma opção." />);
    const g = screen.getByRole("group", { name: "Período" });
    expect(g).toHaveAttribute("aria-invalid", "true");
    expect(g).toHaveAccessibleDescription(/Escolha uma opção\./);
  });
});

describe("Tooltip", () => {
  it("descreve o gatilho; abre com foco e fecha com Esc", () => {
    render(
      <Tooltip content="Pausar o produto">
        <button type="button">Pausar</button>
      </Tooltip>,
    );
    const b = screen.getByRole("button", { name: "Pausar" });
    const tip = screen.getByRole("tooltip", { hidden: true });
    expect(b).toHaveAccessibleDescription("Pausar o produto");
    expect(tip).toHaveAttribute("data-open", "false");
    fireEvent.focus(b);
    expect(tip).toHaveAttribute("data-open", "true");
    fireEvent.keyDown(b, { key: "Escape" });
    expect(tip).toHaveAttribute("data-open", "false");
  });

  it("abre com o ponteiro", () => {
    render(
      <Tooltip content="Dica">
        <button type="button">B</button>
      </Tooltip>,
    );
    fireEvent.mouseEnter(screen.getByRole("button").parentElement!);
    expect(screen.getByRole("tooltip")).toHaveAttribute("data-open", "true");
  });
});

describe("Badge e Alert", () => {
  it("badge mostra texto e tom", () => {
    render(<Badge tone="warning" icon="◆">repete operação</Badge>);
    const b = screen.getByText("repete operação");
    expect(b).toHaveClass("px-badge--warning");
  });

  it("alerta: polite → role=status; assertive → role=alert; prefixo para leitor de tela", () => {
    const { rerender } = render(<Alert tone="warning">2 alterações</Alert>);
    expect(screen.getByRole("status")).toHaveTextContent("Atenção: 2 alterações");
    rerender(<Alert tone="critical" live="assertive" title="Falhou">Detalhe</Alert>);
    expect(screen.getByRole("alert")).toHaveTextContent("Crítico: FalhouDetalhe");
  });

  it("alerta estático não tem role", () => {
    const { container } = render(<Alert live="off">Nota</Alert>);
    expect(container.firstElementChild).not.toHaveAttribute("role");
  });
});

describe("Estados", () => {
  it("LoadingState anuncia (role=status)", () => {
    render(<LoadingState label="Carregando…" />);
    expect(screen.getByRole("status")).toHaveTextContent("Carregando…");
  });

  it("EmptyState mostra título, descrição e ação", () => {
    render(<EmptyState title="Nada aqui" description="Crie um item." action={<button type="button">Novo</button>} />);
    expect(screen.getByText("Nada aqui")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Novo" })).toBeInTheDocument();
  });

  it("ErrorState: role=alert e botão de nova tentativa", () => {
    const fn = vi.fn();
    render(<ErrorState description="Tente de novo." onRetry={fn} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(fn).toHaveBeenCalled();
  });

  it("Skeleton é decorativo", () => {
    const { container } = render(<Skeleton lines={3} />);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelectorAll(".px-skel")).toHaveLength(3);
  });
});

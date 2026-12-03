import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// next/font/local é uma transformação de build; no vitest é simulada.
vi.mock("@/components/precision/fonts", () => ({ archivo: { variable: "font-archivo-mock", className: "font-archivo-mock" } }));

const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
let busca = new URLSearchParams();
vi.mock("next/navigation", () => ({
  notFound: () => notFound(),
  useSearchParams: () => busca,
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/dev/precision-ui",
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  notFound.mockClear();
  busca = new URLSearchParams();
});

describe("/dev/precision-ui", () => {
  it("em produção chama notFound() ao carregar o módulo (nunca renderiza)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await expect(import("@/app/dev/precision-ui/page")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("fora de produção renderiza o catálogo com dados sintéticos", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const { default: Page } = await import("@/app/dev/precision-ui/page");
    const { container } = render(<Page />);
    expect(notFound).not.toHaveBeenCalled();
    expect(container.querySelector('[data-ui="precision"]')).toHaveAttribute("data-theme", "light");
    expect(screen.getByRole("navigation", { name: "Seções do catálogo" })).toBeInTheDocument();
    expect(screen.getAllByText(/Produto A/).length).toBeGreaterThan(0);
  });

  it("?tema=escuro e ?secao= isolam a vista", async () => {
    vi.stubEnv("NODE_ENV", "development");
    busca = new URLSearchParams("tema=escuro&secao=maquinas");
    const { default: Page } = await import("@/app/dev/precision-ui/page");
    const { container } = render(<Page />);
    expect(container.querySelector('[data-ui="precision"]')).toHaveAttribute("data-theme", "dark");
    expect(container.querySelectorAll("section.cat-sec")).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 2, name: "Máquinas (Apontamento)" })).toBeInTheDocument();
  });
});

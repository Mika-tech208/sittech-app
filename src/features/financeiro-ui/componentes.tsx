// Fase 7 (Frentes A e C) — peças de APRESENTAÇÃO do Início executivo e das telas financeiras no Precision UI.
// Só apresentação: recebem textos já formatados (formatBRL/toFixed feitos por quem chama, exatamente como antes)
// e a cor semântica já decidida pela regra existente (corPorMargemPct etc.). Nada aqui calcula, busca dado ou decide
// permissão. Os atributos data-f7* são marcadores de teste (e2e-financeiro/extrair.ts), sem efeito visual.
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Plate, SectionHeader, type Tone } from "@/components/precision";

/** Cor CSS que a regra existente devolve (ex.: corPorMargemPct → "var(--danger)") → tom do design system. */
export function tomDaCor(cor: string | undefined | null): Tone {
  if (!cor) return "neutral";
  if (cor.includes("--danger")) return "critical";
  if (cor.includes("--warning")) return "warning";
  if (cor.includes("--accent")) return "positive";
  return "neutral";
}

const ROTULO_TOM: Record<Tone, string | undefined> = { neutral: undefined, positive: "positivo", warning: "atencao", critical: "critico" };

/** Rótulo do tom para o atributo data-tom (marcador de teste/acessibilidade; sem efeito visual). */
export function rotuloDoTom(tom: Tone): string | undefined {
  return ROTULO_TOM[tom];
}

/** V15: sem a permissão Financeiro o valor é OCULTADO ("—", acompanhado do aviso na tela) — nunca "R$ 0,00".
 *  Recebe o texto já formatado por quem chama; não calcula nada. */
export function oculto(ver: boolean, texto: string): string {
  return ver ? texto : "—";
}

/** "R$" em largura normal (mesma decisão do FinancialMetric de 02/12); o texto continua o mesmo. */
export function Dinheiro({ texto }: { texto: ReactNode }) {
  if (typeof texto !== "string") return <>{texto}</>;
  const m = /^(-?)(R\$)(\s?)([\s\S]*)$/.exec(texto);
  if (!m) return <>{texto}</>;
  return (<>{m[1]}<span className="px-money__symbol">{m[2]}</span>{m[3]}{m[4]}</>);
}

export interface LeituraProps {
  label: ReactNode;
  valor: ReactNode;
  sub?: ReactNode;
  /** Tom do valor (já decidido pela regra existente). */
  tom?: Tone;
  /** Tom da linha de apoio (ex.: "atingido" em verde). */
  tomSub?: Tone;
  size?: "sm" | "md" | "lg" | "hero";
  /** Marcador de teste do campo (data-f7) ou item de grupo (data-f7-stat). */
  campo?: string;
  stat?: boolean;
  className?: string;
  /** Glifo que acompanha o tom (a cor nunca é a única pista). */
  glifo?: ReactNode;
}

/** Leitura numérica no padrão `px-metric` (V5 `.rd`). */
export function Leitura({ label, valor, sub, tom = "neutral", tomSub = "neutral", size = "md", campo, stat, className, glifo }: LeituraProps) {
  return (
    <div
      className={["px-metric", `px-metric--${size}`, `px-tone--${tom}`, className].filter(Boolean).join(" ")}
      data-f7={campo}
      data-f7-stat={stat ? "" : undefined}
    >
      <p className="px-metric__label" data-f7-l="">{label}</p>
      <p className="px-metric__value px-money" data-f7-v="" data-tom={ROTULO_TOM[tom]}>
        {glifo ? <span className="px-metric__glyph" aria-hidden="true">{glifo}</span> : null}
        <Dinheiro texto={valor} />
      </p>
      {sub !== undefined && sub !== null && sub !== "" ? (
        <p className={["px-metric__sub", tomSub !== "neutral" ? `pxf-tom-${tomSub}` : ""].filter(Boolean).join(" ")} data-f7-s="" data-tom={ROTULO_TOM[tomSub]}>{sub}</p>
      ) : null}
    </div>
  );
}

/** Linha "rótulo ........ valor" (lista de indicadores). `dica` (Fase 8, Frente E): linha de apoio com a ORIGEM do número,
 *  para que conceitos parecidos (previsto, realizado, ponto de equilíbrio, faturamento) não se confundam. O rótulo não muda. */
export function LinhaValor({ label, valor, icone, destaque, tom = "neutral", dica }: { label: ReactNode; valor: ReactNode; icone?: ReactNode; destaque?: boolean; tom?: Tone; dica?: ReactNode }) {
  return (
    <div className={["pxf-linha", destaque ? "pxf-linha--destaque" : "", dica ? "pxf-linha--com-dica" : ""].filter(Boolean).join(" ")} data-f7-linha="">
      <span className="pxf-linha__l" data-f7-l="">{icone ? <span className="pxf-linha__ic" aria-hidden="true">{icone}</span> : null}{label}</span>
      <span className={["pxf-linha__v", tom !== "neutral" ? `pxf-tom-${tom}` : ""].filter(Boolean).join(" ")} data-f7-v="" data-tom={ROTULO_TOM[tom]}><Dinheiro texto={valor} /></span>
      {dica ? <span className="pxf-linha__dica" data-f8="dica">{dica}</span> : null}
    </div>
  );
}

/** Placa com cabeçalho de seção. `campo` marca a seção para os testes. */
export function Secao({ titulo, descricao, acao, campo, children, className, id, grafico }: { titulo: ReactNode; descricao?: ReactNode; acao?: ReactNode; campo?: string; children?: ReactNode; className?: string; id?: string; grafico?: boolean }) {
  const idTitulo = id ? `${id}-titulo` : undefined;
  return (
    <Plate className={["pxf-secao", className].filter(Boolean).join(" ")} aria-labelledby={idTitulo}>
      <div data-f7={campo} data-f7-grafico={grafico ? "" : undefined} className="pxf-secao__corpo">
        <SectionHeader
          id={idTitulo}
          title={<span data-f7-titulo="">{titulo}</span>}
          description={descricao ? <span data-f7-sub="">{descricao}</span> : undefined}
          action={acao}
        />
        {children}
      </div>
    </Plate>
  );
}

/** Navegação ‹ mês › (mesmos handlers de antes; rótulos acessíveis de mês). */
export function NavegacaoMes({ rotulo, onAnterior, onProximo }: { rotulo: ReactNode; onAnterior: () => void; onProximo: () => void }) {
  return (
    <div className="px-week pxf-mes" role="group" aria-label="Mês">
      <button type="button" className="px-week__btn" aria-label="Mês anterior" title="Mês anterior" onClick={onAnterior}><ChevronLeft size={16} aria-hidden="true" /></button>
      <span className="px-week__label" aria-live="polite" data-f7="mes">{rotulo}</span>
      <button type="button" className="px-week__btn" aria-label="Próximo mês" title="Próximo mês" onClick={onProximo}><ChevronRight size={16} aria-hidden="true" /></button>
    </div>
  );
}

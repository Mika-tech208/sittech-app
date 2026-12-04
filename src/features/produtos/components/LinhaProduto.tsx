"use client";

// Linha da lista de Produtos no Precision UI (Fase 4): identidade (foto, nome, referência, estado), roteiro numerado
// (etapa, máquinas e metas M1…T3 em colunas alinhadas em toda a lista) e economia (valor recebido, custo de produção,
// margem, lucro/hora). APRESENTAÇÃO PURA: todos os números chegam prontos da página (mesmas fórmulas de antes);
// as cores chegam prontas de corPorMargemPct/corPorLucroHora (ou ausentes, como antes, para pausado/sem roteiro).
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Badge, Button } from "@/components/precision";
import type { MargemRota } from "@/features/produto-canonico/margemRotas";
import { valorDaRota, type CampoRota } from "@/features/produto-canonico/components/ValoresPorRota";
import type { Maquina, Periodo } from "@/types/domain";
import { etapasComunsIds, etapasDoFluxo, formatarMeta, notaRotas, textoFluxoProduto, tomDaCor, type EtapaFluxo } from "../apresentacao";

// ---- ícones (traço 1.75, 18 px, decorativos) ----
const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
export const IconePausar = () => svg(<><path d="M9 5v14" /><path d="M15 5v14" /></>);
export const IconeRetomar = () => svg(<path d="M8 5.5v13l10.5-6.5z" />);
export const IconeEditar = () => svg(<><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>);
// Excluir: lixeira (o "X" anterior se confundia com "fechar")
export const IconeExcluir = () => svg(<><path d="M4 7h16" /><path d="M9 7V4.5h6V7" /><path d="M6.5 7l1 12.5h9l1-12.5" /><path d="M10 11v5" /><path d="M14 11v5" /></>);
export const IconeRota = () => svg(<><circle cx="6" cy="18" r="2" /><circle cx="18" cy="6" r="2" /><path d="M8 18h5a4 4 0 0 0 0-8h-2a4 4 0 0 1 0-8h5" /></>);

const GLIFO = { critico: "▼", atencao: "◆" } as const;

/** Valor com o mesmo estilo de cor de antes (`style.color` = cor recebida) + glifo decorativo quando é atenção/negativo. */
function ValorDestacado({ texto, cor, testId }: { texto: string; cor?: string; testId: string }) {
  const tom = tomDaCor(cor);
  return (
    <span className="pxpr-v" data-tom={tom} style={cor ? { color: cor } : undefined}>
      {tom === "critico" || tom === "atencao" ? <span className="pxpr-glifo" aria-hidden="true">{GLIFO[tom]}</span> : null}
      <span data-testid={testId}>{texto}</span>
    </span>
  );
}

/**
 * Roteiro extenso (pedido aprovado em 04/12, proposta "roteiro compacto"): com MAIS DE 4 etapas, a lista abre mostrando as 3
 * primeiras e um botão "Mostrar mais N etapas" que já diz quais são (nomes + nº de máquinas). Nada some de vez:
 *  - as etapas recolhidas continuam no DOM (mesmos textos/metas; o resumo acessível `fluxo-texto` segue completo);
 *  - um clique/toque/Enter/Espaço mostra tudo e o botão vira "Mostrar menos" (`aria-expanded` + `aria-controls` = a lista);
 *  - onde o navegador suporta `hidden="until-found"` (Chrome/Edge/Firefox recentes), o Ctrl+F acha a etapa recolhida e o
 *    evento `beforematch` abre o roteiro; nos demais, vira `hidden` comum (o botão continua sendo o caminho).
 * Estado só local (ao recarregar volta compacto). Produto único: cada rota compacta de forma independente.
 * Não muda ordem, textos, metas, cálculos nem handlers.
 */
export const ROTEIRO_LIMITE = 4;
export const ROTEIRO_VISIVEIS = 3;
const suportaAteAchar = () => typeof document !== "undefined" && "onbeforematch" in document.body;

const IconeChevron = ({ aberto }: { aberto: boolean }) => svg(aberto ? <path d="M6 15l6-6 6 6" /> : <path d="M6 9l6 6 6-6" />);

/** Texto do botão fechado, sem a ação: "Rosquear, Etiquetar e Embalar · 4 máquinas" (máquinas distintas das etapas recolhidas). */
export function resumoRecolhidas(ocultas: EtapaFluxo[]): string {
  const nomes = ocultas.map((e) => e.operacao.trim());
  const lista = nomes.length <= 1 ? nomes.join("") : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
  const maqs = new Set(ocultas.flatMap((e) => e.maquinas.map((m) => m.trim())).filter(Boolean)).size;
  return `${lista} · ${maqs === 0 ? "sem máquina" : `${maqs} ${maqs === 1 ? "máquina" : "máquinas"}`}`;
}

function Roteiro({ etapas, comuns, comMetas, label }: { etapas: EtapaFluxo[]; comuns?: Set<string>; comMetas: boolean; label: string }) {
  const compacto = etapas.length > ROTEIRO_LIMITE;
  const [aberto, setAberto] = useState(false);
  const idLista = useId();
  const olRef = useRef<HTMLOListElement>(null);
  const recolhido = compacto && !aberto;

  // `hidden` é aplicado aqui (e não como prop) porque o React só conhece o booleano e o valor "until-found" é o que deixa o Ctrl+F achar.
  useLayoutEffect(() => {
    const ol = olRef.current;
    if (!ol) return;
    const valor = suportaAteAchar() ? "until-found" : "";
    ol.querySelectorAll<HTMLElement>(":scope > [data-recolhivel]").forEach((li) => {
      if (recolhido) li.setAttribute("hidden", valor);
      else li.removeAttribute("hidden");
    });
  });
  useEffect(() => {
    const ol = olRef.current;
    if (!ol || !compacto) return;
    const abrir = () => setAberto(true); // Ctrl+F / link com âncora achou uma etapa recolhida
    ol.addEventListener("beforematch", abrir);
    return () => ol.removeEventListener("beforematch", abrir);
  }, [compacto]);

  const ocultas = compacto ? etapas.slice(ROTEIRO_VISIVEIS) : [];
  return (
    <div className="pxpr-rt" data-compacto={compacto || undefined} data-aberto={compacto ? String(aberto) : undefined}>
      <ol className="pxpr-rt__l" aria-label={label} id={idLista} ref={olRef}>
        {etapas.map((e, i) => {
          const comum = comuns?.has(e.id);
          return (
            <li key={e.id} className="pxpr-et" data-comum={comum || undefined} data-recolhivel={(compacto && i >= ROTEIRO_VISIVEIS) || undefined} data-testid="etapa">
              <span className="pxpr-et__n" aria-hidden="true">{i + 1}</span>
              <span className="pxpr-et__op">
                <span className="px-sr-only">Etapa {i + 1}: </span>
                <span data-testid="etapa-operacao">{e.operacao}</span>
                {comum ? <span className="pxpr-et__tag">comum às rotas</span> : null}
              </span>
              <span className="pxpr-et__maq" data-testid="etapa-maquinas">
                {e.maquinas.length ? e.maquinas.join(", ") : <span className="pxpr-et__sem">sem máquina</span>}
              </span>
              {comMetas ? (
                <span className="pxpr-et__metas">
                  {e.metas.map((m) => (
                    <span key={m.periodoId} className="pxpr-et__meta px-num" data-periodo={m.nome} data-testid="etapa-meta">
                      <span className="pxpr-et__meta-p" aria-hidden="true">{m.nome}</span>
                      <span className="px-sr-only">{m.nome}: </span>
                      <span data-testid="etapa-meta-valor">{formatarMeta(m.valor)}</span>
                    </span>
                  ))}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
      {compacto ? (
        <button type="button" className="pxpr-rt__mais" aria-expanded={aberto} aria-controls={idLista} data-testid="roteiro-expandir" onClick={() => setAberto((a) => !a)}>
          <IconeChevron aberto={aberto} />
          {aberto ? (
            <span className="pxpr-rt__mais-t">Mostrar menos</span>
          ) : (
            <span className="pxpr-rt__mais-txt">
              <span className="pxpr-rt__mais-t">Mostrar mais {ocultas.length} etapas</span>
              <span className="pxpr-rt__mais-d"><span className="px-sr-only">: </span>{resumoRecolhidas(ocultas)}</span>
            </span>
          )}
        </button>
      ) : null}
    </div>
  );
}

export interface LinhaProdutoProps {
  id: string;
  nome: string;
  referencia?: string;
  pausado: boolean;
  /** miniatura (ImagemProduto) já montada pela página */
  foto: ReactNode;
  valorRecebido: string;
  /** V15: preço oculto para o perfil => margem e lucro/hora "—" (nunca calculados com 0) e sem selo de rentabilidade */
  precoOculto?: boolean;
  /** custos não legíveis pelo perfil (sem Financeiro) => custo, margem e lucro/hora "—" (nunca "R$ 0,00"/100%) */
  custoOculto?: boolean;
  /** produto comum */
  roteiro: { roteiro: import("@/types/domain").RoteiroEtapa[]; temRoteiro: boolean; custo: string; margem: string; lucroHora: string; corMargem?: string; corLucro?: string } | null;
  /** produto único com rotas (margemPorRota já calculado) */
  rotas: MargemRota[] | null;
  /** maior lucro/hora entre as rotas (melhorLucroHora, a mesma usada na ordenação) */
  melhorLucroHoraRotas?: number;
  corMargem?: (v: number) => string;
  corLucro?: (v: number) => string;
  maquinas: Pick<Maquina, "id" | "nome">[];
  periodos: Pick<Periodo, "id" | "nome">[];
  formatarMoeda: (v: number) => string;
  onPausar: () => void;
  onEditar: () => void;
  onExcluir: () => void;
}

/**
 * Ações da linha (Fase 5b): ícone + rótulo visível em todos os tamanhos. O nome acessível continua "Pausar|Retomar|Editar|Excluir <produto>"
 * (começa pelo rótulo visível) e cada botão chama exatamente o mesmo handler de antes. Excluir continua sem confirmação (comportamento atual).
 */
function Acoes({ nome, pausado, onPausar, onEditar, onExcluir }: Pick<LinhaProdutoProps, "nome" | "pausado" | "onPausar" | "onEditar" | "onExcluir">) {
  const rotuloPausa = pausado ? "Retomar" : "Pausar";
  return (
    <span className="pxpr-ac" role="group" aria-label={`Ações de ${nome}`}>
      <Button variant="ghost" size="sm" className={pausado ? "pxpr-ac__b pxpr-ac--retomar" : "pxpr-ac__b"} aria-label={`${rotuloPausa} ${nome}`} icon={pausado ? <IconeRetomar /> : <IconePausar />} onClick={onPausar}>{rotuloPausa}</Button>
      <Button variant="ghost" size="sm" className="pxpr-ac__b" aria-label={`Editar ${nome}`} icon={<IconeEditar />} onClick={onEditar}>Editar</Button>
      <Button variant="ghost" size="sm" className="pxpr-ac__b pxpr-ac--excluir" aria-label={`Excluir ${nome}`} icon={<IconeExcluir />} onClick={onExcluir}>Excluir</Button>
    </span>
  );
}

function Identidade({ nome, referencia, pausado, foto }: Pick<LinhaProdutoProps, "nome" | "referencia" | "pausado" | "foto">) {
  return (
    <div className="pxpr-id">
      {foto}
      <div className="pxpr-id__txt">
        {/* nome longo: até 2 linhas na lista larga (o texto completo continua no DOM, no title e aparece inteiro com foco na linha) */}
        <h3 className="pxpr-id__nome" data-testid="produto-nome" title={nome}>{nome}</h3>
        <p className="pxpr-id__meta">
          {referencia ? <span className="pxpr-ref" data-testid="produto-ref" title={referencia}>{referencia}</span> : <span className="pxpr-ref pxpr-ref--vazia">sem referência</span>}
          {pausado ? <Badge tone="critical" className="pxpr-pausado"><span data-testid="produto-pausado">pausado</span></Badge> : null}
        </p>
      </div>
    </div>
  );
}

const ROTULO: Record<CampoRota, string> = { custo: "Custo de produção", margem: "Margem", lucroHora: "Lucro/hora" };

export default function LinhaProduto(props: LinhaProdutoProps) {
  const { id, nome, pausado, valorRecebido, roteiro, rotas, maquinas, periodos, formatarMoeda } = props;

  if (rotas) {
    const comuns = etapasComunsIds(rotas);
    return (
      <article className="pxpr-prd pxpr-prd--pu" data-pausado={pausado || undefined} data-testid="produto-linha" data-produto-id={id} aria-label={nome}>
        <div className="pxpr-grid pxpr-top">
          <Identidade {...props} />
          <div className="pxpr-pu-chip">
            <Badge tone="positive" icon={<IconeRota />}>Produto único · {rotas.length} {rotas.length === 1 ? "rota" : "rotas"}</Badge>
          </div>
          <div className="pxpr-ec pxpr-ec--topo">
            <span className="pxpr-ec__c pxpr-ec__v" data-rotulo="Valor recebido"><span data-testid="valor-recebido">{valorRecebido}</span></span>
            {rotas.length === 0 ? (
              <>
                <span className="pxpr-ec__c" data-rotulo={ROTULO.custo}><span data-testid="custo">—</span></span>
                <span className="pxpr-ec__c" data-rotulo={ROTULO.margem}><span data-testid="margem">—</span></span>
                <span className="pxpr-ec__c pxpr-ec__l" data-rotulo={ROTULO.lucroHora}><span data-testid="lucro-hora">—</span></span>
              </>
            ) : <span className="pxpr-ec__nota">valor recebido do produto</span>}
          </div>
          <Acoes {...props} />
        </div>
        {rotas.map((r) => {
          const etapas = etapasDoFluxo(r.roteiro, maquinas, periodos);
          const semRent = props.precoOculto || props.custoOculto;
          const melhor = rotas.length > 1 && !pausado && !semRent && props.melhorLucroHoraRotas !== undefined && r.margem.lucroHora === props.melhorLucroHoraRotas;
          const campo = (c: CampoRota) => {
            if (props.custoOculto) return "—"; // sem Financeiro: custo/margem/lucro-hora seriam calculados com custo 0
            if (props.precoOculto && c !== "custo") return "—"; // V15: margem/lucro-hora dependem do preço
            const v = valorDaRota(r, c);
            return c === "margem" ? `${v.toFixed(0)}%` : formatarMoeda(v);
          };
          return (
            <section className="pxpr-grid pxpr-rota" key={r.rota.id} data-testid="rota" aria-label={r.rota.nome} data-melhor={melhor || undefined}>
              <div className="pxpr-rota__h">
                <span className="pxpr-rota__n" aria-hidden="true">Rota {r.rota.ordem}</span>
                {/* visual: "Rota 1" + "Convencional" (sem repetir o prefixo); o nome completo continua no texto acessível */}
                <span className="pxpr-rota__t" aria-hidden="true">{r.rota.nome.replace(/^ROTA \d+\s*[—-]\s*/i, "")}</span>
                <span className="px-sr-only" data-testid="rota-nome">{r.rota.nome}</span>
                {melhor ? <span className="pxpr-rota__melhor">maior lucro/hora</span> : null}
              </div>
              <Roteiro etapas={etapas} comuns={comuns} comMetas label={`Etapas de ${r.rota.nome}`} />
              <div className="pxpr-ec">
                <span className="pxpr-ec__c pxpr-ec__v pxpr-ec__vazio" aria-hidden="true" />
                <span className="pxpr-ec__c" data-rotulo={ROTULO.custo}><span className="px-sr-only">{ROTULO.custo}: </span><span data-testid="custo">{campo("custo")}</span></span>
                <span className="pxpr-ec__c" data-rotulo={ROTULO.margem}><span className="px-sr-only">{ROTULO.margem}: </span><ValorDestacado testId="margem" texto={campo("margem")} cor={semRent ? undefined : props.corMargem?.(valorDaRota(r, "margem"))} /></span>
                <span className="pxpr-ec__c pxpr-ec__l" data-rotulo={ROTULO.lucroHora}><span className="px-sr-only">{ROTULO.lucroHora}: </span><ValorDestacado testId="lucro-hora" texto={campo("lucroHora")} cor={semRent ? undefined : props.corLucro?.(valorDaRota(r, "lucroHora"))} /></span>
              </div>
              <span aria-hidden="true" />
            </section>
          );
        })}
        <p className="pxpr-pu-nota" data-testid="rotas-nota">{notaRotas(rotas, maquinas)}</p>
      </article>
    );
  }

  const r = roteiro!;
  const etapas = r.temRoteiro ? etapasDoFluxo(r.roteiro, maquinas, periodos) : [];
  return (
    <article className="pxpr-prd" data-pausado={pausado || undefined} data-testid="produto-linha" data-produto-id={id} aria-label={nome}>
      <div className="pxpr-grid pxpr-top">
        <Identidade {...props} />
        {r.temRoteiro ? (
          <Roteiro etapas={etapas} comMetas label={`Etapas de ${nome}`} />
        ) : (
          <p className="pxpr-rt pxpr-rt--vazio" data-testid="sem-fluxo">sem fluxo de produção cadastrado</p>
        )}
        {r.temRoteiro ? <span className="px-sr-only" data-testid="fluxo-texto">{textoFluxoProduto(etapas)}</span> : null}
        <div className="pxpr-ec">
          <span className="pxpr-ec__c pxpr-ec__v" data-rotulo="Valor recebido"><span className="px-sr-only">Valor recebido: </span><span data-testid="valor-recebido">{valorRecebido}</span></span>
          <span className="pxpr-ec__c" data-rotulo={ROTULO.custo}><span className="px-sr-only">{ROTULO.custo}: </span><span data-testid="custo">{r.custo}</span></span>
          <span className="pxpr-ec__c" data-rotulo={ROTULO.margem}><span className="px-sr-only">{ROTULO.margem}: </span><ValorDestacado testId="margem" texto={r.margem} cor={r.corMargem} /></span>
          <span className="pxpr-ec__c pxpr-ec__l" data-rotulo={ROTULO.lucroHora}><span className="px-sr-only">{ROTULO.lucroHora}: </span><ValorDestacado testId="lucro-hora" texto={r.lucroHora} cor={r.corLucro} /></span>
        </div>
        <Acoes {...props} />
      </div>
    </article>
  );
}

/** Cabeçalho das colunas (alinhado ao grid das linhas). */
export function CabecalhoLista({ periodos, precoOculto }: { periodos: Pick<Periodo, "id" | "nome">[]; precoOculto?: boolean }) {
  return (
    <div className="pxpr-grid pxpr-hd" aria-hidden="true">
      <span>Produto</span>
      <span className="pxpr-hd__rt">
        <span>#</span><span>Etapa</span><span>Máquinas</span>
        <span className="pxpr-hd__metas">{periodos.map((p) => <span key={p.id} className="px-num">{p.nome}</span>)}</span>
      </span>
      <span className="pxpr-ec pxpr-hd__ec">
        <span>Valor recebido</span><span>Custo de produção</span><span>Margem</span><span>{precoOculto ? "Lucro/hora" : "Lucro/hora ↓"}</span>
      </span>
      <span />
    </div>
  );
}

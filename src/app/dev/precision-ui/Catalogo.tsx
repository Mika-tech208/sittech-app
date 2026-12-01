"use client";

// Catálogo do Precision UI. DADOS 100% SINTÉTICOS ("Produto A", "Máquina 01", "Pessoa 01"):
// nada aqui vem do banco nem reproduz números reais. Nenhuma regra de negócio: os tons e estados
// abaixo estão escritos à mão só para mostrar cada aparência.

import { useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Download, Eye, EyeOff, Inbox, Lock, Moon, Pause, Pencil, Plus, Sun, Trash2 } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  CapacityMeter,
  Checkbox,
  DataTable,
  Dialog,
  Drawer,
  EmptyState,
  ErrorState,
  FinancialMetric,
  IconButton,
  Input,
  InstrumentConsole,
  LoadingState,
  MachineTile,
  Metric,
  MetricGroup,
  OperationalStatus,
  PageHeader,
  PeriodSelector,
  Plate,
  PrecisionRoot,
  ProcessFlow,
  ProductionProgress,
  RadioGroup,
  RouteFlow,
  SchedulingGrid,
  SectionHeader,
  Select,
  SeverityIndicator,
  Skeleton,
  Tabs,
  Tooltip,
  WeekSelector,
  type DataTableColumn,
  type SchedulingCell,
  type SortState,
  type PrecisionDensity,
  type PrecisionTheme,
} from "@/components/precision";
import { colors, contrastPairs, radius, space, typography } from "@/components/precision/tokens";
import { contrastRatio } from "@/components/precision/contrast";
import { archivo } from "@/components/precision/fonts";
import "./catalogo.css";

const SECOES: Array<[string, string]> = [
  ["tokens", "Tokens"],
  ["botoes", "Botões"],
  ["campos", "Campos"],
  ["selecao", "Seleção"],
  ["mensagens", "Mensagens"],
  ["estados", "Estados"],
  ["sobreposicoes", "Diálogo e gaveta"],
  ["abas", "Abas"],
  ["cabecalhos", "Cabeçalhos"],
  ["tabela", "Tabela"],
  ["metricas", "Métricas"],
  ["console", "Console"],
  ["reguas", "Réguas"],
  ["status", "Estados operacionais"],
  ["maquinas", "Máquinas"],
  ["fluxo", "Processo e rotas"],
  ["seletores", "Período e semana"],
  ["escala", "Grade de escala"],
  ["extremos", "Valores extremos"],
];

const nf = new Intl.NumberFormat("pt-BR");
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function Secao({ id, titulo, descricao, children, ativa }: { id: string; titulo: string; descricao?: string; children: ReactNode; ativa: string | null }) {
  if (ativa && ativa !== id) return null;
  return (
    <section id={id} className="cat-sec" aria-labelledby={`${id}-t`}>
      <header className="cat-sec__h">
        <h2 id={`${id}-t`}>{titulo}</h2>
        {descricao ? <p>{descricao}</p> : null}
      </header>
      {children}
    </section>
  );
}

function Rotulo({ children }: { children: ReactNode }) {
  return <p className="cat-rot">{children}</p>;
}

/* ---------------- dados sintéticos ---------------- */
type Linha = { id: string; produto: string; previsto: number; feito: number | null; pct: number | null; valor: number; estado: "running" | "paused" | "closed" };
const LINHAS: Linha[] = [
  { id: "a", produto: "Produto A", previsto: 108000, feito: 78953, pct: 73.1, valor: 12450.5, estado: "running" },
  { id: "b", produto: "Produto B", previsto: 33000, feito: 36300, pct: 110, valor: 8120, estado: "running" },
  { id: "c", produto: "Produto C — nome muito longo para testar quebra de linha em tabela densa sem estourar a coluna", previsto: 2000, feito: 0, pct: 0, valor: 0, estado: "paused" },
  { id: "d", produto: "Produto D", previsto: 500, feito: null, pct: null, valor: -5, estado: "running" },
  { id: "e", produto: "Produto E", previsto: 56400, feito: 56400, pct: 100, valor: 1234567.89, estado: "closed" },
];

const PESSOAS = Array.from({ length: 8 }, (_, i) => ({ id: `p${i + 1}`, label: `Pessoa ${String(i + 1).padStart(2, "0")}` }));
const PERIODOS = [
  { id: "M1", label: "M1", sub: "07:00–08:30", time: "past" as const },
  { id: "M2", label: "M2", sub: "08:30–10:00", time: "past" as const },
  { id: "M3", label: "M3", sub: "10:00–11:30", time: "current" as const },
  { id: "T1", label: "T1", sub: "13:00–14:30", time: "future" as const },
  { id: "T2", label: "T2", sub: "14:30–16:00", time: "future" as const, released: false },
  { id: "T3", label: "T3", sub: "16:00–17:00", time: "future" as const, released: false },
];

function celula(r: string, c: string): SchedulingCell {
  const ri = Number(r.slice(1));
  const ci = PERIODOS.findIndex((p) => p.id === c);
  if (ri === 4) return { kind: "absent" };
  if (ri === 6 && ci === 3) return { kind: "unassigned", text: "Sem posto — máquina indisponível", interactive: true, actionLabel: `Trocar Pessoa 06 em ${c}` };
  const maq = `Máquina ${String(((ri + ci) % 9) + 1).padStart(2, "0")}`;
  const futuro = PERIODOS[ci].time === "future";
  return {
    kind: "assigned",
    primary: maq,
    secondary: `Produto ${"ABCDE"[(ri + ci) % 5]} · Operação ${(ci % 3) + 1}`,
    tags: ri === 2 && ci === 4 ? <Badge tone="warning" icon="◆">repete operação</Badge> : ri === 3 && ci === 3 ? <Badge tone="positive">manual</Badge> : undefined,
    interactive: futuro,
    actionLabel: futuro ? `Trocar ${maq} de Pessoa ${String(ri).padStart(2, "0")} em ${c}` : undefined,
  };
}

export default function Catalogo({ temaInicial, secao, densidadeInicial }: { temaInicial: PrecisionTheme; secao: string | null; densidadeInicial: PrecisionDensity }) {
  const router = useRouter();
  const pathname = usePathname();
  const [tema, setTema] = useState<PrecisionTheme>(temaInicial);
  const [densidade, setDensidade] = useState<PrecisionDensity>(densidadeInicial);
  const [privado, setPrivado] = useState(false);
  const [dialogo, setDialogo] = useState(false);
  const [gaveta, setGaveta] = useState(false);
  const [aba, setAba] = useState("resumo");
  const [radio, setRadio] = useState<string | null>("m2");
  const [check, setCheck] = useState(true);
  const [periodo, setPeriodo] = useState("M3");
  const [semana, setSemana] = useState(0);
  const [ordem, setOrdem] = useState<SortState | null>({ key: "previsto", direction: "desc" });
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const ativa = secao && SECOES.some(([id]) => id === secao) ? secao : null;

  const trocarTema = () => {
    const novo = tema === "dark" ? "light" : "dark";
    setTema(novo);
    const p = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
    if (novo === "dark") p.set("tema", "escuro");
    else p.delete("tema");
    router.replace(`${pathname}${p.toString() ? `?${p}` : ""}`, { scroll: false });
  };

  // ordenação é responsabilidade de QUEM USA a tabela (aqui, o catálogo) — o DataTable não ordena
  const linhasOrdenadas = useMemo(() => {
    if (!ordem) return LINHAS;
    const k = ordem.key as keyof Linha;
    return [...LINHAS].sort((a, b) => {
      const x = a[k] ?? -Infinity;
      const y = b[k] ?? -Infinity;
      const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "pt-BR");
      return ordem.direction === "asc" ? r : -r;
    });
  }, [ordem]);

  const colunas: DataTableColumn<Linha>[] = [
    { key: "produto", header: "Produto", rowHeader: true, sortable: true, render: (l) => <span className="cat-clamp">{l.produto}</span> },
    {
      key: "estado",
      header: "Estado",
      render: (l) => <OperationalStatus kind={`production-${l.estado}`} variant="text" />,
    },
    { key: "previsto", header: "Previsto", numeric: true, sortable: true, render: (l) => nf.format(l.previsto), footer: nf.format(199900) },
    { key: "feito", header: "Produzido", numeric: true, sortable: true, render: (l) => (l.feito === null ? <span className="cat-na">N/A</span> : nf.format(l.feito)) },
    {
      key: "pct",
      header: "Andamento",
      width: "210px",
      render: (l) => <CapacityMeter percent={l.pct} label={l.produto} overflow="aboveForecast" tone={l.pct !== null && l.pct >= 100 ? "positive" : "neutral"} />,
    },
    { key: "valor", header: "Valor", numeric: true, render: (l) => (privado ? <><span aria-hidden="true">R$ ••••</span><span className="px-sr-only">Valor oculto</span></> : brl.format(l.valor)) },
  ];

  const tc = colors[tema];

  return (
    <PrecisionRoot theme={tema} density={densidade} fontClassName={archivo.variable} className="cat-root">
      <header className="cat-top">
        <div className="cat-top__in">
          <p className="cat-top__t">Precision UI · catálogo <span>dados sintéticos · só DEV</span></p>
          <div className="cat-top__acoes">
            <IconButton onConsole label={tema === "dark" ? "Usar tema claro" : "Usar tema escuro"} icon={tema === "dark" ? <Sun /> : <Moon />} onClick={trocarTema} />
            <IconButton onConsole label="Modo privado (ocultar valores)" icon={privado ? <EyeOff /> : <Eye />} pressed={privado} onClick={() => setPrivado((v) => !v)} />
            <Button size="sm" variant="ghost" className="cat-top__dens" onClick={() => setDensidade((d) => (d === "compact" ? "comfortable" : "compact"))}>
              Densidade: {densidade === "compact" ? "compacta" : "confortável"}
            </Button>
          </div>
        </div>
        <nav aria-label="Seções do catálogo" className="cat-nav">
          <a href={pathname + (tema === "dark" ? "?tema=escuro" : "")} aria-current={!ativa ? "page" : undefined}>Todas</a>
          {SECOES.map(([id, nome]) => (
            <a key={id} href={`${pathname}?secao=${id}${tema === "dark" ? "&tema=escuro" : ""}`} aria-current={ativa === id ? "page" : undefined}>
              {nome}
            </a>
          ))}
        </nav>
      </header>

      <main className="cat-main">
        {/* ------------------------------------------------ TOKENS */}
        <Secao id="tokens" titulo="Tokens" descricao="Valores do tema atual. Verde só como acento; texto sobre verde é #1D1D1B." ativa={ativa}>
          <div className="cat-2">
            <Plate>
              <SectionHeader title="Cores" level={3} />
              <ul className="cat-sw">
                {Object.entries(tc).map(([k, v]) => (
                  <li key={k}>
                    <i style={{ background: v }} aria-hidden="true" />
                    <b>--px-{k}</b>
                    <code>{v}</code>
                  </li>
                ))}
              </ul>
            </Plate>
            <div className="cat-col">
              <Plate>
                <SectionHeader title="Contraste (AA)" level={3} description="Calculado dos tokens; o teste reprova abaixo do mínimo." />
                <DataTable
                  caption="Contraste dos pares principais"
                  density="compact"
                  columns={[
                    { key: "name", header: "Par" },
                    { key: "r", header: "Razão", numeric: true },
                    { key: "ok", header: "Resultado" },
                  ]}
                  rows={contrastPairs.map((p) => {
                    const t = tc as Record<string, string>;
                    const r = contrastRatio(t[p.fg], t[p.bg], p.on ? t[p.on] : undefined);
                    return { name: p.name, r: `${r.toFixed(2).replace(".", ",")}:1`, ok: r >= p.min ? `✓ ≥ ${p.min}` : `▲ abaixo de ${p.min}` };
                  })}
                  getRowKey={(r) => r.name}
                />
              </Plate>
              <Plate>
                <SectionHeader title="Tipografia (Archivo local)" level={3} />
                <div className="cat-type">
                  {Object.entries(typography.size).map(([k, v]) => (
                    <p key={k} style={{ fontSize: v, fontStretch: ["display", "hero", "metric", "h1"].includes(k) ? "116%" : undefined, fontWeight: k === "body" || k === "sm" ? 400 : 600 }}>
                      {k} · {v} · 1.234.567
                    </p>
                  ))}
                </div>
              </Plate>
              <Plate>
                <SectionHeader title="Espaços e raios" level={3} />
                <div className="cat-row">
                  {Object.entries(space).map(([k, v]) => (
                    <span key={k} className="cat-space" title={`${k} ${v}`}>
                      <i style={{ width: v, height: v }} />
                      {k}
                    </span>
                  ))}
                </div>
                <div className="cat-row">
                  {Object.entries(radius).filter(([k]) => k !== "round").map(([k, v]) => (
                    <span key={k} className="cat-radius" style={{ borderRadius: v }}>
                      {k} {v}
                    </span>
                  ))}
                </div>
              </Plate>
            </div>
          </div>
        </Secao>

        {/* ------------------------------------------------ BOTÕES */}
        <Secao id="botoes" titulo="Botões" descricao="Um único CTA verde por vista. Estados forçados com data-force (só catálogo)." ativa={ativa}>
          <Plate>
            <Rotulo>Variantes</Rotulo>
            <div className="cat-row">
              <Button variant="primary" icon={<Plus />}>Salvar previsão</Button>
              <Button icon={<Download />}>Exportar PDF</Button>
              <Button variant="ghost">Cancelar</Button>
              <Button variant="danger" icon={<Trash2 />}>Excluir</Button>
              <Button variant="stop" icon="■">Informar máquina parada</Button>
            </div>
            <Rotulo>Estados (secundário · primário)</Rotulo>
            <div className="cat-row">
              <Button>Repouso</Button>
              <Button data-force="hover">Hover</Button>
              <Button data-force="active">Pressionado</Button>
              <Button data-force="focus">Foco</Button>
              <Button disabled>Desabilitado</Button>
              <Button loading>Salvando</Button>
            </div>
            <div className="cat-row">
              <Button variant="primary">Repouso</Button>
              <Button variant="primary" data-force="hover">Hover</Button>
              <Button variant="primary" data-force="active">Pressionado</Button>
              <Button variant="primary" data-force="focus">Foco</Button>
              <Button variant="primary" disabled>Desabilitado</Button>
              <Button variant="primary" loading loadingLabel="Salvando…">Salvar</Button>
            </div>
            <Rotulo>Tamanhos</Rotulo>
            <div className="cat-row cat-row--end">
              <Button size="sm">Pequeno 30</Button>
              <Button size="md">Médio 36</Button>
              <Button size="lg" icon={<Plus />}>Grande 56 (operação)</Button>
            </div>
            <div style={{ maxWidth: 520 }}>
              <Button size="xl" variant="primary">FECHAR PERÍODO E GERAR PRÓXIMA PROGRAMAÇÃO</Button>
            </div>
            <Rotulo>Botões de ícone (nome acessível obrigatório)</Rotulo>
            <div className="cat-row">
              <IconButton label="Editar Produto A" icon={<Pencil />} />
              <IconButton label="Pausar Produto A" icon={<Pause />} data-force="hover" />
              <IconButton label="Pausar Produto A" icon={<Pause />} pressed />
              <IconButton label="Excluir Produto A" icon={<Trash2 />} tone="danger" data-force="focus" />
              <IconButton label="Excluir (desabilitado)" icon={<Trash2 />} disabled />
            </div>
          </Plate>
        </Secao>

        {/* ------------------------------------------------ CAMPOS */}
        <Secao id="campos" titulo="Campos" ativa={ativa}>
          <Plate>
            <div className="cat-grid3">
              <Input label="Quantidade prevista" name="qtd" inputMode="numeric" autoComplete="off" placeholder="Ex.: 12.000…" hint="Peças na semana." suffix="pç" />
              <Input label="Hover" name="h" data-force="hover" defaultValue="Produto A" autoComplete="off" />
              <Input label="Foco" name="f" data-force="focus" defaultValue="Produto B" autoComplete="off" />
              <Input label="Com erro" name="e" defaultValue="-5" error="Informe um número maior ou igual a zero." autoComplete="off" />
              <Input label="Desabilitado" name="d" defaultValue="Bloqueado" disabled />
              <Select label="Máquina" name="maq" placeholder="Selecione…" options={Array.from({ length: 6 }, (_, i) => ({ value: `m${i + 1}`, label: `Máquina ${String(i + 1).padStart(2, "0")}` }))} defaultValue="" />
              <Select label="Select com erro" name="se" options={[{ value: "a", label: "Operação 1" }]} error="Escolha uma operação válida." />
              <Select label="Select desabilitado" name="sd" options={[{ value: "a", label: "Operação 1" }]} disabled />
              <Input label="Rótulo muito longo para conferir quebra de linha em telas estreitas sem cortar o texto" name="l" autoComplete="off" />
            </div>
            <div style={{ maxWidth: 360 }}>
              <Input label="Lançamento (tablet)" name="xl" size="xl" inputMode="numeric" defaultValue="1.200" autoComplete="off" suffix="un." />
            </div>
          </Plate>
        </Secao>

        {/* ------------------------------------------------ SELEÇÃO */}
        <Secao id="selecao" titulo="Seleção" descricao="Nativos: Espaço alterna o checkbox; setas trocam o radio." ativa={ativa}>
          <Plate>
            <div className="cat-grid3">
              <div className="cat-col">
                <Checkbox label="Mostrar produtos encerrados" checked={check} onChange={(e) => setCheck(e.target.checked)} />
                <Checkbox label="Selecionar todos (parcial)" indeterminate checked={false} onChange={() => undefined} />
                <Checkbox label="Com descrição" description="Texto de apoio abaixo do rótulo." defaultChecked />
                <Checkbox label="Desabilitado" disabled />
              </div>
              <RadioGroup
                legend="Período"
                name="cat-periodo"
                value={radio}
                onChange={setRadio}
                options={[
                  { value: "m1", label: "Manhã 1" },
                  { value: "m2", label: "Manhã 2", description: "em andamento" },
                  { value: "t1", label: "Tarde 1" },
                  { value: "t2", label: "Tarde 2 (desabilitado)", disabled: true },
                ]}
              />
              <RadioGroup legend="Com erro" name="cat-erro" value={null} onChange={() => undefined} error="Escolha uma opção." orientation="horizontal" options={[{ value: "s", label: "Sim" }, { value: "n", label: "Não" }]} />
            </div>
          </Plate>
        </Secao>

        {/* ------------------------------------------------ MENSAGENS */}
        <Secao id="mensagens" titulo="Mensagens" descricao="Badge, alerta e dica. Sempre glifo + texto." ativa={ativa}>
          <Plate>
            <Rotulo>Badge</Rotulo>
            <div className="cat-row">
              <Badge>neutro</Badge>
              <Badge tone="positive">manual</Badge>
              <Badge tone="warning" icon="◆">repete operação</Badge>
              <Badge tone="critical" icon="■">pausado</Badge>
              <Badge tone="positive" variant="outline" icon={<Lock />}>escala confirmada · M2 10:02</Badge>
            </div>
            <Rotulo>Alerta</Rotulo>
            <div className="cat-col">
              <Alert tone="info" live="off">Períodos em andamento e concluídos ficam congelados.</Alert>
              <Alert tone="success" live="off" title="Apontamentos completos">Falta o fechamento físico para gerar a próxima programação.</Alert>
              <Alert tone="warning" live="off" action={<Button size="sm">Processar agora</Button>}>2 alterações aguardando recálculo.</Alert>
              <Alert tone="critical" live="off" title="Capacidade acima de 100%">A demanda da semana passa a capacidade em uma operação. Revise a previsão ou a escala.</Alert>
            </div>
            <Rotulo>Tooltip (abre com foco/hover, fecha com Esc)</Rotulo>
            <div className="cat-row cat-row--tip">
              <Tooltip content="Pausar o produto (vai para o fim da lista)">
                <IconButton label="Pausar Produto A" icon={<Pause />} />
              </Tooltip>
              <Tooltip content="Dica sempre visível no catálogo" open>
                <Button size="sm">Com dica aberta</Button>
              </Tooltip>
            </div>
          </Plate>
        </Secao>

        {/* ------------------------------------------------ ESTADOS */}
        <Secao id="estados" titulo="Estados" descricao="Carregando, vazio, erro e esqueleto." ativa={ativa}>
          <div className="cat-grid3">
            <Plate><LoadingState label="Carregando os postos programados…" /></Plate>
            <Plate><EmptyState icon={<Inbox />} title="Nenhuma previsão nesta semana" description="Crie a previsão para ver o andamento por produto." action={<Button variant="primary" size="sm">Nova previsão</Button>} /></Plate>
            <Plate><ErrorState description="Verifique a conexão e tente de novo. Nada foi alterado." onRetry={() => undefined} /></Plate>
            <Plate>
              <Skeleton width="40%" height={12} />
              <Skeleton height={30} width="60%" />
              <Skeleton lines={3} />
            </Plate>
          </div>
        </Secao>

        {/* ------------------------------------------------ SOBREPOSIÇÕES */}
        <Secao id="sobreposicoes" titulo="Diálogo e gaveta" descricao="<dialog> nativo; foco preso; Esc fecha; foco volta ao botão." ativa={ativa}>
          <Plate>
            <div className="cat-row">
              <Button onClick={() => setDialogo(true)}>Abrir diálogo</Button>
              <Button onClick={() => setGaveta(true)}>Abrir gaveta</Button>
            </div>
          </Plate>
          <Dialog
            open={dialogo}
            onClose={() => setDialogo(false)}
            title="Encerrar produção do Produto A?"
            description="A produção encerrada sai do andamento da semana. Dados sintéticos."
            footer={
              <>
                <Button variant="ghost" onClick={() => setDialogo(false)}>Cancelar</Button>
                <Button variant="primary" onClick={() => setDialogo(false)}>Encerrar produção</Button>
              </>
            }
          >
            <Input label="Motivo" name="motivo" autoComplete="off" placeholder="Ex.: meta atingida…" />
          </Dialog>
          <Drawer open={gaveta} onClose={() => setGaveta(false)} title="Máquina 03" description="Resumo do período M3 (sintético)." footer={<Button onClick={() => setGaveta(false)}>Fechar</Button>}>
            <MetricGroup variant="bare" label="Resumo">
              <Metric label="Apontado" value={1200} unit="un." size="sm" />
              <Metric label="Lançamentos" value={2} size="sm" />
            </MetricGroup>
            <ProcessFlow steps={[{ id: "1", label: "Operação 1", resource: "Máquina 03" }, { id: "2", label: "Operação 2", resource: "Máquina 05", current: true }]} />
          </Drawer>
        </Secao>

        {/* ------------------------------------------------ ABAS */}
        <Secao id="abas" titulo="Abas" descricao="WAI-ARIA: ←/→, Home/End; aba desabilitada é pulada." ativa={ativa}>
          <Plate>
            <Tabs
              label="Detalhe do produto"
              value={aba}
              onChange={setAba}
              items={[
                { id: "resumo", label: "Resumo", content: <p>Conteúdo da aba Resumo.</p> },
                { id: "roteiro", label: "Roteiro", badge: 4, content: <p>Conteúdo da aba Roteiro.</p> },
                { id: "historico", label: "Histórico", content: <p>Conteúdo da aba Histórico.</p> },
                { id: "bloqueada", label: "Sem permissão", disabled: true, content: null },
              ]}
            />
            <Tabs
              label="Dia"
              variant="segmented"
              defaultValue="qua"
              items={["seg", "ter", "qua", "qui", "sex"].map((d) => ({ id: d, label: d === "qua" ? `${d} · hoje` : d, content: <p className="cat-rot">Dia {d} selecionado.</p> }))}
            />
          </Plate>
        </Secao>

        {/* ------------------------------------------------ CABEÇALHOS */}
        <Secao id="cabecalhos" titulo="Cabeçalhos" ativa={ativa}>
          <PageHeader
            breadcrumb={["Planejamento industrial", "Semana"]}
            title="Previsão semanal"
            extra={<WeekSelector label="Semana de 07/12 a 13/12" onPrevious={() => undefined} onNext={() => undefined} />}
            subtitle="Atualizada em 07/12 10:02 (sintético)."
            actions={
              <>
                <Badge tone="positive" variant="outline" icon={<Lock />}>escala confirmada</Badge>
                <Button icon={<Download />}>Exportar PDF</Button>
                <Button variant="primary">Nova previsão</Button>
              </>
            }
          />
          <Plate>
            <SectionHeader title="Atenções" description="Ocorrências que pedem decisão." count="3 críticas" countTone="critical" action={<Button size="sm" variant="ghost">Ver todas</Button>} />
            <SectionHeader title="Título de seção bem longo para verificar a quebra quando o espaço disponível acaba no tablet" level={3} count="12" />
          </Plate>
        </Secao>

        {/* ------------------------------------------------ TABELA */}
        <Secao id="tabela" titulo="Tabela" descricao="Colunas declarativas; ordenação controlada (quem ordena é o catálogo); N/A ≠ 0; encerrada hachurada." ativa={ativa}>
          <Plate>
            <DataTable
              caption="Andamento por produto (sintético)"
              showCaption
              columns={colunas}
              rows={linhasOrdenadas}
              getRowKey={(l) => l.id}
              sort={ordem}
              onSortChange={setOrdem}
              density={densidade}
              rowState={(l) => (l.estado === "closed" ? "closed" : l.estado === "paused" ? "flagged" : undefined)}
            />
          </Plate>
          <div className="cat-grid3">
            <Plate><DataTable caption="Carregando" columns={colunas.slice(0, 3)} rows={[]} getRowKey={(l) => l.id} status="loading" loadingLabel="Carregando a previsão…" /></Plate>
            <Plate><DataTable caption="Vazia" columns={colunas.slice(0, 3)} rows={[]} getRowKey={(l) => l.id} emptyTitle="Nenhum produto na semana" emptyDescription="Adicione itens à previsão." /></Plate>
            <Plate><DataTable caption="Erro" columns={colunas.slice(0, 3)} rows={[]} getRowKey={(l) => l.id} status="error" errorDescription="Tente novamente em instantes." onRetry={() => undefined} /></Plate>
          </div>
        </Secao>

        {/* ------------------------------------------------ MÉTRICAS */}
        <Secao id="metricas" titulo="Métricas" descricao="null → N/A (nunca 0). Valor 0 é mostrado como 0. Modo privado não coloca o valor no DOM." ativa={ativa}>
          <MetricGroup label="Resumo da semana">
            <Metric label="Previsto" value={215101} unit="pç" sub="5 produtos" />
            <Metric label="Apontado" value={171653} unit="pç" tone="positive" sub="79,8% do previsto" />
            <Metric label="Falta" value={43448} unit="pç" tone="warning" glyph="◆" />
            <Metric label="Sem apontamento" value={0} unit="pç" sub="zero real" />
            <Metric label="OEE" value={null} unavailableReason="Indicador indisponível para produto com rotas alternativas." />
          </MetricGroup>
          <div className="cat-grid3">
            <Plate>
              <FinancialMetric label="Faturamento previsto" value={brl.format(1234567.89)} private={privado} sub="use o botão de olho no topo" />
            </Plate>
            <Plate>
              <FinancialMetric label="Sempre privado" value={brl.format(98765.43)} private />
            </Plate>
            <Plate>
              <FinancialMetric label="Margem negativa" value={brl.format(-5)} tone="critical" glyph="▼" private={privado} />
            </Plate>
          </div>
          <Plate>
            <div className="cat-row cat-row--end">
              <Metric label="sm" value={1200} size="sm" />
              <Metric label="md" value={1200} />
              <Metric label="lg" value={1200} size="lg" />
              <Metric label="hero" value="87,3%" size="hero" />
            </div>
          </Plate>
        </Secao>

        {/* ------------------------------------------------ CONSOLE */}
        <Secao id="console" titulo="Console de instrumentos" descricao="Painel grafite só onde há estado ao vivo." ativa={ativa}>
          <InstrumentConsole label="Indicadores da semana" columns="minmax(220px,1.1fr) repeat(3,minmax(150px,.8fr)) minmax(280px,1.6fr)">
            <Metric label="OEE da semana" value="72,4%" size="hero">
              <CapacityMeter onConsole percent={72.4} label="OEE da semana" showValue={false} showScale />
            </Metric>
            <Metric label="Disponibilidade" value="91,0%">
              <CapacityMeter onConsole percent={91} label="Disponibilidade" showValue={false} />
            </Metric>
            <Metric label="Performance" value="104,2%" sub="acima da referência">
              <CapacityMeter onConsole percent={104.2} overflow="aboveReference" label="Performance" showValue={false} />
            </Metric>
            <Metric label="Qualidade" value={null} unavailableReason="Sem inspeção registrada." />
            <div className="cat-col">
              <SectionHeader title="Agora" level={3} count="2 paradas" countTone="critical" />
              <OperationalStatus kind="machine-stopped" detail="Máquina 05 · Manutenção · 42 min" />
              <OperationalStatus kind="machine-stopped" detail="Máquina 09 · Setup · 08 min" />
              <SeverityIndicator severity="warning" label="1 atenção" />
            </div>
          </InstrumentConsole>
        </Secao>

        {/* ------------------------------------------------ RÉGUAS */}
        <Secao id="reguas" titulo="Réguas e andamento" descricao="Acima de 100% tem três significados distintos (prop overflow). O número nunca é cortado." ativa={ativa}>
          <div className="cat-grid3">
            <Plate>
              <Rotulo>Capacidade (overload)</Rotulo>
              <CapacityMeter percent={62} label="Operação 1" overflow="overload" showScale />
              <CapacityMeter percent={100} label="Operação 2" overflow="overload" tone="warning" />
              <CapacityMeter percent={112.5} label="Operação 3" overflow="overload" tone="critical" />
              <CapacityMeter percent={999} label="Operação 4" overflow="overload" tone="critical" />
            </Plate>
            <Plate>
              <Rotulo>Produção acima do previsto (aboveForecast)</Rotulo>
              <CapacityMeter percent={0} label="Produto A" overflow="aboveForecast" />
              <CapacityMeter percent={110} label="Produto B" overflow="aboveForecast" tone="positive" />
              <CapacityMeter percent={307} label="Produto C" overflow="aboveForecast" tone="positive" />
              <Rotulo>Performance acima da referência (aboveReference)</Rotulo>
              <CapacityMeter percent={118} label="Máquina 01" overflow="aboveReference" />
            </Plate>
            <Plate>
              <Rotulo>Indisponível (N/A) × zero</Rotulo>
              <CapacityMeter percent={null} label="Produto com rotas" />
              <CapacityMeter percent={0} label="Produto sem produção" />
              <Rotulo>Negativo (mostrado, trilho vazio)</Rotulo>
              <CapacityMeter percent={-5} label="Ajuste" />
            </Plate>
          </div>
          <div className="cat-grid3">
            <Plate><ProductionProgress label="Produto A" percent={73.1} producedText={nf.format(78953)} targetText={nf.format(108000)} /></Plate>
            <Plate><ProductionProgress label="Produto B" percent={110} tone="positive" producedText={nf.format(36300)} targetText={nf.format(33000)} /></Plate>
            <Plate><ProductionProgress label="Produto C" percent={0} state="paused" producedText="0" targetText={nf.format(2000)} /></Plate>
            <Plate><ProductionProgress label="Produto E" percent={100} state="closed" producedText={nf.format(56400)} targetText={nf.format(56400)} /></Plate>
            <Plate><ProductionProgress label="Produto D (rotas)" percent={null} producedText={undefined} targetText={nf.format(500)} note="Sem estimativa para produto com rotas alternativas." /></Plate>
          </div>
        </Secao>

        {/* ------------------------------------------------ STATUS */}
        <Secao id="status" titulo="Estados operacionais" descricao="Cada estado tem glifo e texto próprios." ativa={ativa}>
          <Plate>
            <Rotulo>Texto</Rotulo>
            <div className="cat-row">
              {(["machine-stopped", "machine-idle", "machine-reported", "machine-pending", "production-running", "production-paused", "production-closed", "indicator-unavailable"] as const).map((k) => (
                <OperationalStatus key={k} kind={k} />
              ))}
            </div>
            <Rotulo>Etiqueta</Rotulo>
            <div className="cat-row">
              {(["machine-stopped", "machine-idle", "machine-reported", "machine-pending", "production-paused", "production-closed"] as const).map((k) => (
                <OperationalStatus key={k} kind={k} variant="badge" />
              ))}
            </div>
            <Rotulo>Severidade</Rotulo>
            <div className="cat-row">
              <SeverityIndicator severity="critical" />
              <SeverityIndicator severity="warning" />
              <SeverityIndicator severity="info" />
            </div>
          </Plate>
        </Secao>

        {/* ------------------------------------------------ MÁQUINAS */}
        <Secao id="maquinas" titulo="Máquinas (Apontamento)" descricao="Pendente, apontada, sem produção e parada (a parada se sobrepõe ao estado)." ativa={ativa}>
          <div className="cat-tiles">
            <MachineTile name="Máquina 01" state="pending" onSelect={() => setSelecionado("Máquina 01")} />
            <MachineTile name="Máquina 02" state="reported" productText="Produto A" quantityText={nf.format(1200)} detailText="2 lançamentos" onSelect={() => setSelecionado("Máquina 02")} />
            <MachineTile name="Máquina 03" state="idle" detailText="Falta de material" onSelect={() => setSelecionado("Máquina 03")} />
            <MachineTile name="Máquina 04" state="pending" stop={{ reasonText: "Manutenção", durationText: "42 min", onAction: () => setSelecionado("parada Máquina 04"), actionLabel: "Encerrar parada" }} onSelect={() => setSelecionado("Máquina 04")} />
            <MachineTile name="Máquina 05 com nome bem longo" state="reported" productText="Produto C — variação longa" quantityText={nf.format(1234567)} stop={{ reasonText: "Setup", durationText: "08 min" }} />
            <MachineTile name="Máquina 06" state="idle" />
          </div>
          <p className="cat-rot" aria-live="polite">{selecionado ? `Selecionado: ${selecionado}` : "Toque um tile para simular a seleção."}</p>
        </Secao>

        {/* ------------------------------------------------ FLUXO */}
        <Secao id="fluxo" titulo="Processo e rotas" descricao="Roteiro numerado; rotas alternativas com etapas comuns marcadas." ativa={ativa}>
          <div className="cat-2">
            <Plate>
              <SectionHeader title="Produto A — roteiro" level={3} />
              <ProcessFlow
                valueHeaders={["M1", "M2", "M3"]}
                steps={[
                  { id: "1", label: "Operação 1", resource: "Máquina 01, Máquina 02", values: ["1.200", "1.150", "1.180"] },
                  { id: "2", label: "Operação 2", resource: "Máquina 03", values: ["900", "880", "0"], current: true },
                  { id: "3", label: "Operação 3 com nome longo", resource: "Máquina 04, Máquina 05, Máquina 06", values: ["N/A", "—", "1.234.567"] },
                ]}
              />
            </Plate>
            <Plate>
              <SectionHeader title="Produto B — rotas alternativas" level={3} />
              <RouteFlow
                sharedBefore={[{ id: "s1", label: "Operação 1", resource: "Máquina 01" }]}
                routes={[
                  { id: "r1", name: "ROTA 1 — Convencional", description: "Saída: Operação 4", note: "33,8% do plano", steps: [{ id: "a", label: "Operação 2", resource: "Máquina 02" }, { id: "b", label: "Operação 3", resource: "Máquina 03" }] },
                  { id: "r2", name: "ROTA 2 — Automática", description: "Saída: Operação 4", note: "66,2% do plano", highlighted: true, steps: [{ id: "c", label: "Operação 2A", resource: "Máquina 08" }] },
                ]}
                sharedAfter={[{ id: "s2", label: "Operação 4", resource: "Máquina 09" }]}
              />
            </Plate>
          </div>
        </Secao>

        {/* ------------------------------------------------ SELETORES */}
        <Secao id="seletores" titulo="Período e semana" ativa={ativa}>
          <Plate>
            <PeriodSelector label="Período" options={PERIODOS.map((p) => ({ ...p, disabled: p.id === "T3" }))} value={periodo} onChange={setPeriodo} />
            <div className="cat-row">
              <WeekSelector label={`Semana ${semana >= 0 ? "+" : ""}${semana} (sintética)`} onPrevious={() => setSemana((s) => s - 1)} onNext={() => setSemana((s) => s + 1)} nextDisabled={semana >= 2} />
              <WeekSelector label="Sem navegação" />
            </div>
          </Plate>
        </Secao>

        {/* ------------------------------------------------ ESCALA */}
        <Secao id="escala" titulo="Grade de escala" descricao="Passado esmaecido, atual com marca verde, futuro clicável, estimado não liberado hachurado." ativa={ativa}>
          <SchedulingGrid
            caption="Escala sintética por pessoa e período"
            rowHeader="Funcionário"
            rowHeaderSub={`${PESSOAS.length} na equipe`}
            rows={PESSOAS}
            columns={PERIODOS}
            getCell={celula}
            onCellSelect={(r, c) => setSelecionado(`${r} em ${c}`)}
            maxHeight="460px"
          />
          <p className="cat-rot" aria-live="polite">{selecionado ? `Selecionado: ${selecionado}` : "Clique numa célula futura."}</p>
        </Secao>

        {/* ------------------------------------------------ EXTREMOS */}
        <Secao id="extremos" titulo="Valores extremos e textos longos" ativa={ativa}>
          <MetricGroup label="Extremos">
            <Metric label="Grande" value={1234567} unit="pç" />
            <Metric label="Zero" value={0} />
            <Metric label="Negativo" value={-5} tone="critical" glyph="▼" />
            <Metric label="Percentual extremo" value="999%" tone="critical" glyph="▲" />
            <Metric label="Indisponível" value={null} />
            <Metric label="Rótulo muito longo de indicador que precisa quebrar sem empurrar as colunas vizinhas" value={42} />
          </MetricGroup>
          <Plate>
            <CapacityMeter percent={999} label="Extremo" overflow="overload" tone="critical" showScale />
            <Alert tone="critical" live="off" title="Mensagem longa">
              {"Texto muito longo ".repeat(18)}
            </Alert>
          </Plate>
        </Secao>
      </main>
    </PrecisionRoot>
  );
}

"use client";

import type { ReactNode } from "react";
import {
  calcularFuncionariosTotalSemana, calcularMaquinasDaEtapa, encontrarSelecoesInvalidas,
} from "@/features/capacidade/calculations";
import { toNumber } from "@/lib/format";
import { viabilidadeItemComRotas } from "@/features/produto-canonico/capacidadeRotas";
import type { ModeloCanonico } from "@/features/produto-canonico/tipos";
import type { GuardaProdutos } from "@/features/produto-canonico/guardaDb";
import { produtosSelecionaveisPrevisao } from "@/features/produto-canonico/guard";
import { agruparEtapasPorRota } from "@/features/produto-canonico/etapasPorRota";
import type { Produto, Maquina, Previsao, PrevisaoItem, PeriodoComDuracao } from "@/types/domain";
import type { AnaliseCapacidadeSemanal } from "@/features/capacidade/types";
import { ehIndisponivel, type Indisponivel } from "@/features/produto-canonico/indicadores";
import IndicadorIndisponivel from "@/features/produto-canonico/components/IndicadorIndisponivel";
import ImagemProduto from "@/features/produtos/components/ImagemProduto";
import { fixoBR } from "@/features/capacidade/apresentacao"; // Fase 9 (G2): mesmo toFixed, vírgula pt-BR

export interface PrevItemFormState {
  produtoId: string;
  quantidade: string;
  maquinasPorEtapa: Record<string, string[]>;
}

export interface ItensPrevistosProps {
  loading: boolean;
  produtos: Produto[];
  maquinas: Maquina[];
  periodosComDuracao: PeriodoComDuracao[];
  horasPorMaquinaSemana: number;
  semana: Previsao;
  showForm: boolean;
  setShowForm: (v: boolean) => void;
  editingId: string | null;
  form: PrevItemFormState;
  onSelecionarProduto: (produtoId: string) => void;
  onQuantidadeChange: (v: string) => void;
  onToggleMaquina: (etapaId: string, maquinaId: string) => void;
  onSubmit: () => void;
  salvando: boolean;
  onCancelar: () => void;
  onEditar: (it: PrevisaoItem) => void;
  onExcluir: (id: string) => void;
  /** encerra o produto na semana (guarda a meta original e zera a demanda restante); ausente = ação indisponível */
  onEncerrar?: (it: PrevisaoItem) => void;
  /** `Indisponivel` = semana com produto de rotas alternativas (gargalos/uso por máquina não calculados) */
  analise: AnaliseCapacidadeSemanal | Indisponivel;
  valorPrevistoSemana: number;
  // funcionários marcados como produtivos NESTA semana (não o total de ativos)
  equipeProdutivaCount: number;
  formatBRL: (v: number) => string;
  /** produtos únicos com rotas (vazio/ausente = comportamento anterior, idêntico) */
  modelosCanonicos?: ModeloCanonico[];
  /** canônicos/legados/cutover: o seletor de produto da semana mostra só o espaço certo (semana >= cutover: o canônico; antes: os legados). Ausente = lista de hoje */
  guardaProdutos?: GuardaProdutos;
  /** foto de cada produto (produtoId -> URL assinada); ausente = sem fotos (quadro neutro) */
  fotos?: Record<string, string>;
  /**
   * Precision UI (tabela integrada, 04/12) — SÓ APRESENTAÇÃO. Ausente = a lista de sempre (mesmo HTML). Presente: a LISTA de itens
   * (quando há itens) é desenhada por quem chamou, com as partes que ESTE componente monta para cada item (`partesDe`): os mesmos
   * cálculos, textos, avisos e botões/callbacks. Formulário, carregando, vazio e rodapé continuam aqui, sem mudança.
   */
  renderLista?: (itens: PrevisaoItem[], partesDe: (it: PrevisaoItem) => PartesItemPrevisto) => ReactNode;
}

/** Partes de apresentação de UM item, montadas por ItensPrevistos (nenhum cálculo fora daqui). */
export interface PartesItemPrevisto {
  encerrado: boolean;
  foto: ReactNode;
  /** selo ENCERRADO (só item encerrado) */
  seloEncerrado: ReactNode;
  /** "✓ atinge sozinho" / "faltam N (gargalo)" (só item ativo) */
  selosAtingibilidade: ReactNode;
  /** máquina compartilhada em gargalo; seleção de máquina não mais elegível */
  avisos: ReactNode;
  /** ativo: quantidade × valor, máquinas/funcionários, adicional; encerrado: previsto original, data, motivo */
  detalhes: ReactNode;
  /** valor do item em R$ */
  valor: ReactNode;
  /** encerrar, editar, excluir (só item ativo) */
  acoes: ReactNode;
}

const ESTILO_COM_FOTO = { display: "flex", gap: 12, alignItems: "flex-start", minWidth: 0 } as const;

// "Itens previstos" — formulário (com viabilidade ao vivo, seleção de
// máquina por etapa) + lista dos itens já lançados na semana.
export default function ItensPrevistos({
  loading, produtos, maquinas, periodosComDuracao, horasPorMaquinaSemana, semana,
  showForm, setShowForm, editingId, form, onSelecionarProduto, onQuantidadeChange, onToggleMaquina,
  onSubmit, salvando, onCancelar, onEditar, onExcluir, onEncerrar, analise, valorPrevistoSemana, equipeProdutivaCount, formatBRL, modelosCanonicos = [], guardaProdutos, fotos = {},
  renderLista,
}: ItensPrevistosProps) {
  const produtosAtivos = guardaProdutos && guardaProdutos.canonicos.size > 0
    ? produtosSelecionaveisPrevisao(produtos.filter((p) => p.ativo), guardaProdutos, semana.semanaInicio)
    : produtos.filter((p) => p.ativo);
  const produtoSel = produtos.find((p) => p.id === form.produtoId) || null;
  const roteiroSel = produtoSel?.roteiro || [];
  const modeloSel = produtoSel ? modelosCanonicos.find((m) => m.produtoCanonicoId === produtoSel.id) : undefined;
  const gruposEtapas = agruparEtapasPorRota(roteiroSel, modeloSel);

  const viabAoVivo = form.produtoId && produtoSel && roteiroSel.length > 0
    ? viabilidadeItemComRotas(
        { produtoId: form.produtoId, quantidade: toNumber(form.quantidade), maquinasPorEtapa: form.maquinasPorEtapa },
        produtos, periodosComDuracao, horasPorMaquinaSemana, modelosCanonicos
      )
    : null;

  const horasPessoaDisponiveis = equipeProdutivaCount * horasPorMaquinaSemana;
  const horasPessoaDemandadas = ehIndisponivel(analise) ? 0 : analise.maquinas.reduce((s, m) => s + m.horasNecessarias, 0);
  const pctEquipe = horasPessoaDisponiveis > 0 ? (horasPessoaDemandadas / horasPessoaDisponiveis) * 100 : 0;

  // Partes de apresentação de cada item: o MESMO JSX e os MESMOS cálculos de antes (só separados em pedaços, para a lista
  // padrão abaixo e para a tabela integrada da Precision UI usarem a mesma fonte).
  function partesDe(it: PrevisaoItem): PartesItemPrevisto {
    const foto = <ImagemProduto url={fotos[it.produtoId]} nome={it.produtoNome} tamanho={40} />;
    // PRODUTO ENCERRADO NA SEMANA: linha travada (a demanda restante é 0 e a meta original fica preservada); sem editar, excluir, viabilidade nem alertas
    if (it.encerrado) {
      return {
        encerrado: true,
        foto,
        seloEncerrado: <span className="stx-badge" style={{ background: "rgba(150,150,150,0.18)", color: "var(--text-2)", marginLeft: 8 }}>ENCERRADO</span>,
        selosAtingibilidade: null,
        avisos: null,
        detalhes: (
          <>
            <p className="stx-entry-meta">
              Previsto original: {it.encerrado.quantidadeOriginal.toLocaleString("pt-BR")} × {formatBRL(it.valorUnitario)} · demanda restante: 0
              {it.encerrado.encerradoEm ? ` · encerrado em ${new Date(it.encerrado.encerradoEm).toLocaleDateString("pt-BR")}` : ""}
            </p>
            {it.encerrado.motivo && <p className="stx-entry-meta">{it.encerrado.motivo}</p>}
          </>
        ),
        valor: <span className="stx-entry-value">{formatBRL(it.encerrado.quantidadeOriginal * it.valorUnitario)}</span>,
        acoes: null,
      };
    }
    const viab = viabilidadeItemComRotas(it, produtos, periodosComDuracao, horasPorMaquinaSemana, modelosCanonicos);
    const maquinasDoItem = new Set(Object.values(it.maquinasPorEtapa || {}).flat());
    const gargalosQueAfetam = ehIndisponivel(analise) ? [] : analise.gargalos.filter((g) => maquinasDoItem.has(g.maquinaId));
    const produtoDoItem = produtos.find((p) => p.id === it.produtoId);
    const selecoesInvalidas = produtoDoItem
      ? encontrarSelecoesInvalidas(it.maquinasPorEtapa, produtoDoItem.roteiro || [], maquinas)
      : [];
    return {
      encerrado: false,
      foto,
      seloEncerrado: null,
      selosAtingibilidade: (
        <>
          {viab.atingivel === true && <span className="stx-badge blueprint">✓ atinge sozinho</span>}
          {viab.atingivel === false && (
            <span className="stx-badge" style={{ background: "rgba(217,83,79,0.15)", color: "var(--danger)" }}>
              faltam {it.quantidade - viab.maxPecas} ({viab.gargalo})
            </span>
          )}
        </>
      ),
      avisos: (
        <>
          {gargalosQueAfetam.length > 0 && (
            <p className="stx-entry-aviso-compartilhada">
              ⚠ {gargalosQueAfetam.map((g) => `${g.nome} está em ${g.pct.toFixed(0)}% (compartilhada com outro produto)`).join(" · ")}
            </p>
          )}
          {selecoesInvalidas.length > 0 && (
            <p className="stx-entry-aviso-compartilhada" style={{ color: "var(--warning)" }}>
              ⚠ Máquina selecionada não é mais elegível no roteiro atual de {it.produtoNome} (etapa {selecoesInvalidas.map((s) => s.operacao).join(", ")}) — edite o item pra revisar.
            </p>
          )}
        </>
      ),
      detalhes: (
        <>
          <p className="stx-entry-meta">
            {it.quantidade} × {formatBRL(it.valorUnitario)}
            {viab.funcionariosNecessarios > 0 && ` · usa ${viab.funcionariosNecessarios} máquina${viab.funcionariosNecessarios > 1 ? "s" : ""} → precisa de ${viab.funcionariosNecessarios} funcionário${viab.funcionariosNecessarios > 1 ? "s" : ""}`}
          </p>
          {(it.quantidadeAdicional ?? 0) > 0 && (
            <p className="stx-entry-meta">
              Adicional (camada separada): +{(it.quantidadeAdicional ?? 0).toLocaleString("pt-BR")} · Total programado: {(it.quantidade + (it.quantidadeAdicional ?? 0)).toLocaleString("pt-BR")} — o previsto acima não muda.
            </p>
          )}
        </>
      ),
      valor: <span className="stx-entry-value">{formatBRL(it.quantidade * it.valorUnitario)}</span>,
      acoes: (
        <>
          {onEncerrar && <button className="stx-icon-btn" title="Encerrar este produto na semana: guarda a meta original e para de programar o que falta" onClick={() => onEncerrar(it)}>■</button>}
          <button className="stx-icon-btn" title="Editar" onClick={() => onEditar(it)}>✎</button>
          <button className="stx-icon-btn danger" title="Excluir" onClick={() => onExcluir(it.id)}>✕</button>
        </>
      ),
    };
  }

  return (
    <div className="stx-panel">
      <div className="stx-panel-title-row">
        <p className="stx-panel-title">Itens previstos</p>
      </div>
      <p className="stx-panel-sub">Produto e quantidade que a supervisora passou pra essa semana. Ao escolher o produto, marca quais máquinas de verdade vão rodar essa semana pra ele.</p>

      {produtosAtivos.length === 0 ? (
        <p className="stx-panel-sub">Cadastre produtos na aba &quot;Produtos&quot; antes de lançar itens aqui.</p>
      ) : (
        <>
          {!showForm && (
            <button className="stx-add-btn blueprint" onClick={() => setShowForm(true)}>+ Novo item</button>
          )}
          {showForm && (
            <div className="stx-form">
              <div className="stx-form-full">
                <label className="stx-label">Produto</label>
                <select className="stx-select" value={form.produtoId} onChange={(e) => onSelecionarProduto(e.target.value)}>
                  <option value="">Selecione um produto…</option>
                  {produtosAtivos.map((p) => (
                    <option key={p.id} value={p.id}>{p.precoOculto ? p.nome : `${p.nome} (${formatBRL(p.valorUnitario)})`}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="stx-label">Quantidade</label>
                <input
                  className="stx-input"
                  value={form.quantidade}
                  onChange={(e) => onQuantidadeChange(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && onSubmit()}
                  placeholder="Ex: 10"
                  inputMode="decimal"
                  autoFocus
                />
              </div>

              {form.produtoId && (
                roteiroSel.length === 0 ? (
                  <p className="stx-panel-sub stx-form-full" style={{ margin: 0 }}>Esse produto não tem fluxo de produção cadastrado — não dá pra escolher máquinas nem calcular viabilidade.</p>
                ) : (
                  <div className="stx-custos-builder">
                    <p className="stx-custos-builder-title">Máquinas dessa semana, por etapa</p>
                    {gruposEtapas.map((grupo) => (
                      <div key={grupo.chave} data-grupo-rota={grupo.titulo ?? undefined}>
                        {grupo.titulo && <p className="stx-custos-builder-title" style={{ marginTop: 10 }}>{grupo.titulo}</p>}
                    {grupo.etapas.map((etapa) => {
                      // elegibilidade vem do roteiro do produto (`etapa.maquinasIds`), não
                      // de "toda máquina da mesma operação" — mesma fonte única usada pelo
                      // cálculo de capacidade (`calcularMaquinasDaEtapa`), pra nunca oferecer
                      // aqui uma máquina que o cadastro do produto não autoriza.
                      const idsElegiveis = calcularMaquinasDaEtapa(etapa, maquinas);
                      const maquinasDaOperacao = maquinas.filter(
                        (m) => idsElegiveis.includes(m.id) && !(semana.maquinasIndisponiveis || []).includes(m.id)
                      );
                      const selecionadas = form.maquinasPorEtapa[etapa.id] || [];
                      const nomesInvalidos = selecionadas
                        .filter((id) => !idsElegiveis.includes(id))
                        .map((id) => maquinas.find((m) => m.id === id)?.nome || id);
                      return (
                        <div className="stx-etapa-card" key={etapa.id}>
                          <p className="stx-panel-sub" style={{ margin: "0 0 6px 0", fontWeight: 600, color: "var(--blueprint)" }}>{etapa.operacao}</p>
                          {maquinasDaOperacao.length === 0 ? (
                            <p className="stx-panel-sub" style={{ margin: 0 }}>Nenhuma máquina disponível pra essa operação essa semana (nenhuma elegível no roteiro do produto, ou todas marcadas como indisponíveis).</p>
                          ) : (
                            <div className="stx-etapa-maquinas">
                              {maquinasDaOperacao.map((m) => (
                                <label className="stx-maquina-chip" key={m.id}>
                                  <input
                                    type="checkbox"
                                    checked={selecionadas.includes(m.id)}
                                    onChange={() => onToggleMaquina(etapa.id, m.id)}
                                  />
                                  {m.nome}
                                </label>
                              ))}
                            </div>
                          )}
                          {nomesInvalidos.length > 0 && (
                            <p className="stx-panel-sub" style={{ margin: "6px 0 0 0", color: "var(--warning)" }}>
                              ⚠ Selecionada antes, mas não é mais elegível nesta etapa: {nomesInvalidos.join(", ")}. Mantida no lançamento — desmarque se não fizer mais sentido.
                            </p>
                          )}
                        </div>
                      );
                    })}
                      </div>
                    ))}
                  </div>
                )
              )}

              {form.produtoId && produtoSel && roteiroSel.length > 0 && (
                viabAoVivo && viabAoVivo.funcionariosNecessarios === 0 ? (
                  <p className="stx-panel-sub stx-form-full" style={{ margin: 0 }}>Marca as máquinas acima pra ver quantos funcionários isso exige e quantas peças dá pra fazer.</p>
                ) : viabAoVivo ? (
                  <div className="stx-form-full stx-resumo-ao-vivo" style={{ borderColor: viabAoVivo.atingivel ? "var(--accent)" : "var(--warning)" }}>
                    Com essas máquinas, você vai usar <b>{viabAoVivo.funcionariosNecessarios} funcionário{viabAoVivo.funcionariosNecessarios > 1 ? "s" : ""}</b> e consegue produzir até <b>{viabAoVivo.maxPecas}</b> peças essa semana.
                    {!viabAoVivo.atingivel && toNumber(form.quantidade) > 0 && (
                      <> Isso é menos que a quantidade pedida ({toNumber(form.quantidade)}) — falta capacidade em <b>{viabAoVivo.gargalo}</b>.</>
                    )}
                  </div>
                ) : null
              )}

              <div className="stx-form-actions">
                <button type="button" className="stx-btn-primary" onClick={onSubmit} disabled={salvando}>
                  {salvando ? "Salvando…" : editingId ? "Salvar alterações" : "Adicionar item"}
                </button>
                <button type="button" className="stx-btn-secondary" onClick={onCancelar} disabled={salvando}>Cancelar</button>
              </div>
            </div>
          )}
        </>
      )}

      {loading ? (
        <div className="stx-empty">Carregando…</div>
      ) : semana.itens.length === 0 ? (
        <div className="stx-empty">Nenhum item lançado nessa semana ainda.</div>
      ) : renderLista ? (
        renderLista(semana.itens, partesDe)
      ) : (
        semana.itens.map((it) => {
          const pt = partesDe(it);
          return (
            <div className="stx-entry" key={it.id}>
              <div style={ESTILO_COM_FOTO}>
              {pt.foto}
              <div style={{ minWidth: 0 }}>
                <p className="stx-entry-desc">
                  {it.produtoNome}
                  {pt.seloEncerrado}
                  {pt.selosAtingibilidade}
                </p>
                {pt.avisos}
                {pt.detalhes}
              </div>
              </div>
              <div className="stx-entry-right">
                {pt.valor}
                {pt.acoes}
              </div>
            </div>
          );
        })
      )}
      <p className="stx-custos-total" style={{ marginTop: 10 }}>Previsão da semana: <b>{formatBRL(valorPrevistoSemana)}</b></p>
      {semana.itens.length > 0 && (
        <>
          <p className="stx-custos-total" style={{ marginTop: 4 }}>
            Funcionários necessários pra essa programação: <b>{calcularFuncionariosTotalSemana(semana.itens)}</b> de {equipeProdutivaCount} produtivos na semana
          </p>
          {ehIndisponivel(analise) ? (
            // <div> e não <p>: IndicadorIndisponivel já é um <p> (p dentro de p = erro de hidratação). Mesma classe e margem:
            // posição e altura medidas iguais às do <p> anterior.
            <div className="stx-custos-total" style={{ marginTop: 4 }}><IndicadorIndisponivel titulo="Uso estimado em horas-máquina" /></div>
          ) : equipeProdutivaCount === 0 ? (
            <p className="stx-custos-total" style={{ marginTop: 4, color: "var(--warning)" }}>
              Nenhum funcionário produtivo marcado nesta semana — o uso da equipe em horas não pode ser calculado.
            </p>
          ) : (
            <p className="stx-custos-total" style={{ marginTop: 4 }}>
              <span title="Leitura baseada na carga produtiva e nas máquinas (horas-máquina demandadas × horas disponíveis da equipe). Não é a Cobertura da equipe: ela vem da simulação da Escala e responde se os funcionários terão posto em cada período." style={{ cursor: "help", borderBottom: "1px dotted var(--text-muted)" }}>Uso estimado em horas-máquina</span>: <b style={{ color: "var(--accent)" }}>{fixoBR(pctEquipe, 1)}%</b>
              {" "}<span style={{ fontWeight: 400, color: "var(--text-muted)", fontSize: 12 }}>
                ({fixoBR(horasPessoaDemandadas, 1)}h demandadas de {fixoBR(horasPessoaDisponiveis, 1)}h disponíveis nos {equipeProdutivaCount} funcionários produtivos — para saber se a equipe terá posto em cada período, veja a <b>Cobertura da equipe</b>)
              </span>
            </p>
          )}
        </>
      )}
    </div>
  );
}

"use client";

import type { ReactNode } from "react";
import { Button, Checkbox, IconButton, Input, Select } from "@/components/precision";
import type { Maquina, Periodo } from "@/types/domain";
import type { ProdutoForm as ProdutoFormState, RoteiroEtapaForm } from "@/features/produtos/types";
import { IconeExcluir } from "./LinhaProduto";

export interface ProdutoFormProps {
  form: ProdutoFormState;
  setForm: (form: ProdutoFormState) => void;
  roteiro: RoteiroEtapaForm[];
  operacoes: string[];
  maquinas: Maquina[];
  periodos: Periodo[];
  editingProdutoId: string | null;
  novaOperacaoEtapaId: string | null;
  textoNovaOperacaoEtapa: string;
  setTextoNovaOperacaoEtapa: (v: string) => void;
  onIniciarNovaOperacao: (etapaId: string) => void;
  onConfirmarNovaOperacao: () => void;
  onCancelarNovaOperacao: () => void;
  onTrocarOperacaoEtapa: (etapaId: string, operacao: string) => void;
  onRemoverEtapa: (etapaId: string) => void;
  onAdicionarEtapa: () => void;
  onAtualizarMetaEtapa: (etapaId: string, periodoId: keyof RoteiroEtapaForm["metas"], valor: string) => void;
  onAlternarMaquinaNaEtapa: (etapaId: string, maquinaId: string) => void;
  onSubmit: () => void;
  onCancelar: () => void;
  /** campo "Foto do produto" (opcional; renderizado logo após a prioridade) */
  campoImagem?: ReactNode;
}

// Formulário de criação/edição de produto — nome, referência, valor unitário, prioridade e o roteiro (etapas →
// operação → metas por período → máquinas elegíveis). Fase 4 (Precision UI): só a apresentação mudou — mesmos
// campos, textos, placeholders, valores e callbacks (cada controle chama exatamente o mesmo handler de antes).
export default function ProdutoForm({
  form, setForm, roteiro, operacoes, maquinas, periodos, editingProdutoId,
  novaOperacaoEtapaId, textoNovaOperacaoEtapa, setTextoNovaOperacaoEtapa,
  onIniciarNovaOperacao, onConfirmarNovaOperacao, onCancelarNovaOperacao,
  onTrocarOperacaoEtapa, onRemoverEtapa, onAdicionarEtapa, onAtualizarMetaEtapa, onAlternarMaquinaNaEtapa,
  onSubmit, onCancelar, campoImagem,
}: ProdutoFormProps) {
  return (
    <div className="pxpr-form">
      <p className="pxpr-form__t">{editingProdutoId ? "Editar produto" : "Novo produto"}</p>
      <div className="pxpr-form__g">
        <Input
          className="pxpr-form__nome"
          label="Nome do produto"
          value={form.nome}
          onChange={(e) => setForm({ ...form, nome: e.target.value })}
          placeholder="Ex: Suporte de fixação industrial"
          autoFocus
        />
        <Input
          label="Referência"
          value={form.referencia}
          onChange={(e) => setForm({ ...form, referencia: e.target.value })}
          placeholder="Ex: SF-1024"
        />
        <Input
          label="Valor unitário (R$)"
          value={form.valorUnitario}
          onChange={(e) => setForm({ ...form, valorUnitario: e.target.value })}
          placeholder="0,00"
          inputMode="decimal"
        />
        <Select
          label="Prioridade"
          value={form.prioridade}
          onChange={(e) => setForm({ ...form, prioridade: e.target.value as ProdutoFormState["prioridade"] })}
          options={[{ value: "alta", label: "Alta" }, { value: "media", label: "Média" }, { value: "baixa", label: "Baixa" }]}
          hint="Ainda não afeta os cálculos — fica pronta pra quando formos priorizar entre produtos."
        />
      </div>

      {campoImagem}

      <fieldset className="pxpr-fluxo">
        <legend className="pxpr-fluxo__t">Fluxo de produção (etapas até a peça pronta)</legend>
        {/* Fase 5b: cadastro sem etapas ganha a mesma orientação que a edição já mostra pelo cabeçalho (só texto de ajuda) */}
        {roteiro.length === 0 && <p className="pxpr-fe__vazio pxpr-fluxo__vazio">Nenhuma etapa ainda. Use “+ Adicionar etapa” para montar o fluxo, da primeira operação até a peça pronta.</p>}
        {roteiro.length > 0 && (
          <div className="pxpr-fluxo__hd" aria-hidden="true">
            <span>#</span><span>Etapa / operação</span>
            <span className="pxpr-fluxo__hd-metas"><span className="pxpr-fluxo__hd-rot">Meta de peças por período</span>{periodos.map((p) => <span key={p.id}>{p.nome}</span>)}</span>
            <span />
          </div>
        )}
        <ol className="pxpr-fluxo__lista">
        {roteiro.map((e, i) => {
          const maquinasDaOperacao = maquinas.filter((m) => m.operacao === e.operacao && m.ativo);
          return (
            <li className="pxpr-fe" key={e.id} data-testid="form-etapa">
              <span className="pxpr-fe__n" aria-hidden="true">{i + 1}</span>
              <div className="pxpr-fe__op">
                <Select
                  label={`Operação da etapa ${i + 1}`}
                  hideLabel
                  value={e.operacao}
                  onChange={(ev) => {
                    if (ev.target.value === "__nova__") { onIniciarNovaOperacao(e.id); }
                    else { onTrocarOperacaoEtapa(e.id, ev.target.value); }
                  }}
                  options={[...operacoes.map((op) => ({ value: op, label: op })), { value: "__nova__", label: "+ Criar nova etapa/operação…" }]}
                />
                {novaOperacaoEtapaId === e.id && (
                  <div className="pxpr-fe__nova">
                    <Input
                      label="Nova etapa/operação"
                      hideLabel
                      value={textoNovaOperacaoEtapa}
                      onChange={(ev) => setTextoNovaOperacaoEtapa(ev.target.value)}
                      onKeyDown={(ev) => ev.key === "Enter" && onConfirmarNovaOperacao()}
                      placeholder="Ex: Rosquear, Parafusar…"
                      autoFocus
                    />
                    <IconButton label="Adicionar" icon="✓" onClick={onConfirmarNovaOperacao} className="pxpr-fe__ok" />
                    <IconButton label="Cancelar" icon="✕" onClick={onCancelarNovaOperacao} />
                  </div>
                )}
              </div>

              <div className="pxpr-fe__metas" role="group" aria-label="Meta de peças por período">
                <p className="pxpr-fe__sub">Meta de peças por período</p>
                {periodos.map((p) => (
                  <Input
                    key={p.id}
                    className="pxpr-fe__meta"
                    label={p.nome}
                    value={e.metas[p.id as keyof RoteiroEtapaForm["metas"]]}
                    onChange={(ev) => onAtualizarMetaEtapa(e.id, p.id as keyof RoteiroEtapaForm["metas"], ev.target.value)}
                    placeholder="0"
                    inputMode="decimal"
                  />
                ))}
              </div>

              <IconButton label="Remover etapa" icon={<IconeExcluir />} tone="danger" onClick={() => onRemoverEtapa(e.id)} className="pxpr-fe__rm" />

              <div className="pxpr-fe__maqs">
                <p className="pxpr-fe__sub">Máquinas disponíveis pra essa etapa</p>
                {maquinasDaOperacao.length === 0 ? (
                  <p className="pxpr-fe__vazio">
                    Nenhuma máquina cadastrada pra &quot;{e.operacao}&quot; ainda — cadastre na aba Máquinas.
                  </p>
                ) : (
                  <div className="pxpr-fe__chips">
                    {maquinasDaOperacao.map((m) => (
                      <Checkbox
                        key={m.id}
                        className="pxpr-chip"
                        label={m.nome}
                        checked={e.maquinasIds.includes(m.id)}
                        onChange={() => onAlternarMaquinaNaEtapa(e.id, m.id)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </li>
          );
        })}
        </ol>
        <Button className="pxpr-fluxo__add" onClick={onAdicionarEtapa}>+ Adicionar etapa</Button>
      </fieldset>

      <div className="pxpr-form__a">
        <Button variant="primary" onClick={onSubmit}>
          {editingProdutoId ? "Salvar alterações" : "Adicionar produto"}
        </Button>
        <Button onClick={onCancelar}>Cancelar</Button>
      </div>
    </div>
  );
}

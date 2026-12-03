"use client";

import { useState } from "react";
import { Button, Dialog } from "@/components/precision";

// Precision UI (Fase 6) — SÓ apresentação: os dois modais passam a usar o Dialog do design system (foco preso, Esc, véu).
// Mesmos campos, rótulos, opções, regras de habilitação (motivo ≥ 3, sem bypass do revezamento) e chamadas.

export function TrocaModal({
  titulo, opcoes, onConfirmar, onFechar, salvando, erro,
}: {
  titulo: string;
  opcoes: { id: string; rotulo: string; bloqueio?: string }[]; // bloqueio: troca proibida pelo revezamento (sem exceção, sem bypass)
  onConfirmar: (outroId: string, motivo: string) => void;
  onFechar: () => void;
  salvando: boolean;
  erro: string | null;
}) {
  const [outro, setOutro] = useState("");
  const [motivo, setMotivo] = useState("");
  const motivoValido = motivo.trim().length >= 3;
  return (
    <Dialog open size="md" title="Trocar funcionários" description={titulo} onClose={!salvando ? onFechar : () => undefined} closeOnBackdrop={!salvando}
      footer={<>
        <Button onClick={onFechar} disabled={salvando}>Cancelar</Button>
        <Button variant="primary" disabled={!outro || !motivoValido || salvando} onClick={() => onConfirmar(outro, motivo.trim())}>{salvando ? "Salvando…" : "Trocar"}</Button>
      </>}>
      <div className="pxesc-modal">
        <div className="pxesc-campo">
          <label htmlFor="esc-troca-outro">Trocar com</label>
          <select id="esc-troca-outro" className="px-select" value={outro} onChange={(e) => setOutro(e.target.value)}>
            <option value="">Selecione…</option>
            {opcoes.map((o) => <option key={o.id} value={o.id} disabled={Boolean(o.bloqueio)}>{o.rotulo}{o.bloqueio ? " — não permitido (repetiria a operação)" : ""}</option>)}
          </select>
        </div>
        {opcoes.some((o) => o.bloqueio) && <p className="pxesc-modal__nota pxesc-modal__nota--regra">Trocas que fariam alguém repetir a mesma operação (em períodos consecutivos ou, no revezamento por bloco, na mesma manhã/tarde — e, com a ponte ligada, de M3 para T1) não são permitidas — não há exceção.</p>}
        <div className="pxesc-campo">
          <label htmlFor="esc-troca-motivo">Motivo da troca (obrigatório)</label>
          <input id="esc-troca-motivo" className="px-input" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: pedido do supervisor, treinamento…" maxLength={200} />
        </div>
        <p className="pxesc-modal__nota">A troca vale só para este período. Um recálculo futuro (ausência, indisponibilidade, mudança na Previsão) pode reorganizar a escala.</p>
        {erro && <div className="pxesc-modal__erro" role="alert">{erro}</div>}
      </div>
    </Dialog>
  );
}

export const MOTIVOS_INDISPONIBILIDADE: { valor: string; rotulo: string }[] = [
  { valor: "setup", rotulo: "Setup" },
  { valor: "manutencao", rotulo: "Manutenção" },
  { valor: "falta_material", rotulo: "Falta de material" },
  { valor: "problema_operacional", rotulo: "Problema operacional" },
  { valor: "outros", rotulo: "Outros" },
];

export function BloquearModal({
  maquinaNome, onConfirmar, onFechar, salvando, erro,
}: {
  maquinaNome: string;
  onConfirmar: (motivo: string, observacao: string) => void;
  onFechar: () => void;
  salvando: boolean;
  erro: string | null;
}) {
  const [motivo, setMotivo] = useState("manutencao");
  const [obs, setObs] = useState("");
  return (
    <Dialog open size="md" title="Tornar indisponível" onClose={!salvando ? onFechar : () => undefined} closeOnBackdrop={!salvando}
      footer={<>
        <Button onClick={onFechar} disabled={salvando}>Cancelar</Button>
        <Button variant="primary" disabled={salvando} onClick={() => onConfirmar(motivo, obs)}>{salvando ? "Salvando…" : "Tornar indisponível"}</Button>
      </>}>
      <div className="pxesc-modal">
        <p className="pxesc-modal__nota">{maquinaNome} fica indisponível a partir de agora, até alguém liberar manualmente. Os períodos futuros serão recalculados; o período em andamento não muda.</p>
        <div className="pxesc-campo">
          <label htmlFor="esc-bloq-motivo">Motivo</label>
          <select id="esc-bloq-motivo" className="px-select" value={motivo} onChange={(e) => setMotivo(e.target.value)}>
            {MOTIVOS_INDISPONIBILIDADE.map((m) => <option key={m.valor} value={m.valor}>{m.rotulo}</option>)}
          </select>
        </div>
        <div className="pxesc-campo">
          <label htmlFor="esc-bloq-obs">Observação (opcional)</label>
          <input id="esc-bloq-obs" className="px-input" value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Detalhe do problema…" />
        </div>
        {erro && <div className="pxesc-modal__erro" role="alert">{erro}</div>}
      </div>
    </Dialog>
  );
}

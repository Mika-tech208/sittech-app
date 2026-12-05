"use client";

// Fase 9 (G1) — confirmação de ação destrutiva. SÓ apresentação: reaproveita o Dialog/Button/Alert do
// Precision UI (o mesmo padrão dos modais da Escala). Não decide nada e não grava nada por conta própria:
// quem chama passa a MESMA função que o botão chamava antes (excluir continua excluindo).
// - O foco inicial vai para "Cancelar" (1º botão do rodapé): Enter sem querer não exclui.
// - Cancelar, Esc ou clicar no véu: não chama nada.
// - Confirmar: chama `onConfirmar` UMA vez (o botão trava enquanto roda; duplo clique não grava duas vezes).
// - Se `onConfirmar` devolver `false` ou lançar erro: o diálogo continua aberto e mostra `mensagemFalha`
//   (o motivo que a própria tela já mostrava). Nunca diz que excluiu quando não excluiu.
import { useRef, useState, type ReactNode } from "react";
import { Alert, Button, Dialog } from "@/components/precision";

export interface ConfirmarAcaoProps {
  /** Título curto com o nome do registro (ex.: "Excluir o produto Luva 1/2"?"). */
  titulo: ReactNode;
  /** O que acontece ao confirmar (consequência). */
  consequencia: ReactNode;
  /** Texto do botão de confirmar (ex.: "Excluir produto"). */
  rotuloConfirmar: string;
  /** A mesma ação de antes. `false` (ou erro) = não concluiu. */
  onConfirmar: () => Promise<boolean | void> | boolean | void;
  onFechar: () => void;
  /** Mensagem mostrada se a ação não concluir (de preferência a mensagem que a tela já tem). */
  mensagemFalha?: ReactNode;
}

export function ConfirmarAcao({ titulo, consequencia, rotuloConfirmar, onConfirmar, onFechar, mensagemFalha }: ConfirmarAcaoProps) {
  const [executando, setExecutando] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const emAndamento = useRef(false);

  async function confirmar() {
    if (emAndamento.current) return; // trava síncrona: o 2º clique do duplo clique não chama de novo
    emAndamento.current = true;
    setExecutando(true);
    setFalhou(false);
    let ok = false;
    try {
      ok = (await onConfirmar()) !== false;
    } catch {
      ok = false;
    }
    emAndamento.current = false;
    setExecutando(false);
    if (ok) onFechar();
    else setFalhou(true);
  }

  const fechar = () => {
    if (!emAndamento.current) onFechar();
  };

  return (
    <Dialog
      open
      size="sm"
      title={titulo}
      onClose={fechar}
      closeOnBackdrop={!executando}
      footer={
        <>
          <Button variant="secondary" onClick={fechar} disabled={executando}>Cancelar</Button>
          <Button variant="danger" onClick={confirmar} loading={executando} loadingLabel="Excluindo…" data-f9-confirmar="">{rotuloConfirmar}</Button>
        </>
      }
    >
      <div className="px-confirmar" style={{ display: "grid", gap: 12 }}>
        <p className="px-confirmar__texto" style={{ margin: 0 }}>{consequencia}</p>
        {falhou ? (
          <Alert tone="critical" live="assertive">
            {mensagemFalha || "Não foi possível concluir. Nada foi alterado."}
          </Alert>
        ) : null}
      </div>
    </Dialog>
  );
}

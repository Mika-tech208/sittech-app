"use client";

// Sittech Intelligence V1 — gatilho global, redesign "Estúdio" (ver
// design_handoff_sittech_estudio §4B: pill com anel+ponto pulsante, rótulo
// "Intelligence" e chip "⌘K"). O atalho de teclado é real (não só
// decorativo) — abre/fecha o painel de qualquer tela, mas só quando o
// usuário tem a permissão mínima (mesmo gate do botão). Continua dono da
// instância do painel: TopBarActions só monta este componente.
//
// Precision UI (Fase 3, navegação global): `variante="topo"` desenha o botão no
// estilo da barra superior grafite e `alvoBotao` o encaixa (por portal) na barra.
// O painel, o atalho Ctrl/⌘+K e a permissão continuam exatamente os mesmos; o
// painel segue montado onde estava (fora do escopo visual do design system).

import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { temPermissao } from "@/lib/permissoes";
import IntelligencePanel from "@/features/intelligence/components/IntelligencePanel";
import { useIntelligencePanel } from "@/features/intelligence/useIntelligencePanel";

export interface IntelligenceTriggerProps {
  usuarioLogado: { papel: "admin" | "usuario"; permissoes?: string[] } | null;
  variante?: "padrao" | "topo";
  /** só com variante "topo": elemento da barra superior onde o botão é encaixado (null = ainda não montado) */
  alvoBotao?: HTMLElement | null;
}

const semAssinatura = () => () => {};
const atalhoDoSistema = () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K");

export default function IntelligenceTrigger({ usuarioLogado, variante = "padrao", alvoBotao }: IntelligenceTriggerProps) {
  const controller = useIntelligencePanel();
  const permitido = temPermissao(usuarioLogado, "producao_real_historico");
  const atalho = useSyncExternalStore(semAssinatura, atalhoDoSistema, () => "Ctrl K");

  useEffect(() => {
    if (!permitido) return;
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        controller.toggle();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permitido]);

  if (!permitido) return null;

  if (variante === "topo") {
    const botao = (
      <button
        type="button" className="pxn-intel" onClick={controller.toggle} aria-haspopup="dialog" aria-expanded={controller.aberta}
        aria-label="Sittech Intelligence" aria-keyshortcuts="Control+K Meta+K" title={`Sittech Intelligence (${atalho})`}
      >
        <span className="pxn-intel-anel" aria-hidden="true"><span className="pxn-intel-ponto" /></span>
        <span className="pxn-intel-rotulo">Sittech Intelligence</span>
        <kbd className="pxn-intel-kbd">{atalho}</kbd>
      </button>
    );
    return (
      <>
        {alvoBotao ? createPortal(botao, alvoBotao) : null}
        <IntelligencePanel controller={controller} />
      </>
    );
  }

  return (
    <>
      <button type="button" className="stx-intel-trigger" onClick={controller.toggle} aria-haspopup="dialog" aria-expanded={controller.aberta}>
        <span className="stx-intel-trigger-ring"><span className="stx-intel-trigger-dot" /></span>
        <span className="stx-intel-trigger-label">Intelligence</span>
        <span className="stx-intel-trigger-kbd">⌘K</span>
      </button>
      <IntelligencePanel controller={controller} />
    </>
  );
}

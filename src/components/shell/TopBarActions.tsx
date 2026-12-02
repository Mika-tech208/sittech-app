"use client";

import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import IntelligenceTrigger from "@/features/intelligence/components/IntelligenceTrigger";
import { PrecisionRoot } from "@/components/precision";
import { archivo } from "@/components/precision/fonts";
import { useSlotTopo } from "@/components/shell/navegacao/slotTopo";
import { itemAtual, trilhaDe } from "@/components/shell/navegacao/mapa";

export interface TopBarActionsProps {
  modoPrivado: boolean;
  onToggleModoPrivado: () => void;
  tema: "dark" | "light";
  /** Mantido por compatibilidade com as páginas; o botão de tema agora vive na barra superior (mesmo store de src/lib/tema.ts). */
  onToggleTema: () => void;
  usuarioLogado?: { papel: "admin" | "usuario"; permissoes?: string[] } | null;
  // Mesma chave já passada pro Sidebar (abaAtiva) — usada só pra resolver a
  // trilha "Contexto / Grupo / Página". Não dispara nenhuma busca de dado novo.
  abaAtiva: string;
  /** Mantido por compatibilidade; a barra superior tem o próprio botão de menu (gaveta) em tablet e smartphone. */
  onAbrirMenu?: () => void;
}

// Precision UI — Fase 3 (navegação global). A barra superior grafite é desenhada
// pelo Sidebar (que recebe usuário, conta, meta e gaveta); este componente, que
// recebe o estado de "ocultar valores" e o usuário da Intelligence, encaixa
// esses dois controles na barra (portal) e mostra a trilha da página no topo
// do conteúdo. Nenhuma página precisou mudar: as props são as mesmas de antes.
export default function TopBarActions({ modoPrivado, onToggleModoPrivado, tema, usuarioLogado, abaAtiva }: TopBarActionsProps) {
  const slot = useSlotTopo();
  const pathname = usePathname();
  const trilha = trilhaDe(itemAtual(pathname, abaAtiva));

  return (
    <>
      <PrecisionRoot theme={tema} fontClassName={archivo.variable} className="pxn-trilha-raiz">
        <nav className="pxn-trilha" aria-label="Você está em">
          <ol>
            {trilha.map((parte, i) => (
              <li key={i} aria-current={i === trilha.length - 1 ? "page" : undefined}>{parte}</li>
            ))}
          </ol>
        </nav>
      </PrecisionRoot>
      <IntelligenceTrigger usuarioLogado={usuarioLogado ?? null} variante="topo" alvoBotao={slot} />
      {slot
        ? createPortal(
            <button
              type="button" className="pxn-icone-btn" onClick={onToggleModoPrivado} aria-pressed={modoPrivado}
              aria-label={modoPrivado ? "Mostrar valores" : "Ocultar valores"} title={modoPrivado ? "Mostrar valores" : "Ocultar valores"}
            >
              {modoPrivado ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>,
            slot
          )
        : null}
    </>
  );
}

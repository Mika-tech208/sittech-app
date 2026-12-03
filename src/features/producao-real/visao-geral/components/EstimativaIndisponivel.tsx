"use client";

// Refinamento 02/12 (só apresentação): selo compacto no lugar da mensagem
// longa de produto com rotas alternativas. A mensagem ORIGINAL
// (MENSAGEM_INDICADOR_INDISPONIVEL, texto decidido pelo dono do produto)
// continua integral no DOM, ligada ao selo por aria-describedby (Tooltip do
// design system), e aparece por mouse, foco (Esc fecha) e toque (toque
// abre/fecha). Tom neutro/informativo — não é "0", nem "sem produção", nem
// erro. Nenhuma regra muda: quem decide que o indicador está indisponível
// continua sendo o motor (estado "indisponivel_rotas").

import { useRef, useState, type PointerEvent } from "react";
import { Tooltip } from "@/components/precision";
import { MENSAGEM_INDICADOR_INDISPONIVEL } from "@/features/produto-canonico/indicadores";
import { cx } from "@/components/precision/cx";

export const ROTULO_ESTIMATIVA_INDISPONIVEL = "Estimativa indisponível";

export default function EstimativaIndisponivel({ className }: { className?: string }) {
  const [aberto, setAberto] = useState(false);
  // Toque: o navegador emula hover/foco antes do clique; guardamos o estado de
  // ANTES do toque para que cada toque alterne (abre/fecha) de forma previsível.
  const toque = useRef<{ ativo: boolean; antes: boolean }>({ ativo: false, antes: false });
  const soMouse = (e: PointerEvent, valor: boolean) => { if (e.pointerType === "mouse") setAberto(valor); };

  return (
    <span
      className={cx("pxvg-na", className)}
      onPointerEnter={(e) => soMouse(e, true)}
      onPointerLeave={(e) => soMouse(e, false)}
    >
      <Tooltip content={MENSAGEM_INDICADOR_INDISPONIVEL} placement="top" open={aberto}>
        <button
          type="button"
          className="pxvg-na__selo"
          data-indicador-indisponivel
          onFocus={() => setAberto(true)}
          onBlur={() => setAberto(false)}
          onPointerDown={(e) => { toque.current = { ativo: e.pointerType !== "mouse", antes: aberto }; }}
          onClick={() => {
            if (toque.current.ativo) setAberto(!toque.current.antes);
            else setAberto(true);
            toque.current = { ativo: false, antes: false };
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && aberto) {
              e.stopPropagation();
              setAberto(false);
            }
          }}
        >
          <svg className="pxvg-na__icone" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
            <circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <rect x="7.25" y="7" width="1.5" height="4.5" rx="0.5" fill="currentColor" />
            <circle cx="8" cy="4.9" r="0.95" fill="currentColor" />
          </svg>
          {ROTULO_ESTIMATIVA_INDISPONIVEL}
        </button>
      </Tooltip>
    </span>
  );
}

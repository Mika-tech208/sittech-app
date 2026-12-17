"use client";

// Aviso discreto no lugar de valores financeiros que o perfil não pode ver (V15, ajuste 02/12).
// Nunca mostra "R$ 0,00": a ausência de autorização não pode parecer valor zero.
import { AVISO_PRECO_OCULTO } from "@/lib/precoVenda";

export default function AvisoPrecoOculto({ style, texto }: { style?: React.CSSProperties; texto?: string }) {
  return (
    <p role="note" data-testid="aviso-preco-oculto" style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.5, margin: "8px 0 0", ...style }}>
      {texto ?? AVISO_PRECO_OCULTO}.
    </p>
  );
}

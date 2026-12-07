// Fase 9 (Frente I §9): faixa discreta, fixa no topo, em todas as telas (inclusive login) quando o app NÃO usa o Supabase
// de produção. Não intercepta toque/clique (pointer-events: none) e não desloca o layout (position: fixed).
// Cores: âmbar já existente no Precision UI (--px-amber #8F5200 / --px-amber-wash #FAEFDD), sem token novo.
import { ehAmbienteDeTeste } from "@/lib/ambiente";

export default function FaixaAmbienteTeste() {
  if (!ehAmbienteDeTeste(process.env.NEXT_PUBLIC_SUPABASE_URL)) return null;
  return (
    <div
      role="note"
      data-faixa-ambiente-teste=""
      style={{
        position: "fixed", top: "env(safe-area-inset-top, 0px)", left: "50%", transform: "translateX(-50%)", zIndex: 2147483000,
        pointerEvents: "none", background: "#8F5200", color: "#FAEFDD", font: "700 11px/1.4 system-ui, sans-serif",
        letterSpacing: "0.06em", padding: "2px 10px", borderRadius: "0 0 6px 6px", whiteSpace: "nowrap",
      }}
    >
      AMBIENTE DE TESTE · dados fictícios
    </div>
  );
}

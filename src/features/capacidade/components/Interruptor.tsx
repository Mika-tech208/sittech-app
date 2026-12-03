// Interruptor liga/desliga (role="switch") da Capacidade semanal. Local da feature de propósito: o design system ainda não tem
// um "Switch" e outro agente trabalha em paralelo na Previsão. CANDIDATO A PROMOÇÃO para src/components/precision/ (ver doc da Fase 5).
// Só apresentação: o estado e a ação chegam prontos por props.
import { cx } from "@/components/precision/cx";

export interface InterruptorProps {
  ligado: boolean;
  onAlternar: () => void;
  /** Nome acessível (o leitor de tela anuncia "ligado/desligado" pelo aria-checked). */
  rotulo: string;
  desabilitado?: boolean;
  title?: string;
  className?: string;
}

export default function Interruptor({ ligado, onAlternar, rotulo, desabilitado, title, className }: InterruptorProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      title={title}
      disabled={desabilitado}
      onClick={onAlternar}
      data-testid="interruptor"
      className={cx("pxcap-sw", ligado && "pxcap-sw--on", className)}
    >
      <span className="pxcap-sw__dot" aria-hidden="true" />
    </button>
  );
}

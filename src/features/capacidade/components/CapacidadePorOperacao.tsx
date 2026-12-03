// Capacidade por operação: régua com marca de 100% (CapacityMeter do design system, excedente = SOBRECARGA hachurada em
// vermelho). 100% = toda a hora de máquina disponível na semana para a operação; acima disso a demanda passa da capacidade.
// Só apresentação: números e textos de apresentacao.ts (cópias literais da tela antiga); a ordem é a de usoPorOperacao.
import { Alert, Badge, CapacityMeter, SectionHeader } from "@/components/precision";
import { emSobrecarga, percentualUso, textoDetalheOperacao, textoUsoOperacao } from "@/features/capacidade/apresentacao";
import type { UsoPorOperacao } from "@/features/capacidade/types";

/** Aviso de topo: operações acima de 100% (mesma condição da régua vermelha). Só nomes, nenhum número novo. */
export function AvisoSobrecarga({ usoPorOperacao }: { usoPorOperacao: UsoPorOperacao[] }) {
  const sobrecarregadas = usoPorOperacao.filter(emSobrecarga);
  if (sobrecarregadas.length === 0) return null;
  return (
    <Alert tone="critical" live="off" className="pxcap-alerta-sobrecarga" title="Sobrecarga: acima de 100% da capacidade da semana">
      <b>{sobrecarregadas.map((u) => u.operacao).join(", ")}</b> {sobrecarregadas.length > 1 ? "precisam" : "precisa"} de mais horas de máquina do que a semana tem. Veja em Capacidade por operação.
    </Alert>
  );
}

export default function CapacidadePorOperacao({ usoPorOperacao }: { usoPorOperacao: UsoPorOperacao[] }) {
  return (
    <section className="px-plate pxcap-plate" aria-labelledby="pxcap-op-t">
      <SectionHeader
        id="pxcap-op-t"
        title="Capacidade por operação"
        description="Horas de máquina usadas ÷ horas disponíveis na semana. A marca é 100%: acima dela é sobrecarga, não produção concluída."
      />
      {usoPorOperacao.length === 0 ? (
        <p className="pxcap-vazio" data-testid="cap-vazio">Cadastre máquinas na aba Máquinas pra ver a capacidade aqui.</p>
      ) : (
        <>
          <div className="pxcap-ops__escala" aria-hidden="true">
            <span />
            <span className="pxcap-ops__marca">100% da capacidade</span>
            <span />
          </div>
          <ul className="pxcap-ops">
            {usoPorOperacao.map((u) => {
              const over = emSobrecarga(u);
              const uso = textoUsoOperacao(u);
              return (
                <li key={u.operacao} className={over ? "pxcap-op pxcap-op--over" : "pxcap-op"} data-testid="cap-operacao" data-sobrecarga={over}>
                  <span className="pxcap-op__nome" data-testid="operacao">{u.operacao}</span>
                  <CapacityMeter
                    percent={percentualUso(u)}
                    tone={over ? "critical" : "neutral"}
                    overflow="overload"
                    label={`Uso de ${u.operacao}`}
                    valueText={uso.pct}
                    showValue={false}
                    className="pxcap-op__regua"
                  />
                  <span className="pxcap-op__uso" data-testid="uso">
                    {uso.horas} · <b>{uso.pct}</b>
                  </span>
                  <span className="pxcap-op__selo">
                    {over ? <Badge tone="critical" icon="▲">Sobrecarga</Badge> : null}
                  </span>
                  <p className="pxcap-op__det" data-testid="detalhe">{textoDetalheOperacao(u)}</p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

// Capacidade por operação: régua com marca de 100% (CapacityMeter do design system, excedente = SOBRECARGA hachurada em
// vermelho). 100% = toda a hora de máquina disponível na semana para a operação; acima disso a demanda passa da capacidade.
// Só apresentação: números e textos de apresentacao.ts (cópias literais da tela antiga, em pt-BR desde a Fase 5b); a ordem
// é a de usoPorOperacao.
//
// Fase 5b — barras acima de 100%: a régua tem TETO visual (0–100% em 80% do trilho + excedente até 125%; além disso, "›").
// Para o comprimento não induzir leitura errada (167% e 300% ficariam iguais), a tela:
//   1. mostra a escala 0 · 100% · 125% em cima (e o "100%" sob cada régua no celular): marca de 100% sempre visível;
//   2. escreve SEMPRE o valor real ("58,1 h de 34,9 h · 167%");
//   3. escreve o excesso de cada operação em sobrecarga ("+67% acima da capacidade · 23,2 h a mais"); excesso menor que 0,05 h
//      vira "No limite: menos de 1 s acima da capacidade. Arredondado, aparece como 100%." (04/12, nunca "0,0 h" sem explicar);
//   4. explica a ponta "›" quando alguma operação passa do teto.
import { Alert, Badge, CapacityMeter, SectionHeader } from "@/components/precision";
import { emSobrecarga, excessoOperacao, percentualUso, textoDetalheOperacaoBR, textoUsoOperacaoBR, TETO_REGUA_PCT } from "@/features/capacidade/apresentacao";
import type { UsoPorOperacao } from "@/features/capacidade/types";

/** Aviso de topo: operações acima de 100% (mesma condição da régua vermelha). Só nomes, nenhum número novo. */
export function AvisoSobrecarga({ usoPorOperacao }: { usoPorOperacao: UsoPorOperacao[] }) {
  const sobrecarregadas = usoPorOperacao.filter(emSobrecarga);
  if (sobrecarregadas.length === 0) return null;
  // "(no limite)": excesso menor que 0,05 h (mesmo critério do motor; só o rótulo explica que o excesso é desprezível)
  const nomes = sobrecarregadas.map((u) => (excessoOperacao(u)?.noLimite ? `${u.operacao} (no limite)` : u.operacao));
  return (
    <Alert tone="critical" live="off" className="pxcap-alerta-sobrecarga" title="Sobrecarga: acima de 100% da capacidade da semana">
      <b>{nomes.join(", ")}</b> {sobrecarregadas.length > 1 ? "precisam" : "precisa"} de mais horas de máquina do que a semana tem. Veja em Capacidade por operação.
    </Alert>
  );
}

export default function CapacidadePorOperacao({ usoPorOperacao }: { usoPorOperacao: UsoPorOperacao[] }) {
  const algumAlemDoTeto = usoPorOperacao.some((u) => excessoOperacao(u)?.alemDoTeto);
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
            <span className="pxcap-ops__col-nome">Operação</span>
            <span className="pxcap-ops__regua-escala">
              <span className="pxcap-ops__tick pxcap-ops__tick--0">0</span>
              <span className="pxcap-ops__tick pxcap-ops__tick--100" data-testid="cap-marca-100">100%</span>
              <span className="pxcap-ops__tick pxcap-ops__tick--teto">{TETO_REGUA_PCT}%</span>
            </span>
            <span className="pxcap-ops__col-uso">Usado de disponível · %</span>
            <span />
          </div>
          <ul className="pxcap-ops">
            {usoPorOperacao.map((u) => {
              const over = emSobrecarga(u);
              const uso = textoUsoOperacaoBR(u);
              const exc = excessoOperacao(u);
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
                    showScale
                    className="pxcap-op__regua"
                  />
                  <span className="pxcap-op__uso" data-testid="uso">
                    {uso.horas} · <b>{uso.pct}</b>
                  </span>
                  <span className="pxcap-op__selo">
                    {over ? <Badge tone="critical" icon="▲">Sobrecarga</Badge> : null}
                  </span>
                  <p className="pxcap-op__det" data-testid="detalhe">{textoDetalheOperacaoBR(u)}</p>
                  {exc && !exc.noLimite ? (
                    <p className="pxcap-op__exc" data-testid="cap-excesso">
                      {exc.pontos} acima da capacidade · {exc.horas} a mais
                    </p>
                  ) : null}
                  {exc && exc.noLimite ? (
                    // excesso menor que "0,0 h": a tela não pode mostrar 100% + Sobrecarga + 0,0 h sem explicar (critério do motor intacto)
                    <p className="pxcap-op__exc" data-no-limite="true" data-testid="cap-excesso">
                      No limite: {exc.horas} acima da capacidade. Arredondado, aparece como {uso.pct}.
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {algumAlemDoTeto ? (
            <p className="pxcap-ops__legenda" data-testid="cap-legenda-teto">
              <b aria-hidden="true">›</b> A régua vai até {TETO_REGUA_PCT}%. A ponta indica que o uso passa disso: vale o número escrito ao lado.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}

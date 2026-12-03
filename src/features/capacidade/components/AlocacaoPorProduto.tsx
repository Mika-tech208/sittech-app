// Alocação por produto (demanda × alocado). Só apresentação: a ordem é a de `resultados` (calcularAlocacaoSemanal) e os
// textos vêm de apresentacao.ts (cópias literais da tela antiga). O texto do lucro/hora chega PRONTO da página
// (`lucroHoraTexto`), assim a regra de quem pode ver o valor fica num lugar só (compatível com a V15: ver doc da Fase 5).
import { SectionHeader } from "@/components/precision";
import { alocadoTexto, situacaoAlocacao, type TomCap } from "@/features/capacidade/apresentacao";
import type { AlocacaoItemResultado } from "@/features/capacidade/types";

const GLIFO: Record<TomCap, string> = { "": "", accent: "✓", warning: "◆", danger: "▲", muted: "·" };

export default function AlocacaoPorProduto({
  resultados,
  refOrdenacao,
  rotuloLucroHora,
  lucroHoraTexto,
}: {
  resultados: AlocacaoItemResultado[];
  /** Ex.: "ordenado pelo maior lucro/hora". */
  refOrdenacao: string;
  /** Cabeçalho da coluna (vazio = coluna oculta, sem "R$ 0"). */
  rotuloLucroHora: string;
  lucroHoraTexto: (r: AlocacaoItemResultado) => string;
}) {
  return (
    <section className="px-plate pxcap-plate" aria-labelledby="pxcap-aloc-t">
      <SectionHeader
        id="pxcap-aloc-t"
        title="Alocação por produto"
        description="Demanda prevista na semana e quanto cabe na capacidade das máquinas escolhidas."
        action={<span className="pxcap-ref" data-testid="cap-alocacao-ref">{refOrdenacao}</span>}
      />
      <div className="pxcap-tabela-wrap">
        <table className="pxcap-tabela">
          <thead>
            <tr>
              <th scope="col">Produto</th>
              <th scope="col" className="num">{rotuloLucroHora}</th>
              <th scope="col" className="num">Previsto</th>
              <th scope="col" className="num">Alocado</th>
              <th scope="col" className="num">Situação</th>
            </tr>
          </thead>
          <tbody>
            {resultados.map((r) => {
              const sit = situacaoAlocacao(r);
              const aloc = alocadoTexto(r);
              return (
                <tr key={r.produtoId} data-testid="cap-alocacao-linha" data-tom={sit.tom}>
                  <th scope="row" data-label="Produto"><span data-testid="produto">{r.produtoNome}</span></th>
                  <td className="num pxcap-lucro" data-label={rotuloLucroHora}><span data-testid="lucro">{lucroHoraTexto(r)}</span></td>
                  <td className="num" data-label="Previsto"><span data-testid="previsto">{r.quantidade}</span></td>
                  <td className="num" data-label="Alocado"><span data-testid="alocado" data-tom={aloc.tom} className={`pxcap-t--${aloc.tom || "n"}`}>{aloc.texto}</span></td>
                  <td className="num" data-label="Situação">
                    <span className={`pxcap-sit pxcap-t--${sit.tom || "n"}`}>
                      {GLIFO[sit.tom] ? <b aria-hidden="true">{GLIFO[sit.tom]}</b> : null}
                      <span data-testid="situacao" data-tom={sit.tom}>{sit.texto}</span>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

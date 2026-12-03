// Alocação por produto (demanda × alocado). Fase 5b: números em pt-BR (só pontuação) e cabeçalhos com unidade. Só apresentação: a ordem é a de `resultados` (calcularAlocacaoSemanal) e os
// textos vêm de apresentacao.ts (cópias literais da tela antiga). O texto do lucro/hora chega PRONTO da página
// (`lucroHoraTexto`), assim a regra de quem pode ver o valor fica num lugar só (compatível com a V15: ver doc da Fase 5).
import type { ReactNode } from "react";
import { SectionHeader } from "@/components/precision";
import { alocadoTextoBR, numeroBR, situacaoAlocacaoBR, type TomCap } from "@/features/capacidade/apresentacao";
import type { AlocacaoItemResultado } from "@/features/capacidade/types";

const GLIFO: Record<TomCap, string> = { "": "", accent: "✓", warning: "◆", danger: "▲", muted: "·" };

export default function AlocacaoPorProduto({
  resultados,
  refOrdenacao,
  rotuloLucroHora,
  lucroHoraTexto,
  aviso,
}: {
  resultados: AlocacaoItemResultado[];
  /** Ex.: "ordenado pelo maior lucro/hora". */
  refOrdenacao: string;
  /** Cabeçalho da coluna. Vazio = coluna AUSENTE (V15: perfil sem autorização de preço), nunca "R$ 0". */
  rotuloLucroHora: string;
  lucroHoraTexto: (r: AlocacaoItemResultado) => string;
  /** V15: aviso de valores ocultos (AvisoPrecoOculto), exibido acima da tabela. */
  aviso?: ReactNode;
}) {
  const comLucroHora = rotuloLucroHora !== "";
  return (
    <section className="px-plate pxcap-plate" aria-labelledby="pxcap-aloc-t">
      <SectionHeader
        id="pxcap-aloc-t"
        title="Alocação por produto"
        description="Demanda prevista na semana e quanto cabe na capacidade das máquinas escolhidas."
        action={<span className="pxcap-ref" data-testid="cap-alocacao-ref">{refOrdenacao}</span>}
      />
      {aviso}
      <div className="pxcap-tabela-wrap">
        <table className="pxcap-tabela">
          <thead>
            <tr>
              <th scope="col">Produto</th>
              {comLucroHora ? <th scope="col" className="num">{rotuloLucroHora}</th> : null}
              <th scope="col" className="num">Previsto (pç)</th>
              <th scope="col" className="num">Alocado (pç)</th>
              <th scope="col" className="sit">Situação</th>
            </tr>
          </thead>
          <tbody>
            {resultados.map((r) => {
              const sit = situacaoAlocacaoBR(r);
              const aloc = alocadoTextoBR(r);
              return (
                <tr key={r.produtoId} data-testid="cap-alocacao-linha" data-tom={sit.tom}>
                  <th scope="row" data-label="Produto"><span data-testid="produto">{r.produtoNome}</span></th>
                  {comLucroHora ? <td className="num pxcap-lucro" data-label={rotuloLucroHora}><span data-testid="lucro">{lucroHoraTexto(r)}</span></td> : null}
                  <td className="num" data-label="Previsto (pç)"><span data-testid="previsto">{numeroBR(r.quantidade)}</span></td>
                  <td className="num" data-label="Alocado (pç)"><span data-testid="alocado" data-tom={aloc.tom} className={`pxcap-t--${aloc.tom || "n"}`}>{aloc.texto}</span></td>
                  <td className="sit" data-label="Situação">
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

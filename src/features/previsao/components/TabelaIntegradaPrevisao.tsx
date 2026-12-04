"use client";

// TABELA INTEGRADA DA PREVISÃO (Precision UI, 04/12) — SÓ COMPOSIÇÃO DA INTERFACE.
// Uma linha por item da semana com os três domínios: Programação (Previsto, Valor), Capacidade (Possível, Atingibilidade) e
// Andamento (Apontado real / Realizado, Falta, %), mais as ações do item.
//
// Este componente NÃO calcula nada e NÃO grava nada. As fontes continuam sendo os componentes de sempre:
//  - ItensPrevistos: formulário, máquinas por etapa, viabilidade, foto, editar/encerrar/excluir, avisos e rodapé — esta tabela só
//    entra no lugar da LISTA, pela render prop `renderLista`, e recebe as partes de cada item já montadas por ele (`partesDe`).
//  - ProdutosProgramados / ProdutosProgramadosLegado: as células de andamento (`celulasAndamento*`), o total, os avisos e o
//    "Produzido fora da previsão", exatamente como eles montam.
// CORRESPONDÊNCIA ENTRE OS DOMÍNIOS: só pelo id do item (PrevisaoItem.id === ProdutoProgramado.itemId), nunca pelo nome.
// Linha de andamento sem item com o mesmo id: linha separada (só andamento); item sem linha de andamento: só programação/capacidade.
// "Produzido fora da previsão" não tem item: continua em linhas separadas, abaixo, como os dados vierem.

import type { ReactNode } from "react";
import ItensPrevistos, { type ItensPrevistosProps, type PartesItemPrevisto } from "./ItensPrevistos";
import {
  AvisoApontadoIndisponivel, AvisosRodapeAndamento, ForaDaPrevisao, PossivelIndisponivel, cabecalhoAndamento, celulasAndamento, celulasTotalAndamento,
  type CelulasAndamento,
} from "./ProdutosProgramados";
import {
  ForaDaPrevisaoLegado, cabecalhoAndamentoLegado, celulasAndamentoLegado, celulasTotalAndamentoLegado, type CelulasAndamentoLegado,
} from "./ProdutosProgramadosLegado";
import type { ProdutoNaoPrevisto, ProdutoProgramado, ResumoProgramacaoPecas } from "@/features/previsao/progressoSemana";
import type { ProdutoNaoPrevistoLegado, ProdutoProgramadoLegado, ResumoProgramacaoPecasLegado } from "@/features/previsao/progressoLegado";
import type { PrevisaoItem } from "@/types/domain";

export type AndamentoIntegrado =
  | { metodologia: "apontado_real"; produtos: ProdutoProgramado[]; naoPrevistos: ProdutoNaoPrevisto[]; resumoPecas: ResumoProgramacaoPecas; apontadoIndisponivel?: string | null }
  | { metodologia: "legado"; produtos: ProdutoProgramadoLegado[]; naoPrevistos: ProdutoNaoPrevistoLegado[]; resumoPecas: ResumoProgramacaoPecasLegado };

export interface TabelaIntegradaPrevisaoProps {
  /** exatamente as props de ItensPrevistos (mesmos dados e callbacks) */
  itens: ItensPrevistosProps;
  andamento: AndamentoIntegrado;
  /** simulação: Previsto/Possível/Falta/% vêm das quantidades simuladas; Valor, atingibilidade e ações, da Previsão gravada */
  modoSimulacao?: boolean;
}

type Celulas = Partial<CelulasAndamento & CelulasAndamentoLegado>;

const Sim = ({ texto = "simulado" }: { texto?: string }) => <span className="pxpv-kpi__sim" data-pv-novo>{texto}</span>;
/** rótulo da célula, visível só quando a linha vira cartão (tela estreita); na grade a coluna tem cabeçalho */
const Rot = ({ children }: { children: ReactNode }) => <span className="pxpv-ti__rot" data-pv-novo>{children}</span>;

export default function TabelaIntegradaPrevisao({ itens, andamento, modoSimulacao = false }: TabelaIntegradaPrevisaoProps) {
  const fotos = itens.fotos ?? {};
  const legado = andamento.metodologia === "legado";
  return (
    <ItensPrevistos
      {...itens}
      renderLista={(lista, partesDe) => (
        <Grade lista={lista} partesDe={partesDe} andamento={andamento} fotos={fotos} legado={legado} modoSimulacao={modoSimulacao} />
      )}
    />
  );
}

function Grade({ lista, partesDe, andamento, fotos, legado, modoSimulacao }: {
  lista: PrevisaoItem[]; partesDe: (it: PrevisaoItem) => PartesItemPrevisto; andamento: AndamentoIntegrado; fotos: Record<string, string>;
  legado: boolean; modoSimulacao: boolean;
}) {
  // células de andamento indexadas pelo ID DO ITEM (identificador oficial); nunca por nome
  const celulasPorItem = new Map<string, Celulas>();
  for (const p of andamento.produtos) {
    celulasPorItem.set(p.itemId, andamento.metodologia === "legado"
      ? celulasAndamentoLegado(p as ProdutoProgramadoLegado, fotos)
      : celulasAndamento(p as ProdutoProgramado, fotos));
  }
  const idsDaLista = new Set(lista.map((it) => it.id));
  const semItem = andamento.produtos.filter((p) => !idsDaLista.has(p.itemId));
  const cab: Celulas & { produto?: ReactNode } = legado ? cabecalhoAndamentoLegado() : cabecalhoAndamento();
  const total = andamento.metodologia === "legado" ? celulasTotalAndamentoLegado(andamento.resumoPecas) : celulasTotalAndamento(andamento.resumoPecas);
  const temAndamento = andamento.produtos.length > 0; // sem linhas de andamento, a seção antiga não aparecia (nem o "fora da previsão")

  return (
    <div className="pxpv-ti" data-metodologia={andamento.metodologia} data-simulacao={modoSimulacao ? "sim" : undefined}>
      {andamento.metodologia === "apontado_real" && <AvisoApontadoIndisponivel mensagem={andamento.apontadoIndisponivel} />}
      <div className="pxpv-ti__tabela" role="table" aria-label="Itens da semana: programação, capacidade e andamento por produto" aria-describedby="pxpv-ti-desc">
        <div role="rowgroup" className="pxpv-ti__cabeca">
          <div className="pxpv-ti__grupos" aria-hidden="true" data-pv-novo>
            <span className="pxpv-ti__g pxpv-ti__g--programacao">Programação</span>
            <span className="pxpv-ti__g pxpv-ti__g--capacidade">Capacidade</span>
            <span className="pxpv-ti__g pxpv-ti__g--andamento">Andamento</span>
          </div>
          <div role="row" className="pxpv-ti__linha pxpv-ti__linha--cab">
            <div role="columnheader" className="pxpv-ti__c pxpv-ti__c--produto">{cab.produto}</div>
            <div role="columnheader" className="pxpv-ti__c pxpv-ti__c--det pxpv-ti__sr" data-pv-novo>Detalhes do item</div>
            <div role="columnheader" className="pxpv-ti__c pxpv-ti__c--previsto">{cab.previsto}{modoSimulacao && <Sim />}</div>
            <div role="columnheader" className="pxpv-ti__c pxpv-ti__c--valor"><span className="num" data-pv-novo>Valor</span>{modoSimulacao && <Sim texto="gravado" />}</div>
            <div role="columnheader" className="pxpv-ti__c pxpv-ti__c--possivel">{cab.possivel}{modoSimulacao && <Sim />}</div>
            <div role="columnheader" className="pxpv-ti__c pxpv-ti__c--ating"><span data-pv-novo>Atingibilidade</span>{modoSimulacao && <Sim texto="gravado" />}</div>
            {legado && <div role="columnheader" className="pxpv-ti__c pxpv-ti__c--realizado">{cab.realizado}</div>}
            <div role="columnheader" className="pxpv-ti__c pxpv-ti__c--apontado">{cab.apontado}</div>
            <div role="columnheader" className="pxpv-ti__c pxpv-ti__c--falta">{cab.falta}{modoSimulacao && <Sim />}</div>
            <div role="columnheader" className="pxpv-ti__c pxpv-ti__c--pct">{cab.pct}{modoSimulacao && <Sim />}</div>
            <div role="columnheader" className="pxpv-ti__c pxpv-ti__c--acoes"><span data-pv-novo>Ações</span></div>
          </div>
        </div>

        <div role="rowgroup" className="pxpv-ti__corpo">
          {lista.map((it) => {
            const pt = partesDe(it);
            const c = celulasPorItem.get(it.id);
            return (
              <div role="row" className="pxpv-ti__linha" key={it.id} data-pv-linha="item" data-item-id={it.id} data-encerrado={pt.encerrado ? "" : undefined} title={c?.titulo}>
                <div role="cell" className="pxpv-ti__c pxpv-ti__c--produto">
                  {pt.foto}
                  <div className="pxpv-ti__ident">
                    <p className="stx-entry-desc"><span data-pv-nome>{it.produtoNome}</span>{pt.seloEncerrado}</p>
                  </div>
                </div>
                {/* avisos e detalhes do item (mesmas partes do ItensPrevistos): célula própria, para ocuparem a largura da linha quando a tela aperta */}
                <div role="cell" className="pxpv-ti__c pxpv-ti__c--det">
                  {pt.avisos}
                  {pt.detalhes}
                </div>
                <Celula classe="previsto" rotulo="Previsto">{c?.previsto}</Celula>
                <Celula classe="valor" rotulo="Valor">{pt.valor}</Celula>
                <Celula classe="possivel" rotulo="Possível">{c?.possivel}</Celula>
                <Celula classe="ating" rotulo="Atingibilidade">
                  {pt.encerrado ? <span className="pxpv-ti__nota" data-pv-novo>encerrado na semana</span> : pt.selosAtingibilidade}
                </Celula>
                {legado && <Celula classe="realizado" rotulo="Realizado">{c?.realizado}</Celula>}
                <Celula classe="apontado" rotulo="Apontado real">{c?.apontado}</Celula>
                <Celula classe="falta" rotulo="Falta">{c?.falta}</Celula>
                <Celula classe="pct" rotulo="%">{c?.pct}</Celula>
                <div role="cell" className="pxpv-ti__c pxpv-ti__c--acoes">{pt.acoes}</div>
              </div>
            );
          })}

          {/* linhas de andamento SEM item de mesmo id (não deveria ocorrer: as duas listas vêm dos mesmos itens) — separadas, como vieram */}
          {semItem.map((p) => {
            const c = celulasPorItem.get(p.itemId)!;
            return (
              <div role="row" className="pxpv-ti__linha pxpv-ti__linha--so-andamento" key={`and-${p.itemId}`} data-pv-linha="andamento" title={c.titulo}>
                <div role="cell" className="pxpv-ti__c pxpv-ti__c--produto">{c.nome}</div>
                <Celula classe="previsto" rotulo="Previsto">{c.previsto}</Celula>
                <Celula classe="possivel" rotulo="Possível">{c.possivel}</Celula>
                {legado && <Celula classe="realizado" rotulo="Realizado">{c.realizado}</Celula>}
                <Celula classe="apontado" rotulo="Apontado real">{c.apontado}</Celula>
                <Celula classe="falta" rotulo="Falta">{c.falta}</Celula>
                <Celula classe="pct" rotulo="%">{c.pct}</Celula>
              </div>
            );
          })}

          {total && (
            <div role="row" className="pxpv-ti__linha pxpv-ti__linha--total">
              <div role="cell" className="pxpv-ti__c pxpv-ti__c--produto">{total.rotulo}</div>
              <Celula classe="previsto" rotulo="Previsto">{total.previsto}</Celula>
              <Celula classe="possivel" rotulo="Possível">{total.possivel}</Celula>
              {legado && <Celula classe="realizado" rotulo="Realizado">{(total as Celulas).realizado}</Celula>}
              <Celula classe="apontado" rotulo="Apontado real">{total.apontado}</Celula>
              <Celula classe="falta" rotulo="Falta">{total.falta}</Celula>
              <Celula classe="pct" rotulo="%">{total.pct}</Celula>
            </div>
          )}
        </div>
      </div>

      <div className="pxpv-ti__avisos">
        {andamento.metodologia === "apontado_real" && <PossivelIndisponivel produtos={andamento.produtos} />}
        {andamento.metodologia === "apontado_real" && <AvisosRodapeAndamento resumoPecas={andamento.resumoPecas} />}
      </div>
      {andamento.naoPrevistos.length > 0 && temAndamento && (
        <div className="pxpv-ti__fora">
          {andamento.metodologia === "legado"
            ? <ForaDaPrevisaoLegado naoPrevistos={andamento.naoPrevistos} fotos={fotos} />
            : <ForaDaPrevisao naoPrevistos={andamento.naoPrevistos} fotos={fotos} />}
        </div>
      )}
    </div>
  );
}

function Celula({ classe, rotulo, children }: { classe: string; rotulo: string; children: ReactNode }) {
  return (
    <div role="cell" className={`pxpv-ti__c pxpv-ti__c--${classe}`}>
      <Rot>{rotulo}</Rot>
      {children}
    </div>
  );
}

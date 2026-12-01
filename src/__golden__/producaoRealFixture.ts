// GOLDEN MASTER — fixture DETERMINÍSTICA de Produção Real (não é arquivo de teste).
// Duas semanas de apontamentos gerados por fórmula (sem Math.random), ids sequenciais:
//   semana de referência 23/11–27/11/2026 (seg–sex, 6 períodos) e semana atual 30/11–02/12/2026 até M2
//   (o instante golden é 02/12 10:47 — M3 de 02/12 ainda não terminou).
// Produtos: pA (Rosquear em R1 -> Embalar em E1, última etapa) e pB (Rosquear em R2, etapa única).
// Sinais embutidos na semana atual: queda de performance em R1, refugo alto em R2, sem_produção em R2,
// paradas manuais e uma ocorrência que ATRAVESSA M1->M2->M3 (M2 sem apontamento = trecho estimado).
import type { ApontamentoIndicador } from "@/features/producao-real/indicadores/calculations";
import type { ParadaComContexto, TrechoOcorrenciaSemApontamento } from "@/features/producao-real/paradas/calculations";
import type { Maquina, PeriodoComDuracao, Previsao, Produto } from "@/types/domain";

export const PERIODOS: PeriodoComDuracao[] = [
  { id: "m1", nome: "M1", inicio: "07:12", fim: "08:48", duracaoHoras: 1.6 },
  { id: "m2", nome: "M2", inicio: "08:48", fim: "10:24", duracaoHoras: 1.6 },
  { id: "m3", nome: "M3", inicio: "10:24", fim: "11:55", duracaoHoras: 91 / 60 },
  { id: "t1", nome: "T1", inicio: "13:00", fim: "14:20", duracaoHoras: 80 / 60 },
  { id: "t2", nome: "T2", inicio: "14:20", fim: "15:40", duracaoHoras: 80 / 60 },
  { id: "t3", nome: "T3", inicio: "15:40", fim: "17:00", duracaoHoras: 80 / 60 },
];
const DUR = Object.fromEntries(PERIODOS.map((p) => [p.id, p.duracaoHoras]));
const metasDe = (manha: number, tarde: number) => ({ m1: manha, m2: manha, m3: manha, t1: tarde, t2: tarde, t3: tarde });

export const PRODUTOS: Produto[] = [
  {
    id: "pA", nome: "Conector A", referencia: "A", valorUnitario: 0.25, ativo: true, prioridade: "alta",
    roteiro: [
      { id: "pA-ros", operacao: "Rosquear", metas: metasDe(1600, 1300), maquinasIds: ["R1"] },
      { id: "pA-emb", operacao: "Embalar", metas: metasDe(4000, 3500), maquinasIds: ["E1"] },
    ],
  },
  { id: "pB", nome: "Niple B", referencia: "B", valorUnitario: 0.4, ativo: true, prioridade: "media", roteiro: [{ id: "pB-ros", operacao: "Rosquear", metas: metasDe(1200, 1000), maquinasIds: ["R2"] }] },
] as Produto[];
export const MAQUINAS: Maquina[] = [
  { id: "R1", nome: "Rosqueadeira 1", operacao: "Rosquear", ativo: true },
  { id: "R2", nome: "Rosqueadeira 2", operacao: "Rosquear", ativo: true },
  { id: "E1", nome: "Embaladora 1", operacao: "Embalar", ativo: true },
];
const FUNC = [{ id: "f1", nome: "Ana" }, { id: "f2", nome: "Beto" }, { id: "f3", nome: "Caio" }, { id: "f4", nome: "Duda" }];

export const DIAS_REF = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27"];
export const DIAS_ATUAL = ["2026-11-30", "2026-12-01", "2026-12-02"];

interface Posto { maquinaId: string; produtoId: "pA" | "pB"; etapaId: string; operacaoId: string; operacaoNome: string; ordem: number; ultima: boolean; custoHora: number }
const POSTOS: Posto[] = [
  { maquinaId: "R1", produtoId: "pA", etapaId: "pA-ros", operacaoId: "op-ros", operacaoNome: "Rosquear", ordem: 0, ultima: false, custoHora: 22 },
  { maquinaId: "E1", produtoId: "pA", etapaId: "pA-emb", operacaoId: "op-emb", operacaoNome: "Embalar", ordem: 1, ultima: true, custoHora: 16 },
  { maquinaId: "R2", produtoId: "pB", etapaId: "pB-ros", operacaoId: "op-ros", operacaoNome: "Rosquear", ordem: 0, ultima: true, custoHora: 22 },
];

const metaDe = (p: Posto, periodoId: string) => {
  const prod = PRODUTOS.find((x) => x.id === p.produtoId)!;
  const etapa = prod.roteiro.find((e) => e.id === p.etapaId)!;
  return (etapa.metas as unknown as Record<string, number>)[periodoId];
};

export interface DadosProducaoReal { apontamentos: ApontamentoIndicador[]; paradas: ParadaComContexto[]; trechos: TrechoOcorrenciaSemApontamento[] }

export function gerarDados(): DadosProducaoReal {
  const apontamentos: ApontamentoIndicador[] = [];
  const paradas: ParadaComContexto[] = [];
  let nAp = 0, nPa = 0;
  const dias = [...DIAS_REF.map((d) => ({ d, atual: false })), ...DIAS_ATUAL.map((d) => ({ d, atual: true }))];
  dias.forEach(({ d, atual }, di) => {
    PERIODOS.forEach((per, pi) => {
      if (d === "2026-12-02" && pi >= 2) return; // ainda não aconteceu no instante golden
      POSTOS.forEach((posto, ki) => {
        // ocorrência atravessando períodos em R1 no dia 01/12: M2 sem apontamento (máquina parada o período todo)
        if (atual && d === "2026-12-01" && posto.maquinaId === "R1" && per.id === "m2") return;
        const func = FUNC[(ki + di + pi) % FUNC.length];
        const meta = metaDe(posto, per.id);
        const dur = DUR[per.id];
        const id = `ap-${String(++nAp).padStart(4, "0")}`;
        const semProducao = atual && posto.maquinaId === "R2" && (pi === 3 || pi === 4) && d !== "2026-12-02";
        if (semProducao) {
          apontamentos.push({
            apontamentoId: id, data: d, periodoId: per.id, periodoNome: per.nome, status: "sem_producao", motivoSemProducao: pi === 3 ? "falta_material" : "falta_operador",
            produtoId: null, produtoNome: null, maquinaId: posto.maquinaId, maquinaNome: MAQUINAS.find((m) => m.id === posto.maquinaId)!.nome,
            operacaoId: null, operacaoNome: null, funcionarioId: pi === 3 ? func.id : null, funcionarioNome: pi === 3 ? func.nome : null,
            etapaId: null, etapaOrdem: null, isUltimaEtapa: null, quantidadeProduzida: 0, quantidadeRefugo: 0, metaPeriodoVigente: null,
            duracaoPeriodoHorasVigente: dur, minutosParados: 0, custoHoraOperacaoVigente: null, custoOperacionalPeriodoVigente: null,
            custoUnitarioReferenciaPeriodoVigente: null, produtoValorUnitario: null, etapaMaquinasElegiveis: 0,
          });
          return;
        }
        // paradas: manuais a cada 4º período; ocorrência em R1 01/12 M1 (30 min) e M3 (25 min)
        const minutosManual = (di * 6 + pi + ki) % 4 === 0 ? 8 + ((di + pi) % 3) * 6 : 0;
        const ocorrencia = atual && d === "2026-12-01" && posto.maquinaId === "R1" && (per.id === "m1" || per.id === "m3") ? (per.id === "m1" ? 30 : 25) : 0;
        const minutosParados = minutosManual + ocorrencia;
        const fatorPerf = atual && posto.maquinaId === "R1" ? 0.72 : 0.97 + ((di + pi + ki) % 5) * 0.01; // R1 cai na semana atual
        const teorica = (meta * (dur * 60 - minutosParados)) / (dur * 60);
        const produzida = Math.round(teorica * fatorPerf);
        const refugo = atual && posto.maquinaId === "R2" ? Math.round(produzida * 0.06) : Math.round(produzida * 0.005);
        const custoPeriodo = posto.custoHora * dur;
        apontamentos.push({
          apontamentoId: id, data: d, periodoId: per.id, periodoNome: per.nome, status: "produzindo", motivoSemProducao: null,
          produtoId: posto.produtoId, produtoNome: PRODUTOS.find((p) => p.id === posto.produtoId)!.nome,
          maquinaId: posto.maquinaId, maquinaNome: MAQUINAS.find((m) => m.id === posto.maquinaId)!.nome,
          operacaoId: posto.operacaoId, operacaoNome: posto.operacaoNome, funcionarioId: func.id, funcionarioNome: func.nome,
          etapaId: posto.etapaId, etapaOrdem: posto.ordem, isUltimaEtapa: posto.ultima,
          quantidadeProduzida: produzida, quantidadeRefugo: refugo, metaPeriodoVigente: meta, duracaoPeriodoHorasVigente: dur,
          minutosParados, custoHoraOperacaoVigente: posto.custoHora, custoOperacionalPeriodoVigente: custoPeriodo,
          custoUnitarioReferenciaPeriodoVigente: custoPeriodo / meta, produtoValorUnitario: PRODUTOS.find((p) => p.id === posto.produtoId)!.valorUnitario,
          etapaMaquinasElegiveis: 1,
        });
        const base = {
          apontamentoId: id, data: d, periodoId: per.id, origem: "manual" as const,
          produtoId: posto.produtoId, produtoNome: PRODUTOS.find((p) => p.id === posto.produtoId)!.nome,
          maquinaId: posto.maquinaId, maquinaNome: MAQUINAS.find((m) => m.id === posto.maquinaId)!.nome,
          operacaoId: posto.operacaoId, operacaoNome: posto.operacaoNome, funcionarioId: func.id, funcionarioNome: func.nome,
          custoHoraOperacaoVigente: posto.custoHora, metaPeriodoVigente: meta, duracaoPeriodoHorasVigente: dur,
          descricaoProblema: null, descricaoSolucao: null, ocorrenciaId: null, ocorrenciaAbertaEm: null, ocorrenciaEncerradaEm: null,
          valorAtribuidoOperacao: posto.ultima ? null : 0.11,
        };
        if (minutosManual > 0) {
          const motivo = (di + pi) % 2 === 0 ? { motivoId: "mot-setup", motivoNome: "Setup", motivoCategoria: "operacional" } : { motivoId: "mot-mat", motivoNome: "Falta de material", motivoCategoria: "planejada" };
          paradas.push({ ...base, paradaId: `pa-${String(++nPa).padStart(4, "0")}`, minutos: minutosManual, ...motivo });
        }
        if (ocorrencia > 0) {
          paradas.push({
            ...base, paradaId: `pa-${String(++nPa).padStart(4, "0")}`, minutos: ocorrencia, origem: "ocorrencia",
            motivoId: "mot-quebra", motivoNome: "Quebra", motivoCategoria: "manutencao",
            descricaoProblema: "Sensor da Rosqueadeira 1 soltou", descricaoSolucao: "Sensor trocado",
            ocorrenciaId: "oc-r1-0112", ocorrenciaAbertaEm: "2026-12-01T11:18:00.000Z", ocorrenciaEncerradaEm: "2026-12-01T13:49:00.000Z",
          });
        }
      });
    });
  });
  const trechos: TrechoOcorrenciaSemApontamento[] = [{
    ocorrenciaId: "oc-r1-0112", maquinaId: "R1", maquinaNome: "Rosqueadeira 1", motivoId: "mot-quebra", motivoNome: "Quebra", motivoCategoria: "manutencao",
    ocorrenciaAbertaEm: "2026-12-01T11:18:00.000Z", ocorrenciaEncerradaEm: "2026-12-01T13:49:00.000Z",
    descricaoProblema: "Sensor da Rosqueadeira 1 soltou", descricaoSolucao: "Sensor trocado", periodoId: "m2",
    trechoInicio: "2026-12-01T11:48:00.000Z", trechoFim: "2026-12-01T13:24:00.000Z", minutos: 96, duracaoPeriodoMinutos: 96,
    produtoEstimadoId: "pA", produtoEstimadoNome: "Conector A", metaPeriodoEstimada: 1600, valorAtribuidoOperacao: 0.11, temEstimativa: true,
  }];
  return { apontamentos, paradas, trechos };
}

export function previsaoSemanaAtual(): Previsao {
  return {
    semanaInicio: "2026-11-30",
    itens: [
      { id: "it-a", produtoId: "pA", produtoNome: "Conector A", valorUnitario: 0.25, quantidade: 70000, maquinasPorEtapa: { "pA-ros": ["R1"], "pA-emb": ["E1"] } },
      { id: "it-b", produtoId: "pB", produtoNome: "Niple B", valorUnitario: 0.4, quantidade: 20000, maquinasPorEtapa: { "pB-ros": ["R2"] } },
    ],
    itensRealizados: [{ id: "r-a", produtoId: "pA", produtoNome: "Conector A", valorUnitario: 0.25, quantidade: 5000 }],
    maquinasIndisponiveis: [],
  };
}

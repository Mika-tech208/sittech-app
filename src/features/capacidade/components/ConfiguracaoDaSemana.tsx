// Configuração TEMPORÁRIA (só desta semana: máquinas disponíveis e dias produtivos) × cadastro PERMANENTE (padrão de dias úteis
// da empresa). As duas ficam em placas diferentes para não confundir. Só apresentação: a ação de cada controle é exatamente o
// callback que a página já usava (toggleMaquinaIndisponivelSemana / atualizarConfiguracoesEmpresa).
import { Badge, Input, SectionHeader } from "@/components/precision";
import { textoDiasProdutivos, type MaquinaDaSemana } from "@/features/capacidade/apresentacao";
import Interruptor from "./Interruptor";

const TITULO_PARADA = "Máquina com Parada aberta: volta sozinha quando a Parada for encerrada em Produção Real";

export function MaquinasDaSemana({
  grupos,
  semMaquinaAtiva,
  onAlternar,
  diasProdutivos,
  explicacao,
}: {
  grupos: { operacao: string; maquinas: MaquinaDaSemana[] }[];
  semMaquinaAtiva: boolean;
  onAlternar: (maquinaId: string) => void;
  diasProdutivos: number;
  /** Texto "Cruza o previsto…" pronto (a página decide o critério de prioridade). */
  explicacao: string;
}) {
  return (
    <section className="px-plate pxcap-plate pxcap-temp" aria-labelledby="pxcap-maq-t">
      <div className="pxcap-temp__topo">
        <Badge tone="neutral" variant="outline">Só esta semana</Badge>
      </div>
      <SectionHeader id="pxcap-maq-t" title="Máquinas nesta semana" />
      <p className="pxcap-nota" data-testid="cap-aviso-semana">Vale só pra essa semana — o cadastro permanente não muda.</p>
      <div className="pxcap-maqs">
        {grupos.map((g) => (
          <div key={g.operacao} className="pxcap-maqs__grupo" role="group" aria-label={g.operacao}>
            <p className="pxcap-maqs__op">{g.operacao}</p>
            <ul>
              {g.maquinas.map((m) => (
                <li
                  key={m.id}
                  className={m.indisponivel ? "pxcap-maq pxcap-maq--off" : "pxcap-maq"}
                  data-testid="cap-maquina"
                  data-operacao={g.operacao}
                  data-em-parada={m.emParada}
                  title={m.emParada ? TITULO_PARADA : undefined}
                >
                  <span className="pxcap-maq__txt">
                    <span className="pxcap-maq__nome" data-testid="nome">{m.nome}</span>
                    {m.emParada || m.indisponivel ? (
                      <span className="pxcap-maq__estado">{m.emParada ? "Parada aberta — volta sozinha ao encerrar" : "indisponível nesta semana"}</span>
                    ) : null}
                  </span>
                  <Interruptor
                    ligado={!m.indisponivel}
                    rotulo={`${m.nome}: disponível nesta semana`}
                    desabilitado={m.emParada}
                    title={m.emParada ? TITULO_PARADA : undefined}
                    onAlternar={() => { if (!m.emParada) onAlternar(m.id); }}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
        {semMaquinaAtiva && <p className="pxcap-vazio" data-testid="cap-vazio">Nenhuma máquina ativa cadastrada — vai na aba Máquinas.</p>}
      </div>

      <div className="pxcap-disp">
        <h3 className="pxcap-disp__t">Capacidade disponível</h3>
        <p className="pxcap-nota" data-testid="cap-explicacao">{explicacao}</p>
        <p className="pxcap-nota pxcap-dias" data-testid="cap-dias">
          Esta semana: <b>{textoDiasProdutivos(diasProdutivos)}</b> — definidos na Previsão Semanal.
        </p>
      </div>
    </section>
  );
}

export function CadastroPermanente({ diasUteisSemana, onAlterar }: { diasUteisSemana: string; onAlterar: (valor: string) => void }) {
  return (
    <section className="px-plate pxcap-plate pxcap-perm" aria-labelledby="pxcap-perm-t">
      <p className="pxcap-eyebrow" id="pxcap-perm-t">Cadastro permanente da empresa</p>
      <div className="pxcap-perm__campo">
        <Input
          label="Padrão de dias úteis por semana (semanas novas)"
          hint="Muda o cadastro da empresa. Vale para as semanas sem dias definidos na Previsão semanal."
          value={diasUteisSemana}
          onChange={(e) => onAlterar(e.target.value)}
          placeholder="5"
          inputMode="decimal"
          data-testid="cap-padrao-dias"
        />
      </div>
    </section>
  );
}

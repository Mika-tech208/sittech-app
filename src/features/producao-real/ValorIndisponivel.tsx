// Fase 8 / Frente C — indicador indisponível no padrão do Precision UI (o mesmo da Previsão): "—" + motivo curto.
// Nunca mostra 0. Só apresentação: quem chama já sabe que o valor não existe e diz o porquê.
export default function ValorIndisponivel({ motivo }: { motivo: string }) {
  return (
    <span className="pxan-na" data-valor-indisponivel title={`Indisponível: ${motivo}`}>
      <span className="pxan-na__traco" aria-hidden="true">—</span>
      <span className="px-sr-only">Indisponível: </span>
      <span className="pxan-na__motivo">{motivo}</span>
    </span>
  );
}

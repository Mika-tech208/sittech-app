// Foto do produto (migration 20261201110000): regras puras + redução no navegador antes do envio.
// O arquivo vai para o bucket PRIVADO `produtos-imagens` em `<produtoId>/<instante>.<ext>`; a tela lê por URL assinada temporária.

export const BUCKET_IMAGENS_PRODUTOS = "produtos-imagens";
/** lado maior da foto gravada (px): suficiente para reconhecer a peça, leve para a lista */
export const LADO_MAXIMO_IMAGEM = 800;
/** limite do arquivo ESCOLHIDO (antes da redução); o bucket aceita até 1 MB depois de reduzido */
export const TAMANHO_MAXIMO_ENTRADA = 15 * 1024 * 1024;
export const TIPOS_ACEITOS = ["image/jpeg", "image/png", "image/webp"] as const;

/** null = arquivo aceito; senão a mensagem para o usuário. */
export function validarArquivoImagem(arquivo: Pick<File, "type" | "size">): string | null {
  if (!TIPOS_ACEITOS.includes(arquivo.type as (typeof TIPOS_ACEITOS)[number])) return "Use uma foto JPG, PNG ou WebP.";
  if (arquivo.size > TAMANHO_MAXIMO_ENTRADA) return "A foto é muito grande (máximo 15 MB).";
  return null;
}

/** Caminho do arquivo no bucket. Um nome novo a cada troca evita foto antiga presa em cache. */
export function caminhoImagemProduto(produtoId: string, tipo: string, agora: number = Date.now()): string {
  const ext = tipo === "image/png" ? "png" : tipo === "image/jpeg" ? "jpg" : "webp";
  return `${produtoId}/${agora}.${ext}`;
}

/** Dimensões finais mantendo a proporção, sem ampliar foto pequena. */
export function dimensoesReduzidas(largura: number, altura: number, max: number = LADO_MAXIMO_IMAGEM): { largura: number; altura: number } {
  const maior = Math.max(largura, altura);
  if (maior <= max || maior === 0) return { largura, altura };
  const f = max / maior;
  return { largura: Math.round(largura * f), altura: Math.round(altura * f) };
}

/** Reduz a foto no navegador (canvas) e devolve WebP (ou JPEG, se o navegador não gerar WebP). */
export async function reduzirImagem(arquivo: Blob, max: number = LADO_MAXIMO_IMAGEM): Promise<Blob> {
  const bitmap = await createImageBitmap(arquivo);
  const { largura, altura } = dimensoesReduzidas(bitmap.width, bitmap.height, max);
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas indisponível");
  ctx.drawImage(bitmap, 0, 0, largura, altura);
  bitmap.close?.();
  const gerar = (tipo: string, q: number) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, tipo, q));
  const webp = await gerar("image/webp", 0.85);
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await gerar("image/jpeg", 0.85);
  if (!jpeg) throw new Error("não foi possível gerar a imagem");
  return jpeg;
}

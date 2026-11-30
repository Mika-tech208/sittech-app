"use client";

// Fotos dos produtos (bucket privado `produtos-imagens`): carrega o caminho de cada produto e gera URLs assinadas (1 h) para exibir.
// Tolerante: sem a migration (coluna/bucket ausentes) ou em erro => nenhuma foto, e a aba Produtos funciona como antes.
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/services/supabase-client";
import { BUCKET_IMAGENS_PRODUTOS, caminhoImagemProduto, reduzirImagem, validarArquivoImagem } from "@/features/produtos/imagem";

const VALIDADE_URL_SEGUNDOS = 60 * 60;

export function useImagensProdutos(pronto: boolean) {
  const [caminhos, setCaminhos] = useState<Record<string, string>>({});
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);

  const assinar = useCallback(async (mapa: Record<string, string>) => {
    const lista = Object.entries(mapa);
    if (lista.length === 0) { setUrls({}); return; }
    const { data, error } = await supabase.storage.from(BUCKET_IMAGENS_PRODUTOS).createSignedUrls(lista.map(([, c]) => c), VALIDADE_URL_SEGUNDOS);
    if (error || !data) return;
    const porCaminho = new Map(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
    setUrls(Object.fromEntries(lista.map(([id, c]) => [id, porCaminho.get(c) ?? ""]).filter(([, u]) => u)));
  }, []);

  useEffect(() => {
    if (!pronto) return;
    let montado = true;
    (async () => {
      const { data, error } = await supabase.from("produtos").select("id, imagem_path").not("imagem_path", "is", null);
      if (!montado || error || !data) return;
      const mapa = Object.fromEntries((data as { id: string; imagem_path: string }[]).map((p) => [p.id, p.imagem_path]));
      setCaminhos(mapa);
      await assinar(mapa);
    })();
    return () => { montado = false; };
  }, [pronto, assinar]);

  /** Reduz, envia e grava a foto do produto; apaga a anterior. Devolve true se gravou. */
  const salvarImagem = useCallback(async (produtoId: string, arquivo: File): Promise<boolean> => {
    setErro(null);
    const invalida = validarArquivoImagem(arquivo);
    if (invalida) { setErro(invalida); return false; }
    let blob: Blob;
    try { blob = await reduzirImagem(arquivo); } catch { setErro("Não foi possível ler a foto escolhida."); return false; }
    const caminho = caminhoImagemProduto(produtoId, blob.type);
    const envio = await supabase.storage.from(BUCKET_IMAGENS_PRODUTOS).upload(caminho, blob, { contentType: blob.type, upsert: false });
    if (envio.error) { setErro("Não foi possível enviar a foto."); return false; }
    const { error } = await supabase.from("produtos").update({ imagem_path: caminho }).eq("id", produtoId);
    if (error) {
      await supabase.storage.from(BUCKET_IMAGENS_PRODUTOS).remove([caminho]);
      setErro("Não foi possível gravar a foto no produto.");
      return false;
    }
    const anterior = caminhos[produtoId];
    if (anterior && anterior !== caminho) await supabase.storage.from(BUCKET_IMAGENS_PRODUTOS).remove([anterior]);
    const novo = { ...caminhos, [produtoId]: caminho };
    setCaminhos(novo);
    await assinar(novo);
    return true;
  }, [caminhos, assinar]);

  /** Tira a foto do produto (e apaga o arquivo). */
  const removerImagem = useCallback(async (produtoId: string): Promise<boolean> => {
    setErro(null);
    const anterior = caminhos[produtoId];
    if (!anterior) return true;
    const { error } = await supabase.from("produtos").update({ imagem_path: null }).eq("id", produtoId);
    if (error) { setErro("Não foi possível remover a foto."); return false; }
    await supabase.storage.from(BUCKET_IMAGENS_PRODUTOS).remove([anterior]);
    const novo = { ...caminhos };
    delete novo[produtoId];
    setCaminhos(novo);
    setUrls((u) => { const x = { ...u }; delete x[produtoId]; return x; });
    return true;
  }, [caminhos]);

  return { urls, erro, salvarImagem, removerImagem };
}

-- Reversão de 20261201110000_produtos_imagem.sql. ATENÇÃO: apaga o vínculo das fotos (coluna imagem_path).
-- Os ARQUIVOS no bucket não são apagados por SQL (a API de Storage é quem remove arquivos); o bucket só é removido se estiver vazio.
\set ON_ERROR_STOP on
begin;
drop policy if exists produtos_imagens_leitura on storage.objects;
drop policy if exists produtos_imagens_envio on storage.objects;
drop policy if exists produtos_imagens_troca on storage.objects;
drop policy if exists produtos_imagens_remocao on storage.objects;
delete from storage.buckets where id = 'produtos-imagens' and not exists (select 1 from storage.objects where bucket_id = 'produtos-imagens');
alter table public.produtos drop column if exists imagem_path;
notify pgrst, 'reload schema';
commit;

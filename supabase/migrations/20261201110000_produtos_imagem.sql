-- Sittech — FOTO DO PRODUTO (01/12/2026). Uma imagem por produto, para reconhecer o item na aba Produtos.
--   • produtos.imagem_path: caminho do arquivo no bucket (null = sem foto). Não entra em cálculo nenhum.
--   • bucket PRIVADO 'produtos-imagens' (máx. 1 MB por arquivo; JPEG/PNG/WebP). A tela reduz a foto para até 800 px antes de enviar.
--   • leitura: qualquer usuário ATIVO logado (o mesmo critério de produtos_select); a tela usa URLs assinadas temporárias.
--   • envio/troca/remoção: admin ou permissão 'produtos' (o mesmo critério de produtos_admin_write).
-- Reversão: supabase/rollbacks/20261201110000_rollback_produtos_imagem.sql

alter table public.produtos add column if not exists imagem_path text;
comment on column public.produtos.imagem_path is 'Caminho da foto do produto no bucket produtos-imagens (null = sem foto).';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produtos-imagens', 'produtos-imagens', false, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists produtos_imagens_leitura on storage.objects;
create policy produtos_imagens_leitura on storage.objects for select to authenticated
  using (bucket_id = 'produtos-imagens' and public.is_usuario_ativo());

drop policy if exists produtos_imagens_envio on storage.objects;
create policy produtos_imagens_envio on storage.objects for insert to authenticated
  with check (bucket_id = 'produtos-imagens' and (public.is_admin() or public.has_permissao('produtos')));

drop policy if exists produtos_imagens_troca on storage.objects;
create policy produtos_imagens_troca on storage.objects for update to authenticated
  using (bucket_id = 'produtos-imagens' and (public.is_admin() or public.has_permissao('produtos')))
  with check (bucket_id = 'produtos-imagens' and (public.is_admin() or public.has_permissao('produtos')));

drop policy if exists produtos_imagens_remocao on storage.objects;
create policy produtos_imagens_remocao on storage.objects for delete to authenticated
  using (bucket_id = 'produtos-imagens' and (public.is_admin() or public.has_permissao('produtos')));

notify pgrst, 'reload schema';

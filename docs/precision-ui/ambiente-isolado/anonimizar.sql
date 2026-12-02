-- Anonimiza o banco sittech_e2e (cópia de sittech_isolado). NUNCA rodar em outro banco.
do $$ begin if current_database() <> 'sittech_e2e' then raise exception 'TRAVA: só em sittech_e2e'; end if; end $$;
set session_replication_role = replica;  -- sem gatilhos de auditoria/append-only durante a anonimização
alter table escala_relatorios drop constraint escala_relatorio_conteudo_confere, drop constraint escala_relatorio_hash_confere;
create temp table mapa(real text primary key, pseudo text not null);
-- pessoas: funcionários e usuários (nome completo e primeiro nome com >= 4 letras)
insert into mapa select nome, 'Funcionário ' || lpad(row_number() over (order by id)::text, 2, '0') from funcionarios where nome is not null and length(trim(nome)) > 0 on conflict do nothing;
insert into mapa select nome, case when papel='admin' then 'Admin E2E ' else 'Usuário E2E ' end || row_number() over (partition by papel order by id) from usuarios where nome is not null and length(trim(nome)) > 0 on conflict do nothing;
insert into mapa select split_part(real,' ',1), split_part(pseudo,' ',1) || ' ' || split_part(pseudo,' ',2) || ' ' || split_part(pseudo,' ',3)
  from mapa where length(split_part(real,' ',1)) >= 4 and position(' ' in real) > 0 on conflict do nothing;
do $$
declare r record; m record; n int := 0;
begin
  for r in select c.table_name, c.column_name, c.data_type from information_schema.columns c join information_schema.tables t using (table_schema, table_name)
           where c.table_schema='public' and t.table_type='BASE TABLE' and c.data_type in ('text','character varying','jsonb','json') loop
    for m in select real, pseudo from mapa order by length(real) desc loop
      if r.data_type in ('jsonb','json') then
        execute format('update public.%I set %I = regexp_replace(%I::text, %L, %L, %L)::%s where %I::text ~* %L', r.table_name, r.column_name, r.column_name, '\m'||m.real||'\M', m.pseudo, 'gi', r.data_type, r.column_name, '\m'||m.real||'\M');
      else
        execute format('update public.%I set %I = regexp_replace(%I, %L, %L, %L) where %I ~* %L', r.table_name, r.column_name, r.column_name, '\m'||m.real||'\M', m.pseudo, 'gi', r.column_name, '\m'||m.real||'\M');
      end if;
      get diagnostics n = row_count;
    end loop;
  end loop;
end $$;
-- e-mails de login sintéticos e estáveis por papel
update usuarios u set email = x.e from (select id, case when papel='admin' then 'admin' else 'usuario' end || row_number() over (partition by papel order by id) || '@e2e.invalid' e from usuarios) x where x.id = u.id;
update auth.users a set email = u.email from usuarios u where u.auth_user_id = a.id;
-- efeitos externos: nenhuma assinatura de push real, nenhum histórico de perguntas à IA, nenhum PDF com dados reais
delete from push_notificacoes_ocorrencia; delete from push_subscriptions;
update intelligence_audit_log set pergunta = '[anonimizado]';
update escala_relatorio_pdfs set pdf = convert_to('%PDF-1.4 anonimizado', 'UTF8');
-- observações livres podem conter nomes não cadastrados
do $$ declare r record; begin
  for r in select table_name, column_name from information_schema.columns where table_schema='public' and column_name in ('observacao','observacoes') and data_type in ('text','character varying')
           and table_name in (select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE') loop
    execute format('update public.%I set %I = ''[observação anonimizada]'' where %I is not null and length(%I) > 0', r.table_name, r.column_name, r.column_name, r.column_name);
  end loop; end $$;
update escala_relatorios set conteudo_canonico = conteudo::text where conteudo_canonico is distinct from conteudo::text and conteudo = conteudo_canonico::jsonb is not true;
update escala_relatorios set hash_sha256 = encode(sha256(convert_to(conteudo_canonico, 'utf8')), 'hex');
alter table escala_relatorios add constraint escala_relatorio_conteudo_confere check (conteudo = conteudo_canonico::jsonb),
  add constraint escala_relatorio_hash_confere check (hash_sha256 = encode(sha256(convert_to(conteudo_canonico, 'utf8'::name)), 'hex'));
set session_replication_role = origin;
-- conferência: nenhum nome real restante (conta, sem exibir)
do $$ begin if (select count(*) from mapa m where exists (select 1 from funcionarios f where f.nome ~* ('\m'||m.real||'\M')) or exists (select 1 from usuarios u where u.nome ~* ('\m'||m.real||'\M'))) > 0 then raise exception 'ANONIMIZACAO FALHOU: restam nomes reais'; end if; end $$;

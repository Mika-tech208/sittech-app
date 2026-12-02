-- REVERSÃO da etapa 2 (trechos 4, 3 e 0 de proposta-reversao.sql). Exige a etapa 3 já revertida.
-- 4. invólucros removidos; corpo original volta ao nome original com o ACL original {postgres, authenticated}
drop function public.abrir_ocorrencia_maquina(uuid, uuid, uuid, uuid, text);
alter function public.abrir_ocorrencia_maquina__nucleo(uuid, uuid, uuid, uuid, text) rename to abrir_ocorrencia_maquina;
grant execute on function public.abrir_ocorrencia_maquina(uuid, uuid, uuid, uuid, text) to authenticated;
drop function public.editar_apontamento_producao(uuid, uuid, uuid, numeric, numeric, text, text, jsonb);
alter function public.editar_apontamento_producao__nucleo(uuid, uuid, uuid, numeric, numeric, text, text, jsonb) rename to editar_apontamento_producao;
grant execute on function public.editar_apontamento_producao(uuid, uuid, uuid, numeric, numeric, text, text, jsonb) to authenticated;
drop function public.calcular_valor_atribuido_operacao(uuid, uuid, text);
alter function public.calcular_valor_atribuido_operacao__nucleo(uuid, uuid, text) rename to calcular_valor_atribuido_operacao;
grant execute on function public.calcular_valor_atribuido_operacao(uuid, uuid, text) to authenticated;
drop function public.calcular_custo_hora_operacao_vigente(uuid);
alter function public.calcular_custo_hora_operacao_vigente__nucleo(uuid) rename to calcular_custo_hora_operacao_vigente;
grant execute on function public.calcular_custo_hora_operacao_vigente(uuid) to authenticated;

-- 3. auditoria sem carimbo
drop trigger if exists trg_auditoria_carimbar_autor on public.auditoria;
drop function if exists public.auditoria_carimbar_autor();

-- 0. auxiliares
drop function if exists public.autz_exigir(text, text[]);
drop function if exists public.autz_tem(text[]);
drop function if exists public.autz_contexto_interno();

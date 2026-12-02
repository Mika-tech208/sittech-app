// Frente 5 — valida os motores com as flags LIGADAS só no banco de testes local (sittech_e2e).
// Pré-requisito: ambiente local no ar (Postgres WSL, PostgREST, gateway, Next dev 3100).
// Fluxo: recria o banco → prova isolamento → liga flags (registrando originais) → gera escala → regera e confere congelamento
// → fechamento físico (abrir/confirmar) → reabertura autorizada × não autorizada → restaura flags e confere.
// Uso: node e2e/motores/validar-motores.mjs   (saída em e2e/.local/motores-resultado.json; resumo no console)
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";

const MOTIVO = process.env.FECH_MOTIVO || "falta_operador";
const FD = process.env.FECH_DATA || "2026-12-02", FP = process.env.FECH_PER || "m1";
const APP = "http://127.0.0.1:3100", GW = "http://127.0.0.1:54321", SEMANA = "2026-11-30";
const env = Object.fromEntries(fs.readFileSync("e2e/.env.e2e.local", "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const wsl = (args) => execFileSync("wsl.exe", ["-d", "Ubuntu-24.04", "--", ...args], { encoding: "utf8" });
const sql = (q) => wsl(["psql", "-X", "-At", "-h", "/tmp", "-p", "55432", "-U", "postgres", "-d", "sittech_e2e", "-v", "ON_ERROR_STOP=1", "-c", q]).trim();
const sqlArq = (a) => wsl(["psql", "-X", "-At", "-h", "/tmp", "-p", "55432", "-U", "postgres", "-d", "sittech_e2e", "-v", "ON_ERROR_STOP=1", "-f", a]).trim();
const token = async (email) => (await (await fetch(`${GW}/auth/v1/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: env.E2E_SENHA_TESTE }) })).json()).access_token;
const api = async (t, caminho, corpo) => { const r = await fetch(APP + caminho, { method: corpo === undefined ? "GET" : "POST", headers: { "content-type": "application/json", authorization: `Bearer ${t}` }, body: corpo === undefined ? undefined : JSON.stringify(corpo) }); return { status: r.status, corpo: await r.json().catch(() => null) }; };
const hash = (s) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 16);
const res = { inicio: new Date().toISOString(), etapas: [] };
const etapa = (nome, dados) => { res.etapas.push({ nome, ...dados }); console.log(`• ${nome}:`, JSON.stringify(dados).slice(0, 400)); };

// 0) banco novo + isolamento comprovado
wsl(["bash", "/mnt/c/dev/pg-isolado-fase0/e2e/criar-e2e.sh"]);
for (let i = 0; i < 30; i++) { const s = await fetch(`${GW}/__saude`).then((r) => r.json()).catch(() => null); if (s?.postgrest === 200) break; await new Promise((r) => setTimeout(r, 1000)); }
etapa("isolamento", { banco: sql("select current_database()"), tcp_postgres: sql("show listen_addresses") || "(nenhum: só socket)", app: APP, supabase_url_do_app: fs.readFileSync(".env.development.local", "utf8").match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/)[1] });

// 1) flags
etapa("flags-ligadas", { valores: sqlArq("/mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/motores/flags-ligar.sql").split("\n").filter((l) => l.includes("|")) });
const admin = await token("admin1@e2e.invalid"), fech = await token("usuario2@e2e.invalid"), semperm = await token("semperm@e2e.invalid");

// 2) gerar escala
const dias = () => sql(`select count(*) from escala_producao_dias where data between '${SEMANA}' and '2026-12-06'`);
const aloc = () => sql(`select count(*) from escala_producao_alocacoes a join escala_producao_dias d on d.data=a.data where a.data between '${SEMANA}' and '2026-12-06'`);
const g1 = await api(admin, "/api/escala/gerar", { semana_inicio: SEMANA });
etapa("gerar", { status: g1.status, ok: g1.corpo?.ok, aviso: g1.corpo?.aviso ?? null, erro: g1.corpo?.erro ?? null, alocacoesGravadas: g1.corpo?.alocacoesGravadas ?? null, dias: dias(), alocacoes: aloc() });
const gSemPerm = await api(semperm, "/api/escala/gerar", { semana_inicio: SEMANA });
etapa("gerar-sem-permissao", { status: gSemPerm.status });

// 3) regerar: períodos já iniciados (relógio real do servidor) não podem mudar
const congelados = () => sql(`select string_agg(a.data||'|'||a.periodo_id||'|'||coalesce(a.maquina_id::text,'')||'|'||coalesce(a.funcionario_id::text,'')||'|'||coalesce(a.produto_id::text,''), ';' order by 1) from escala_producao_alocacoes a where a.data < (now() at time zone 'America/Sao_Paulo')::date`);
const antes = congelados();
const g2 = await api(admin, "/api/escala/gerar", { semana_inicio: SEMANA });
const depois = congelados();
etapa("regerar", { status: g2.status, ok: g2.corpo?.ok, erro: g2.corpo?.erro ?? null, aviso: g2.corpo?.aviso ?? null, passado_hash_antes: hash(antes || ""), passado_hash_depois: hash(depois || ""), passado_igual: antes === depois, dias: dias(), alocacoes: aloc() });

// 4) fechamento físico de um período já encerrado (02/12 M1) — perfil com escala_fechamento × sem permissão
const ab = await api(fech, "/api/escala/fechamento/abrir", { data: FD, periodo_id: FP, dispositivo: "e2e" });
etapa("fechamento-abrir", { status: ab.status, ok: ab.corpo?.ok ?? false, erro: ab.corpo?.erro ?? null, erros: (ab.corpo?.erros ?? []).map((e) => e.codigo), buffers: ab.corpo?.buffers?.length ?? 0, postos: ab.corpo?.postos?.length ?? 0, alertas: (ab.corpo?.alertas ?? []).map((a) => a.codigo) });
const abSem = await api(semperm, "/api/escala/fechamento/abrir", { data: FD, periodo_id: FP });
etapa("fechamento-abrir-sem-permissao", { status: abSem.status });
if (ab.corpo?.ok) {
  // Postos pendentes: lança "sem produção" em cada um pela MESMA RPC da tela (registrar_sem_producao_retroativo), como o operador faria.
  if (process.env.FECH_LANCAR_PENDENTES) {
    const pend = (ab.corpo.postos ?? []).filter((p) => p.status === "pendente");
    let ok = 0, falhas = [];
    for (const posto of pend) {
      const r = await fetch(`${GW}/rest/v1/rpc/registrar_sem_producao_retroativo`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${fech}`, apikey: fech },
        body: JSON.stringify({ p_maquina_id: posto.maquina_id ?? posto.maquinaId, p_motivo_sem_producao: MOTIVO, p_idempotency_key: crypto.randomUUID(), p_data: FD, p_periodo_id: FP, p_descricao_sem_producao: null }) });
      if (r.ok) ok++; else falhas.push((await r.text()).slice(0, 160));
    }
    etapa("lancar-pendentes", { postos: pend.length, gravados: ok, falhas: falhas.slice(0, 3) });
    const ab2 = await api(fech, "/api/escala/fechamento/abrir", { data: FD, periodo_id: FP, dispositivo: "e2e" });
    if (ab2.corpo?.ok) ab.corpo = ab2.corpo;
  }
  const buffers = (ab.corpo.buffers ?? []).map((b) => ({ buffer_id: b.buffer_id ?? b.id, fisico: Math.round(Number(b.estimado ?? 0)), motivo: null }));
  const cf = await api(fech, "/api/escala/fechamento/confirmar", { data: FD, periodo_id: FP, chave: ab.corpo.abertura_id, buffers, confirmou_diferenca_grande: true });
  etapa("fechamento-confirmar", { status: cf.status, ok: cf.corpo?.ok, estado: cf.corpo?.estado ?? null, mensagem: cf.corpo?.mensagem ?? cf.corpo?.erro ?? null, erros: (cf.corpo?.erros ?? []).map((e) => e.codigo), exigeConfirmacao: cf.corpo?.exigeConfirmacao ?? [] });
  const est = await api(fech, `/api/escala/fechamento/estado?data=${FD}&periodo_id=${FP}`);
  etapa("fechamento-estado", { status: est.status, fechado: est.corpo?.fechado, estado: est.corpo?.estado ?? null });
}

// 5) reabertura: autorizado (escala_fechamento) × não autorizado
const rSem = await api(semperm, "/api/escala/fechamento/reabrir", { data: FD, periodo_id: FP, motivo: "teste e2e sem permissão" });
const rSup = await api(await token("usuario1@e2e.invalid"), "/api/escala/fechamento/reabrir", { data: FD, periodo_id: FP, motivo: "teste e2e supervisao sem fechamento" });
const rOk = await api(fech, "/api/escala/fechamento/reabrir", { data: FD, periodo_id: FP, motivo: "teste e2e reabertura autorizada" });
etapa("reabrir", { sem_permissao: rSem.status, supervisao_sem_escala_fechamento: rSup.status, autorizado: { status: rOk.status, ok: rOk.corpo?.ok ?? null, erro: rOk.corpo?.erro ?? null } });

// 6) restaurar flags e conferir
etapa("flags-restauradas", { valores: sqlArq("/mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/motores/flags-restaurar.sql").split("\n").filter((l) => l.includes("|")) });
const manual = await api(admin, "/api/escala/gerar", { semana_inicio: SEMANA });
etapa("pos-restauracao-gerar", { status: manual.status, erro: manual.corpo?.erro ?? null });
res.fim = new Date().toISOString();
fs.writeFileSync("e2e/.local/motores-resultado.json", JSON.stringify(res, null, 2));

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, Moon, Sun, X, PanelLeftClose, PanelLeftOpen, KeyRound, LogOut } from "lucide-react";
import { podeVerPainelFinanceiro } from "@/lib/permissoes";
import { podeVerCustoPessoal } from "@/lib/precoVenda";
import { useTema } from "@/hooks/useTema";
import { PrecisionRoot } from "@/components/precision";
import { archivo } from "@/components/precision/fonts";
import {
  contextosVisiveis, gruposDoContexto, itensAdministracao, itemAtual, entradaDoContexto, iniciais,
  CONTEXTOS, type ContextoId, type ItemNav,
} from "@/components/shell/navegacao/mapa";
import { definirSlotTopo } from "@/components/shell/navegacao/slotTopo";
import "@/components/shell/navegacao/navegacao.css";

// Logotipo oficial (skill sittech-marca: horizontal verde + branco para fundo escuro), o MESMO arquivo já
// publicado em public/brand e usado na TV. A barra superior é sempre grafite, então é sempre esta versão.
// O menu recolhido não mostra logotipo (nada de recorte do PNG).
const LOGO_BARRA = "/brand/sittech-horizontal-verde-branco.png";

export interface GruposAbertos {
  gestao: boolean;
  financeiro: boolean;
  planejamento: boolean;
  producaoReal: boolean;
  escala: boolean;
  administracao: boolean;
}

export interface SidebarProps {
  tema: "dark" | "light";
  abaAtiva: string;
  onNavigateTab: (key: string) => void;
  /** Mantidos por compatibilidade (o menu novo não tem acordeão: mostra o contexto inteiro). */
  gruposAbertos: GruposAbertos;
  toggleGrupo: (grupo: keyof GruposAbertos) => void;
  // Aceita tanto o `Usuario` do blob local (monólito) quanto o `UsuarioLogado`
  // do Supabase Auth (rotas migradas). `permissoes` vem vazio/ausente pra
  // quem ainda não carregou (trata como "sem nenhuma", nunca libera à toa).
  usuarioLogado: { papel: "admin" | "usuario"; permissoes?: string[]; nome?: string } | null;
  metaSemanalUsaPrevisto: boolean;
  metaInvalida: boolean;
  metaSemanalFinal: number;
  formatBRL: (v: number) => string;
  onMetaClick: () => void;
  onAbrirMinhaConta: () => void;
  onSair: () => void;
  // Recolher/expandir o menu lateral no desktop (≥1024 px) — mesmo estado de useSidebarState.
  recolhida: boolean;
  onToggleRecolhida: () => void;
  // Gaveta (tablet e smartphone, <1024 px). Pode ser aberta pela página (estado de useSidebarState) ou pelo
  // botão de menu da própria barra superior.
  gavetaAberta: boolean;
  onFecharGaveta: () => void;
}

const FOCAVEIS = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
const emGaveta = () => typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches;

function MenuUsuario({
  usuarioLogado, onAbrirMinhaConta, onSair, admin, onNavegar,
}: {
  usuarioLogado: SidebarProps["usuarioLogado"];
  onAbrirMinhaConta: () => void;
  onSair: () => void;
  admin: ItemNav[];
  onNavegar: (item: ItemNav) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") { setAberto(false); botaoRef.current?.focus(); }
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    ref.current?.querySelector<HTMLElement>(".pxn-usuario-menu button")?.focus();
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [aberto]);

  const papel = usuarioLogado?.papel === "admin" ? "Administrador" : "Usuário";
  const fechar = () => setAberto(false);

  return (
    <div className="pxn-usuario" ref={ref}>
      <button
        ref={botaoRef} type="button" className="pxn-usuario-btn" onClick={() => setAberto((v) => !v)}
        aria-haspopup="true" aria-expanded={aberto} aria-label={`Conta: ${usuarioLogado?.nome || "usuário"}`}
      >
        <span className="pxn-avatar" aria-hidden="true">{iniciais(usuarioLogado?.nome)}</span>
        <span className="pxn-usuario-id">
          <b>{usuarioLogado?.nome || "Conta"}</b>
          <small>{papel}</small>
        </span>
        <ChevronDown size={16} aria-hidden="true" className="pxn-usuario-chevron" />
      </button>
      {aberto && (
        <div className="pxn-usuario-menu" role="group" aria-label="Menu do usuário">
          <p className="pxn-usuario-menu-nome">{usuarioLogado?.nome || "Conta"}<small>{papel}</small></p>
          <button type="button" onClick={() => { fechar(); onAbrirMinhaConta(); }}><KeyRound size={16} aria-hidden="true" />Minha conta</button>
          {admin.length > 0 && <p className="pxn-usuario-menu-grupo">Administração</p>}
          {admin.map((i) => {
            const Icone = i.icone;
            return <button key={i.id} type="button" onClick={() => { fechar(); onNavegar(i); }}><Icone size={16} aria-hidden="true" />{i.rotulo}</button>;
          })}
          <button type="button" className="pxn-usuario-sair" onClick={() => { fechar(); onSair(); }}><LogOut size={16} aria-hidden="true" />Sair</button>
        </div>
      )}
    </div>
  );
}

// Precision UI — Fase 3: navegação global (barra superior grafite com os 3 contextos + menu lateral contextual).
// Mesmo componente e mesmas props de antes para o monólito legado e para todas as rotas migradas — por isso
// nenhuma página precisou mudar. Visibilidade de cada item: src/components/shell/navegacao/mapa.ts (cópia
// literal das regras do menu anterior). O menu não substitui as guardas das páginas nem a RLS.
export default function Sidebar({
  tema, abaAtiva, onNavigateTab, usuarioLogado,
  metaSemanalUsaPrevisto, metaInvalida, metaSemanalFinal, formatBRL, onMetaClick,
  onAbrirMinhaConta, onSair, recolhida, onToggleRecolhida, gavetaAberta, onFecharGaveta,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [, definirTema] = useTema();

  const atual = itemAtual(pathname, abaAtiva);
  const ctxsVisiveis = contextosVisiveis(usuarioLogado);
  const ctxDaRota: ContextoId = atual?.contexto ?? "gestao";
  const rotaNoContextoVisivel = ctxsVisiveis.some((c) => c.id === ctxDaRota);
  // contexto destacado na barra: o da rota (se o usuário tem algum item nele)
  const ctxAtivo: ContextoId | null = rotaNoContextoVisivel ? ctxDaRota : null;
  // contexto cujo menu aparece na lateral
  const ctxMenu: ContextoId = ctxAtivo ?? ctxsVisiveis[0]?.id ?? "gestao";

  const [gavetaLocal, setGavetaLocal] = useState(false);
  const [ctxGaveta, setCtxGaveta] = useState<ContextoId | null>(null);
  const aberta = gavetaAberta || gavetaLocal;
  const ctxLista: ContextoId = aberta && ctxGaveta && ctxsVisiveis.some((c) => c.id === ctxGaveta) ? ctxGaveta : ctxMenu;

  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);

  const fecharGaveta = useCallback(() => {
    setGavetaLocal(false);
    setCtxGaveta(null);
    onFecharGaveta();
  }, [onFecharGaveta]);

  function abrirGaveta(ctx?: ContextoId) {
    setCtxGaveta(ctx ?? null);
    setGavetaLocal(true);
  }

  // Gaveta: foco preso dentro dela, Esc fecha e devolve o foco ao botão de menu.
  useEffect(() => {
    if (!aberta || !emGaveta()) return;
    const nav = navRef.current;
    const focaveis = () => Array.from(nav?.querySelectorAll<HTMLElement>(FOCAVEIS) ?? []).filter((el) => el.offsetParent !== null);
    const lista0 = focaveis();
    (lista0.find((el) => el.matches(".pxn-cx-aba[aria-pressed='true'], [aria-current='page']")) ?? lista0[0])?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        fecharGaveta();
        menuBtnRef.current?.focus();
        return;
      }
      if (e.key !== "Tab") return;
      const lista = focaveis();
      if (lista.length === 0) return;
      const primeiro = lista[0];
      const ultimo = lista[lista.length - 1];
      if (e.shiftKey && (document.activeElement === primeiro || !nav?.contains(document.activeElement))) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && (document.activeElement === ultimo || !nav?.contains(document.activeElement))) {
        e.preventDefault();
        primeiro.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [aberta, fecharGaveta]);

  function navegar(item: ItemNav) {
    if (aberta) fecharGaveta();
    if (item.href) router.push(item.href);
    else onNavigateTab(item.id);
  }

  function escolherContexto(ctx: ContextoId) {
    if (emGaveta() && ctx === ctxAtivo) { abrirGaveta(ctx); return; }
    if (ctx === ctxAtivo) return;
    const destino = entradaDoContexto(ctx, usuarioLogado);
    if (destino) navegar(destino);
  }

  const admin = itensAdministracao(usuarioLogado);
  const grupos = gruposDoContexto(ctxLista, usuarioLogado);
  const nomeCtxLista = CONTEXTOS.find((c) => c.id === ctxLista)?.nome ?? "";
  // V15: card "Meta semanal R$" = painel financeiro => só admin/Financeiro (a mesma função do Início da main).
  const mostrarMeta = podeVerPainelFinanceiro(usuarioLogado);

  function renderItem(item: ItemNav, classe = "pxn-item") {
    const ativo = atual?.id === item.id;
    const Icone = item.icone;
    const props = {
      className: `${classe}${ativo ? " is-ativo" : ""}`,
      "aria-current": ativo ? ("page" as const) : undefined,
      title: recolhida ? item.rotulo : undefined,
      "data-nav-item": item.id,
    };
    const conteudo = (
      <>
        <Icone size={18} aria-hidden="true" className="pxn-item-icone" />
        <span className="pxn-item-rotulo">{item.rotulo}</span>
      </>
    );
    if (item.href) {
      return (
        // Fase 10 (desempenho): sem pré-carregamento automático das ~18 rotas do menu a cada tela aberta (a main fazia 2–8).
        // A navegação continua a mesma (Link do Next); só deixa de baixar as rotas que o usuário não abriu.
        <Link key={item.id} href={item.href} prefetch={false} {...props} onClick={() => { if (aberta) fecharGaveta(); }}>
          {conteudo}
        </Link>
      );
    }
    return (
      <button key={item.id} type="button" {...props} onClick={() => { if (aberta) fecharGaveta(); onNavigateTab(item.id); }}>
        {conteudo}
      </button>
    );
  }

  return (
    <PrecisionRoot theme={tema} fontClassName={archivo.variable} className={`pxn-shell${recolhida ? " pxn-recolhida" : ""}${aberta ? " pxn-gaveta-aberta" : ""}`}>
      <header className="pxn-topo">
        <button
          ref={menuBtnRef} type="button" className="pxn-icone-btn pxn-menu-btn"
          onClick={() => (aberta ? fecharGaveta() : abrirGaveta())}
          aria-label={aberta ? "Fechar menu" : "Abrir menu"} aria-expanded={aberta} aria-controls="pxn-lateral"
        >
          {aberta ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element -- logotipo oficial em PNG (arquivo da marca, sem otimização) */}
        <img src={LOGO_BARRA} alt="Sittech soluções industriais" className="pxn-logo" width={132} height={30} />
        <nav className="pxn-contextos" aria-label="Contexto de trabalho">
          {ctxsVisiveis.map((c) => (
            <button
              key={c.id} type="button" className={`pxn-contexto${c.id === ctxAtivo ? " is-ativo" : ""}`}
              aria-current={c.id === ctxAtivo ? "true" : undefined} data-contexto={c.id}
              onClick={() => escolherContexto(c.id)}
            >
              <span className="pxn-contexto-nome">{c.nome}</span>
              <span className="pxn-contexto-curto" aria-hidden="true">{c.curto}</span>
            </button>
          ))}
        </nav>
        <span className="pxn-topo-espaco" />
        <div className="pxn-topo-acoes" ref={definirSlotTopo} />
        <button
          type="button" className="pxn-icone-btn" onClick={() => definirTema((t) => (t === "dark" ? "light" : "dark"))}
          aria-label={tema === "dark" ? "Tema claro" : "Tema escuro"} title={tema === "dark" ? "Tema claro" : "Tema escuro"}
        >
          {tema === "dark" ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
        </button>
        <MenuUsuario usuarioLogado={usuarioLogado} onAbrirMinhaConta={onAbrirMinhaConta} onSair={onSair} admin={admin} onNavegar={navegar} />
      </header>

      {aberta && <div className="pxn-fundo" onClick={fecharGaveta} aria-hidden="true" />}

      <nav
        id="pxn-lateral" ref={navRef} className="pxn-lateral" aria-label={`Módulos de ${nomeCtxLista}`}
        {...(aberta ? { role: "dialog", "aria-modal": true } : {})}
      >
        <div className="pxn-gaveta-cx" role="group" aria-label="Contexto">
          {ctxsVisiveis.map((c) => (
            <button
              key={c.id} type="button" className="pxn-cx-aba" aria-pressed={c.id === ctxLista}
              onClick={() => setCtxGaveta(c.id)}
            >
              {c.curto}
            </button>
          ))}
        </div>
        {/* Refinamento 03/12: "Recolher menu" sobe para a linha do nome do contexto (libera uma linha no rodapé). */}
        <div className="pxn-lateral-topo">
          <p className="pxn-ctx-nome">{nomeCtxLista}</p>
          <button
            type="button" className="pxn-recolher" onClick={onToggleRecolhida}
            aria-label={recolhida ? "Expandir menu" : "Recolher menu"} title={recolhida ? "Expandir menu" : "Recolher menu"}
          >
            {recolhida ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
          </button>
        </div>

        <div className="pxn-itens">
          {grupos.map((g, gi) => (
            <div className="pxn-grupo" key={g.grupo ?? `sem-grupo-${gi}`}>
              {g.grupo && <p className="pxn-grupo-rotulo">{g.grupo}</p>}
              {g.itens.map((i) => renderItem(i))}
            </div>
          ))}
        </div>

        <div className="pxn-rodape">
          {admin.length > 0 && (
            <div className="pxn-admin">
              <p className="pxn-grupo-rotulo">Administração</p>
              <div className="pxn-admin-itens">{admin.map((i) => renderItem(i, "pxn-item pxn-item-admin"))}</div>
            </div>
          )}
          {mostrarMeta && (
            <button type="button" className="pxn-meta" onClick={() => { if (aberta) fecharGaveta(); onMetaClick(); }}>
              <span className="pxn-meta-linha">Meta semanal <b>{metaSemanalUsaPrevisto || (!metaInvalida && podeVerCustoPessoal(usuarioLogado)) ? formatBRL(metaSemanalFinal) : "—"}</b></span>
              <span className="pxn-meta-barra" aria-hidden="true"><span /></span>
              <span className="pxn-meta-sub">da previsão já lançada</span>
            </button>
          )}
        </div>
      </nav>
    </PrecisionRoot>
  );
}

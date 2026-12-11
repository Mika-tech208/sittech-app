"use client";
// A3: alocação da semana calculada NO SERVIDOR (POST /api/capacidade/alocacao) para quem não calcula localmente.
// `chave` muda sempre que algo do planejamento da semana muda na tela (itens, máquinas indisponíveis, dias) => recalcula.
import { useEffect, useState } from "react";
import { supabase } from "@/services/supabase-client";
import type { RespostaAlocacaoProtegida } from "@/features/capacidade/alocacaoProtegida";

export type EstadoAlocacaoProtegida =
  | { estado: "inativo" }
  | { estado: "carregando" }
  | { estado: "erro" }
  | { estado: "ok"; resposta: RespostaAlocacaoProtegida };

export function useAlocacaoProtegida(ativo: boolean, semana: string, chave: string): EstadoAlocacaoProtegida {
  const [lido, setLido] = useState<{ pedido: string; r: EstadoAlocacaoProtegida } | null>(null);
  const pedido = `${semana}|${chave}`;
  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    (async () => {
      let r: EstadoAlocacaoProtegida = { estado: "erro" };
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (token) {
          const resp = await fetch("/api/capacidade/alocacao", {
            method: "POST",
            cache: "no-store",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ semana_inicio: semana }),
          });
          const json = resp.ok ? await resp.json() : null;
          if (json?.ok) {
            const { ok, ...resposta } = json;
            void ok;
            r = { estado: "ok", resposta: resposta as RespostaAlocacaoProtegida };
          }
        }
      } catch {
        r = { estado: "erro" };
      }
      if (vivo) setLido({ pedido, r });
    })();
    return () => { vivo = false; };
  }, [ativo, semana, pedido]);
  if (!ativo) return { estado: "inativo" };
  return lido?.pedido === pedido ? lido.r : { estado: "carregando" };
}

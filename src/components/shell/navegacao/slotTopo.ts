"use client";

// Ponto de encaixe da barra superior. O Sidebar (que já recebe usuário, conta, meta e gaveta) desenha a barra;
// o TopBarActions (que já recebe modo privado e o usuário do gatilho da Intelligence) encaixa ali, por portal,
// o gatilho da Intelligence e o "ocultar valores". Assim nenhuma página precisa mudar: as duas peças continuam
// recebendo exatamente as mesmas props de antes.

import { useSyncExternalStore } from "react";

let alvo: HTMLElement | null = null;
const ouvintes = new Set<() => void>();

export function definirSlotTopo(el: HTMLElement | null) {
  if (el === alvo) return;
  alvo = el;
  ouvintes.forEach((o) => o());
}

export function useSlotTopo(): HTMLElement | null {
  return useSyncExternalStore(
    (o) => { ouvintes.add(o); return () => { ouvintes.delete(o); }; },
    () => alvo,
    () => null
  );
}

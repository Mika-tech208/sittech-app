import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

const { perfil, signOut } = vi.hoisted(() => ({
  perfil: { atual: null as null | Record<string, unknown> },
  signOut: vi.fn(async () => ({ error: null })),
}));

vi.mock("@/services/supabase-client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: null } })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signInWithPassword: vi.fn(async () => ({ data: { session: { user: { id: "auth-1" } } }, error: null })),
      signOut,
    },
    from: vi.fn(() => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: perfil.atual, error: null }) }) }),
    })),
  },
}));

import { useAuthSession, MENSAGEM_ACESSO_INDISPONIVEL } from "../useAuthSession";

async function entrar() {
  const { result } = renderHook(() => useAuthSession());
  await waitFor(() => expect(result.current.restaurandoSessao).toBe(false));
  act(() => {
    result.current.setLoginUsuario("x@homologacao.sittech.test");
    result.current.setLoginSenha("qualquer");
  });
  await act(async () => { await result.current.handleLogin(); });
  return result;
}

describe("mensagem de acesso indisponível", () => {
  beforeEach(() => signOut.mockClear());

  it("conta desativada: mensagem genérica, sem dizer que está inativa", async () => {
    perfil.atual = { id: "u1", auth_user_id: "auth-1", nome: "T", email: "x", papel: "usuario", ativo: false };
    const r = await entrar();
    expect(r.current.loginErro).toBe(MENSAGEM_ACESSO_INDISPONIVEL);
    expect(r.current.autenticado).toBe(false);
    expect(signOut).toHaveBeenCalled();
  });

  it("sem perfil: a mesma mensagem (não revela se a conta existe)", async () => {
    perfil.atual = null;
    const r = await entrar();
    expect(r.current.loginErro).toBe(MENSAGEM_ACESSO_INDISPONIVEL);
    expect(r.current.autenticado).toBe(false);
  });

  it("texto aprovado", () => {
    expect(MENSAGEM_ACESSO_INDISPONIVEL).toBe("Acesso indisponível. Entre em contato com o administrador do sistema.");
  });
});

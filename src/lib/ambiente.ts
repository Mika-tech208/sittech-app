// Fase 9 (Frente I §9, implementada na rc2): faixa "AMBIENTE DE TESTE" em qualquer app que NÃO aponte para o Supabase de
// produção. A decisão usa só a URL pública do Supabase (NEXT_PUBLIC_SUPABASE_URL, embutida no build); o ref de PROD já é
// público (aparece no bundle de produção). Em PROD a faixa nunca aparece; em Preview/DEV/local ela aparece sempre.
export const SUPABASE_PROD_REF = "qcmottqryawyrghdepel";

/** true quando a URL do Supabase não é a de produção (inclusive ausente: o app não estaria em PROD). */
export function ehAmbienteDeTeste(urlSupabase: string | undefined | null): boolean {
  if (!urlSupabase) return true;
  try {
    return new URL(urlSupabase).hostname !== `${SUPABASE_PROD_REF}.supabase.co`;
  } catch {
    return true;
  }
}

// Identificador da versão publicada (sem dados sensíveis). Usado pelo
// AvisoNovaVersao para avisar abas abertas antes de uma publicação que
// precisam recarregar a página. Nunca em cache.
import { NextResponse } from "next/server";

export function GET() {
  const versao =
    process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? "local";
  return NextResponse.json(
    { versao },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

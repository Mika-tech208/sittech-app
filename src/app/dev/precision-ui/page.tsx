"use client";

// Precision UI — catálogo de DEV do design system (Fase 1 / Frente A). Sem banco, sem login, dados 100% sintéticos.
// Em produção nunca renderiza (notFound()), mesmo padrão de /dev/tv-metas e /dev/fechamento.
// ?tema=escuro · ?secao=<id> isola uma seção (ids na barra do catálogo) · ?densidade=compacta
import { notFound } from "next/navigation";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Catalogo from "./Catalogo";

if (process.env.NODE_ENV === "production") {
  notFound();
}

function ComParametros() {
  const sp = useSearchParams();
  return (
    <Catalogo
      temaInicial={sp.get("tema") === "escuro" ? "dark" : "light"}
      secao={sp.get("secao")}
      densidadeInicial={sp.get("densidade") === "compacta" ? "compact" : "comfortable"}
    />
  );
}

export default function PrecisionUiCatalogoPage() {
  return (
    <Suspense fallback={null}>
      <ComParametros />
    </Suspense>
  );
}

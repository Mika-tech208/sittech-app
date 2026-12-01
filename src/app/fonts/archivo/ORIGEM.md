# Archivo — origem dos arquivos

| Campo | Valor |
|---|---|
| Família | Archivo (variável: `wdth` 62–125, `wght` 100–900) |
| Repositório oficial | https://github.com/google/fonts — pasta `ofl/archivo` |
| Commit fixado | `95f4904fc8bcf26d3420fe315560c96417c6dec7` (último commit que tocou `ofl/archivo`, 2026-03-03T14:34:37Z) |
| Download | 2026-12-01, via `raw.githubusercontent.com` com o SHA acima (autorizado pelo usuário) |
| Licença | SIL Open Font License 1.1 — texto integral em `OFL.txt` (Copyright 2020 The Archivo Project Authors) |
| Autores upstream | https://github.com/Omnibus-Type/Archivo |

## Arquivos

| Arquivo local | Arquivo original | URL | Bytes | SHA-256 |
|---|---|---|---|---|
| `Archivo-wdth-wght.ttf` | `Archivo[wdth,wght].ttf` | https://raw.githubusercontent.com/google/fonts/95f4904fc8bcf26d3420fe315560c96417c6dec7/ofl/archivo/Archivo%5Bwdth,wght%5D.ttf | 658.596 | `0e094a7d3c7c4c25cf1310c4b30014f1dae9332220b1c2c88f4fa996f0b05053` |
| `OFL.txt` | `OFL.txt` | https://raw.githubusercontent.com/google/fonts/95f4904fc8bcf26d3420fe315560c96417c6dec7/ofl/archivo/OFL.txt | 4.388 | `108b4e57c9c796d3d38d0428ca7ee39de47ad93187302718d9b2d8864b9b716b` |

- O tamanho bate com o informado pela API do GitHub para o mesmo commit.
- O arquivo foi **renomeado** (sem colchetes/vírgula no nome) para evitar problemas de caminho no bundler; o conteúdo é byte a byte o original (hash acima).
- Itálico (`Archivo-Italic[wdth,wght].ttf`) **não** foi baixado: a V5 não usa itálico.
- **Não convertido para WOFF2**: a conversão exigiria instalar ferramenta (fonttools/brotli), o que não foi autorizado. `next/font/local` aceita `.ttf`. Converter depois reduz ~50% do peso; refazer o hash ao converter.

## Conferência

```sh
sha256sum src/app/fonts/archivo/*
```

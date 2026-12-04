# Executor dos testes da Fase 6 (Escala). Uso: pw.ps1 -Projeto login|estado|acoes|interacao|capturas [-Prefixo antes|depois] [-Extra "<args>"]
param([string]$Projeto, [string]$Prefixo = "depois", [string]$Extra = "")
$F0 = "C:\dev\sittech-app\.worktrees\precision-ui-fase0"
Set-Location C:\dev\sittech-app\.worktrees\feat-escala
$env:PLAYWRIGHT_BROWSERS_PATH = "0"
$env:NODE_PATH = "$F0\node_modules"
if (-not $env:E2E_BASE) { $env:E2E_BASE = "http://127.0.0.1:3101" }  # refino (Fase 7): porta por variável
if (-not $env:E2E_GATEWAY) { $env:E2E_GATEWAY = "http://127.0.0.1:54323" }
$env:E2E_PREFIXO = $Prefixo
$a = @("$F0\node_modules\@playwright\test\cli.js", "test", "-c", "e2e-escala\playwright.config.ts", "--project", $Projeto, "--update-snapshots=none")
if ($Extra) { $a += $Extra.Split(" ") }
& node @a

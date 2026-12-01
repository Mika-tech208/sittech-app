# Linha de base (Precision UI fase 0) — roda todos os testes de gravação/RLS no banco ISOLADO.
# Uso (PowerShell):  .\executar.ps1            -> todos
#                    .\executar.ps1 -Filtro 04 -> só os arquivos que contêm "04"
#                    .\executar.ps1 -GerarReferencia -> cria em esperado/ as referências AUSENTES (nunca sobrescreve)
# Referência ausente sem -GerarReferencia = REPROVADO (antes era criada e contada como APROVADO).
# Só conecta em sittech_isolado (WSL Ubuntu-24.04, socket /tmp, porta 55432). Cada teste termina em ROLLBACK.
param([string]$Filtro = "", [switch]$GerarReferencia)

$ErrorActionPreference = "Stop"
$dirWin = Split-Path -Parent $MyInvocation.MyCommand.Path
$dirWsl = "/mnt/" + $dirWin.Substring(0,1).ToLower() + ($dirWin.Substring(2) -replace '\\','/')
$saida = Join-Path $dirWin "saida"; $esperado = Join-Path $dirWin "esperado"
New-Item -ItemType Directory -Force $saida, $esperado | Out-Null
$psql = "psql -X -q -h /tmp -p 55432 -U postgres -d sittech_isolado -v ON_ERROR_STOP=1 -P pager=off -P format=unaligned"

function Invoke-Psql([string]$arquivoWsl, [string]$logWsl) {
  wsl.exe -d Ubuntu-24.04 -- bash -c "$psql -f '$arquivoWsl' > '$logWsl' 2>&1; echo `$?"
}

function Get-Contagens {
  (wsl.exe -d Ubuntu-24.04 -- bash -c "psql -X -At -h /tmp -p 55432 -U postgres -d sittech_isolado -f '$dirWsl/contagens.sql'") -join ""
}

$antes = Get-Contagens
if (-not $antes -or $antes -notlike "apontamentos_producao=*") { Write-Host "ERRO: não consegui ler o banco isolado."; exit 3 }
Write-Host "Banco isolado ANTES : $antes"

$resultados = @()
$testes = Get-ChildItem $dirWin -Filter "*.test.sql" | Sort-Object Name | Where-Object { $_.Name -like "*$Filtro*" }
foreach ($t in $testes) {
  $log = Join-Path $saida ($t.BaseName + ".log")
  $codigo = Invoke-Psql "$dirWsl/$($t.Name)" "$dirWsl/saida/$($t.BaseName).log"
  $texto = Get-Content $log -Encoding utf8 -Raw
  $pass = ([regex]::Matches($texto, "PASS: ")).Count
  $falhou = [regex]::Match($texto, "FALHOU: [^\r\n]*").Value
  $erro = [regex]::Match($texto, "ERROR:\s+[^\r\n]*").Value
  $ok = ($codigo -eq "0") -and (-not $falhou)
  $resultados += [pscustomobject]@{ Teste = $t.Name; Resultado = $(if ($ok) { "APROVADO" } else { "REPROVADO" }); Asserts_OK = $pass; Detalhe = $(if ($ok) { "" } elseif ($falhou) { $falhou } else { $erro }) }
}

# Golden master de leitura + matriz RLS: compara com esperado/. Referência ausente: só é criada com -GerarReferencia;
# sem o parâmetro, o resultado é REPROVADO ("REFERENCIA AUSENTE"). Saída vazia também reprova.
function Compare-Golden([string]$nome, [string]$conteudo) {
  $out = Join-Path $saida $nome; $ref = Join-Path $esperado $nome
  [IO.File]::WriteAllText($out, $conteudo, (New-Object Text.UTF8Encoding $false))
  if (-not $conteudo) { return "SAIDA VAZIA" }
  if (-not (Test-Path $ref)) {
    if ($GerarReferencia) { Copy-Item $out $ref; return "REFERENCIA CRIADA (-GerarReferencia)" }
    return "REFERENCIA AUSENTE (rode com -GerarReferencia para criar)"
  }
  if ((Get-Content $ref -Raw) -eq (Get-Content $out -Raw)) { return "IGUAL A REFERENCIA" } else { return "DIFERENTE DA REFERENCIA" }
}
if ("90_golden_master" -like "*$Filtro*") {
  $codigo = Invoke-Psql "$dirWsl/90_golden_master.sql" "$dirWsl/saida/90_golden_master.log"
  $gm = (Get-Content (Join-Path $saida "90_golden_master.log") -Encoding utf8 | Where-Object { $_ -like "GM|*" }) -join "`n"
  $st = if ($codigo -ne "0" -or -not $gm) { "ERRO NA EXECUCAO" } else { Compare-Golden "golden_master.out" $gm }
  $resultados += [pscustomobject]@{ Teste = "90_golden_master.sql"; Resultado = $(if ($st -like "IGUAL*" -or $st -like "REFERENCIA CRIADA*") { "APROVADO" } else { "REPROVADO" }); Asserts_OK = ($gm -split "`n").Count; Detalhe = $st }
}
$logRls = Join-Path $saida "02_rls_matriz.test.log"
if ((Test-Path $logRls) -and ("02" -like "*$Filtro*" -or $Filtro -eq "")) {
  $mat = (Get-Content $logRls -Encoding utf8 | Where-Object { $_ -match '^[a-z_]+\|(anon|inativo|sem_perm|comum|comum2|admin)\|' }) -join "`n"
  $st = Compare-Golden "rls_matriz.out" $mat
  $resultados += [pscustomobject]@{ Teste = "rls_matriz.out"; Resultado = $(if ($st -like "IGUAL*" -or $st -like "REFERENCIA CRIADA*") { "APROVADO" } else { "REPROVADO" }); Asserts_OK = ($mat -split "`n").Count; Detalhe = $st }
}

$depois = Get-Contagens
Write-Host "Banco isolado DEPOIS: $depois"
Write-Host ($resultados | Format-Table -AutoSize -Wrap | Out-String -Width 250)
$aprov = @($resultados | Where-Object Resultado -eq "APROVADO").Count
Write-Host ("Total: {0}  Aprovados: {1}  Reprovados: {2}" -f @($resultados).Count, $aprov, (@($resultados).Count - $aprov))
if ($antes -eq $depois) { Write-Host "Banco isolado INALTERADO (contagens iguais antes/depois)." } else { Write-Host "ATENCAO: contagens mudaram!"; exit 2 }
if ($aprov -ne @($resultados).Count) { exit 1 }


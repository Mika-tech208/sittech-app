# V15 (alternativa A1) — roda toda a validação SÓ no banco ISOLADO sittech_isolado (WSL Ubuntu-24.04, socket /tmp, porta 55432).
# Cada arquivo termina em ROLLBACK; o script confere que as contagens do banco não mudaram.
# Uso (PowerShell, a partir do worktree):  .\supabase\tests\seguranca\v15\executar.ps1
#   (a) 01  prova de que hoje (e com a proposta etapas 1–3) o operador lê o preço
#   (b) 02  V15: mesmo valor congelado (sem × com, mesma transação), nenhuma via de leitura, admin/financeiro leem pela view
#   (c) 03  bateria de segurança (matriz) com proposta + V15;  R* = linha de base 01–11 + 90 com proposta + V15
#   (d) 04  reversão = catálogo idêntico (inclui privilégios por coluna)
#   (e) 05  desempenho: 50 lançamentos sem × com (3 rodadas alternadas) + EXPLAIN ANALYZE
#   (f) 06  obter_indicadores_producao: admin/financeiro idênticos; histórico sem financeiro sem preço (bloco F, 03/12)
#   (g) 07  varredura: nenhuma coluna jsonb legível por authenticated traz preço a perfis sem preço (03/12)
#   (h) 08  preço congelado: sem × com V15 grava o mesmo valor; trocar o preço do produto não altera apontamentos antigos (03/12)
param([string]$Banco = "sittech_isolado")  # 03/12: aceita cópia própria (ex.: sittech_isolado_v15c); a trava dos testes exige o prefixo sittech_isolado
$ErrorActionPreference = "Stop"
if ($Banco -notmatch '^sittech_isolado(_[a-z0-9]+)?$') { throw "Banco recusado: $Banco (só sittech_isolado ou cópias sittech_isolado_*)" }
$dirWin = Split-Path -Parent $MyInvocation.MyCommand.Path
$segWin = Split-Path -Parent $dirWin
$baseWin = Join-Path (Split-Path -Parent $segWin) "linha-de-base"
function ConvertTo-Wsl([string]$p) { "/mnt/" + $p.Substring(0,1).ToLower() + ($p.Substring(2) -replace '\\','/') }
$dirWsl = ConvertTo-Wsl $dirWin; $baseWsl = ConvertTo-Wsl $baseWin
$saida = Join-Path $dirWin "saida"; $reg = Join-Path $saida "regressao"
New-Item -ItemType Directory -Force $saida, $reg | Out-Null
$psql = "psql -X -q -h /tmp -p 55432 -U postgres -d $Banco -v ON_ERROR_STOP=1 -P pager=off -P format=unaligned"

function Invoke-Psql([string]$arquivoWsl, [string]$logWsl) { wsl.exe -d Ubuntu-24.04 -- bash -c "cd '$dirWsl' && $psql -f '$arquivoWsl' > '$logWsl' 2>&1; echo `$?" }
function Get-Contagens { (wsl.exe -d Ubuntu-24.04 -- bash -c "psql -X -At -h /tmp -p 55432 -U postgres -d $Banco -f '$baseWsl/contagens.sql'") -join "" }
function Read-Log([string]$p) { if (Test-Path $p) { Get-Content $p -Encoding utf8 -Raw } else { "" } }
function Get-Resultado([string]$texto, [string]$codigo) {
  $falhou = [regex]::Match($texto, "FALHOU: [^\r\n]*").Value; $erro = [regex]::Match($texto, "ERROR:\s+[^\r\n]*").Value
  $ok = ($codigo -eq "0") -and -not $falhou -and -not $erro
  @{ ok = $ok; pass = ([regex]::Matches($texto, "PASS: ")).Count; det = $(if ($ok) { "" } elseif ($falhou) { $falhou } else { $erro }) }
}

# 03/12: os testes aplicam as MIGRATIONS de publicação (cópias em migracoes/). Se a branch de segurança estiver no
# worktree feat-v15, confere que as cópias são byte a byte iguais às da branch.
$branchSeg = "C:\dev\sittech-app\.worktrees\feat-v15\supabase"
foreach ($m in Get-ChildItem (Join-Path $dirWin "migracoes") -Recurse -Filter "*.sql") {
  $orig = Join-Path $branchSeg (Join-Path $m.Directory.Name $m.Name)
  if (Test-Path $orig) {
    if ((Get-FileHash $orig).Hash -ne (Get-FileHash $m.FullName).Hash) { throw "migracoes/$($m.Directory.Name)/$($m.Name) DIFERENTE da branch de segurança" }
    Write-Host "migration conferida com a branch: $($m.Directory.Name)/$($m.Name)"
  } else { Write-Host "AVISO: branch de segurança não encontrada para conferir $($m.Name)" }
}

$antes = Get-Contagens
if (-not $antes -or $antes -notlike "apontamentos_producao=*") { Write-Host "ERRO: não consegui ler o banco isolado."; exit 3 }
Write-Host "Banco isolado ANTES : $antes"
$res = @()

foreach ($t in @(@{ g = "a PROVA (hoje)"; f = "01_hoje_operador_le_preco.test.sql" },
                 @{ g = "b V15 (preço/valor congelado)"; f = "02_v15_operador_sem_preco.test.sql" },
                 @{ g = "c MATRIZ seg + V15"; f = "03_matriz_com_v15.test.sql" },
                 @{ g = "d REVERSAO"; f = "04_reversao.test.sql" },
                 @{ g = "e DESEMPENHO"; f = "05_desempenho.sql" },
                 @{ g = "f INDICADORES (bloco F)"; f = "06_indicadores_preco.test.sql" },
                 @{ g = "g VARREDURA jsonb"; f = "07_vias_jsonb_preco.sql" },
                 @{ g = "h PRECO CONGELADO"; f = "08_preco_congelado.test.sql" },
                 @{ g = "i V15-1 SOZINHA (compatível)"; f = "09_v15_1_compativel.test.sql" })) {
  $nome = [IO.Path]::GetFileNameWithoutExtension($t.f)
  $codigo = Invoke-Psql "$dirWsl/$($t.f)" "$dirWsl/saida/$nome.log"
  $r = Get-Resultado (Read-Log (Join-Path $saida "$nome.log")) $codigo
  $res += [pscustomobject]@{ Grupo = $t.g; Teste = $t.f; Resultado = $(if ($r.ok) { "APROVADO" } else { "REPROVADO" }); Asserts_OK = $r.pass; Detalhe = $r.det }
}

# (c) linha de base 01–11 + 90 com proposta + V15 (cópias geradas em saida/regressao, proposta injetada após _comum)
$arquivos = @(Get-ChildItem $baseWin -Filter "*.test.sql" | Sort-Object Name) + @(Get-Item (Join-Path $baseWin "90_golden_master.sql"))
foreach ($a in $arquivos) {
  $conteudo = Get-Content $a.FullName -Encoding utf8 -Raw
  if ($conteudo -notmatch '(?m)^\\ir _comum\.sql\s*$') { throw "não achei \ir _comum.sql em $($a.Name)" }
  foreach ($variante in @("v15", "v15_1") + $(if ($a.Name -like "02_rls_matriz*") { @("proposta") } else { @() })) {
    $inj = "\ir ../../../../linha-de-base/_comum.sql`n\ir ../../../proposta-correcao.sql`n" + $(if ($variante -eq "v15") { "\ir ../../_v15_aplicar.sql`n" } elseif ($variante -eq "v15_1") { "\ir ../../_v15_1_aplicar.sql`n" } else { "" }) + "\ir ../../../_regressao_chk.sql"
    $novo = [regex]::Replace($conteudo, '(?m)^\\ir _comum\.sql\s*$', $inj.Replace('$', '$$'), 1)
    $nomeGer = "$($a.BaseName).com-$variante.sql"
    [IO.File]::WriteAllText((Join-Path $reg $nomeGer), "-- GERADO por v15/executar.ps1 a partir de linha-de-base/$($a.Name) (proposta$(if ($variante -eq 'v15') { ' + V15-1 + V15-4' } elseif ($variante -eq 'v15_1') { ' + V15-1' }) injetada). Não editar.`n" + $novo, (New-Object Text.UTF8Encoding $false))
    $codigo = Invoke-Psql "$dirWsl/saida/regressao/$nomeGer" "$dirWsl/saida/regressao/$($a.BaseName).$variante.log"
    if ($variante -eq "proposta") { continue }
    $texto = Read-Log (Join-Path $reg "$($a.BaseName).$variante.log")
    $r = Get-Resultado $texto $codigo
    $det = if ($r.ok) { "brechas fechadas: $(([regex]::Matches($texto, 'BRECHA-FECHADA')).Count); recusas com mensagem nova: $(([regex]::Matches($texto, 'RECUSA-MANTIDA-MENSAGEM-NOVA')).Count)" } else { $r.det }
    $ok = $r.ok
    if ($a.Name -eq "90_golden_master.sql" -and $ok) {
      $gm = (Get-Content (Join-Path $reg "90_golden_master.$variante.log") -Encoding utf8 | Where-Object { $_ -like "GM|*" }) -join "`n"
      $ref = (Get-Content (Join-Path $baseWin "esperado\golden_master.out") -Encoding utf8 -Raw).TrimEnd()
      if ($gm.TrimEnd() -ne $ref) { $ok = $false; $det = "golden master DIFERENTE da referência da Fase 0" } else { $det = "golden master idêntico à referência da Fase 0" }
    }
    $res += [pscustomobject]@{ Grupo = "c REGRESSAO linha de base + etapas 1-3 + $(if ($variante -eq 'v15') { 'V15-1+V15-4' } else { 'V15-1' })"; Teste = $a.Name; Resultado = $(if ($ok) { "APROVADO" } else { "REPROVADO" }); Asserts_OK = $r.pass; Detalhe = $det }
  }
}
# matriz RLS da Fase 0: células que o V15 muda em relação à proposta sozinha
$padrao = '^[a-z_]+\|(anon|inativo|sem_perm|comum|comum2|admin)\|'
$mp = Get-Content (Join-Path $reg "02_rls_matriz.test.proposta.log") -Encoding utf8 | Where-Object { $_ -match $padrao }
$mv = Get-Content (Join-Path $reg "02_rls_matriz.test.v15.log") -Encoding utf8 | Where-Object { $_ -match $padrao }
$dif = Compare-Object $mp $mv | Sort-Object { $_.InputObject } | ForEach-Object { "{0} {1}" -f $(if ($_.SideIndicator -eq "<=") { "PROPOSTA" } else { "V15     " }), $_.InputObject }
[IO.File]::WriteAllText((Join-Path $reg "rls_matriz_diferencas_v15.txt"), ($dif -join "`n"), (New-Object Text.UTF8Encoding $false))
Write-Host "Matriz RLS da Fase 0: $(@($dif).Count) linha(s) diferentes entre proposta e proposta+V15 (saida/regressao/rls_matriz_diferencas_v15.txt)"
$mv1 = Get-Content (Join-Path $reg "02_rls_matriz.test.v15_1.log") -Encoding utf8 | Where-Object { $_ -match $padrao }
$dif1 = Compare-Object $mp $mv1 | ForEach-Object { "{0} {1}" -f $(if ($_.SideIndicator -eq "<=") { "PROPOSTA" } else { "V15-1   " }), $_.InputObject }
[IO.File]::WriteAllText((Join-Path $reg "rls_matriz_diferencas_v15_1.txt"), ($dif1 -join "`n"), (New-Object Text.UTF8Encoding $false))
Write-Host "Matriz RLS da Fase 0: $(@($dif1).Count) linha(s) diferentes entre proposta e proposta+V15-1 (esperado 0: a V15-1 não muda leitura/escrita de tabela)"

$depois = Get-Contagens
Write-Host "Banco isolado DEPOIS: $depois"
Write-Host ($res | Format-Table -AutoSize -Wrap | Out-String -Width 260)
Get-Content (Join-Path $saida "05_desempenho.log") -Encoding utf8 | Where-Object { $_ -like "DESEMP|*" -or $_ -like "Execution Time*" } | ForEach-Object { Write-Host "  $_" }
$aprov = @($res | Where-Object Resultado -eq "APROVADO").Count
Write-Host ("Total: {0}  Aprovados: {1}  Reprovados: {2}" -f @($res).Count, $aprov, (@($res).Count - $aprov))
if ($antes -eq $depois) { Write-Host "Banco isolado INALTERADO (contagens iguais antes/depois)." } else { Write-Host "ATENCAO: contagens mudaram!"; exit 2 }
if ($aprov -ne @($res).Count) { exit 1 }

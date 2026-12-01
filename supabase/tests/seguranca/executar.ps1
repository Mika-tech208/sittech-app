# Segurança (Fase 1 / Frente C) — roda provas de vulnerabilidade, proposta, reversão e a regressão da bateria da Fase 0
# com a proposta aplicada. SÓ no banco ISOLADO sittech_isolado (WSL Ubuntu-24.04, socket /tmp, porta 55432).
# Cada arquivo termina em ROLLBACK; o script confere que as contagens do banco não mudaram.
# Uso (PowerShell, a partir do worktree):  .\supabase\tests\seguranca\executar.ps1
#   Grupo A  PROVAS DE VULNERABILIDADE (estado atual)    -> APROVADO = brecha reproduzida hoje
#   Grupo B  PROPOSTA (fecha brechas, mantém legítimos, reversível)
#   Grupo C  REGRESSÃO da Fase 0 (01–11 + 90) com a proposta aplicada -> fluxos legítimos continuam passando
#   Gera docs/precision-ui/seguranca/matriz-seguranca.csv a partir das matrizes medidas (hoje x proposta).
$ErrorActionPreference = "Stop"
$dirWin = Split-Path -Parent $MyInvocation.MyCommand.Path
$baseWin = Join-Path (Split-Path -Parent $dirWin) "linha-de-base"
function ConvertTo-Wsl([string]$p) { "/mnt/" + $p.Substring(0,1).ToLower() + ($p.Substring(2) -replace '\\','/') }
$dirWsl = ConvertTo-Wsl $dirWin; $baseWsl = ConvertTo-Wsl $baseWin
$saida = Join-Path $dirWin "saida"; $reg = Join-Path $saida "regressao"
New-Item -ItemType Directory -Force $saida, $reg | Out-Null
$psql = "psql -X -q -h /tmp -p 55432 -U postgres -d sittech_isolado -v ON_ERROR_STOP=1 -P pager=off -P format=unaligned"

function Invoke-Psql([string]$arquivoWsl, [string]$logWsl) { wsl.exe -d Ubuntu-24.04 -- bash -c "$psql -f '$arquivoWsl' > '$logWsl' 2>&1; echo `$?" }
function Get-Contagens { (wsl.exe -d Ubuntu-24.04 -- bash -c "psql -X -At -h /tmp -p 55432 -U postgres -d sittech_isolado -f '$baseWsl/contagens.sql'") -join "" }
function Read-Log([string]$p) { if (Test-Path $p) { Get-Content $p -Encoding utf8 -Raw } else { "" } }

$antes = Get-Contagens
if (-not $antes -or $antes -notlike "apontamentos_producao=*") { Write-Host "ERRO: não consegui ler o banco isolado."; exit 3 }
Write-Host "Banco isolado ANTES : $antes"
$res = @()

# ---------- A e B ----------
foreach ($t in @(@{ g = "A PROVAS DE VULNERABILIDADE"; f = "01_provas_vulnerabilidade.test.sql" },
                 @{ g = "B PROPOSTA (fecha brechas)";  f = "02_proposta_fecha_brechas.test.sql" },
                 @{ g = "B PROPOSTA (reversao)";       f = "03_proposta_reversao.test.sql" })) {
  $nome = [IO.Path]::GetFileNameWithoutExtension($t.f)
  $codigo = Invoke-Psql "$dirWsl/$($t.f)" "$dirWsl/saida/$nome.log"
  $texto = Read-Log (Join-Path $saida "$nome.log")
  $pass = ([regex]::Matches($texto, "PASS: ")).Count
  $falhou = [regex]::Match($texto, "FALHOU: [^\r\n]*").Value; $erro = [regex]::Match($texto, "ERROR:\s+[^\r\n]*").Value
  $ok = ($codigo -eq "0") -and -not $falhou -and -not $erro
  $res += [pscustomobject]@{ Grupo = $t.g; Teste = $t.f; Resultado = $(if ($ok) { "APROVADO" } else { "REPROVADO" }); Asserts_OK = $pass; Detalhe = $(if ($ok) { "" } elseif ($falhou) { $falhou } else { $erro }) }
}

# ---------- C: regressão da Fase 0 com a proposta ----------
$brechas = @()
$arquivos = @(Get-ChildItem $baseWin -Filter "*.test.sql" | Sort-Object Name) + @(Get-Item (Join-Path $baseWin "90_golden_master.sql"))
foreach ($a in $arquivos) {
  $conteudo = Get-Content $a.FullName -Encoding utf8 -Raw
  $inj = "\ir ../../../linha-de-base/_comum.sql`n\ir ../../proposta-correcao.sql`n\ir ../../_regressao_chk.sql"
  if ($conteudo -notmatch '(?m)^\\ir _comum\.sql\s*$') { throw "não achei \ir _comum.sql em $($a.Name)" }
  $novo = [regex]::Replace($conteudo, '(?m)^\\ir _comum\.sql\s*$', $inj.Replace('$', '$$'), 1)
  $nomeGer = $a.BaseName + ".com-proposta.sql"
  [IO.File]::WriteAllText((Join-Path $reg $nomeGer), "-- GERADO por seguranca/executar.ps1 a partir de linha-de-base/$($a.Name) (proposta injetada após _comum). Não editar.`n" + $novo, (New-Object Text.UTF8Encoding $false))
  $codigo = Invoke-Psql "$dirWsl/saida/regressao/$nomeGer" "$dirWsl/saida/regressao/$($a.BaseName).log"
  $texto = Read-Log (Join-Path $reg "$($a.BaseName).log")
  $pass = ([regex]::Matches($texto, "PASS: ")).Count
  $fech = [regex]::Matches($texto, "BRECHA-FECHADA: ([^\r\n]*)") | % { $_.Groups[1].Value }
  $aber = [regex]::Matches($texto, "BRECHA-AINDA-ABERTA: ([^\r\n]*)") | % { $_.Groups[1].Value }
  foreach ($b in $fech) { $brechas += [pscustomobject]@{ Arquivo = $a.Name; Situacao = "FECHADA"; Achado = $b } }
  foreach ($b in $aber) { $brechas += [pscustomobject]@{ Arquivo = $a.Name; Situacao = "AINDA ABERTA"; Achado = $b } }
  foreach ($b in ([regex]::Matches($texto, "RECUSA-MANTIDA-MENSAGEM-NOVA: ([^\r\n]*)") | % { $_.Groups[1].Value })) { $brechas += [pscustomobject]@{ Arquivo = $a.Name; Situacao = "RECUSA MANTIDA (mensagem nova)"; Achado = $b } }
  $falhou = [regex]::Match($texto, "FALHOU: [^\r\n]*").Value; $erro = [regex]::Match($texto, "ERROR:\s+[^\r\n]*").Value
  $ok = ($codigo -eq "0") -and -not $falhou -and -not $erro
  $det = if (-not $ok) { if ($falhou) { $falhou } else { $erro } } else { "brechas fechadas: $(@($fech).Count); ainda abertas: $(@($aber).Count)" }
  if ($a.Name -eq "90_golden_master.sql" -and $ok) {
    $gm = (Get-Content (Join-Path $reg "90_golden_master.log") -Encoding utf8 | Where-Object { $_ -like "GM|*" }) -join "`n"
    $ref = (Get-Content (Join-Path $baseWin "esperado\golden_master.out") -Encoding utf8 -Raw).TrimEnd()
    if ($gm.TrimEnd() -ne $ref) { $ok = $false; $det = "golden master de leitura DIFERENTE da referência da Fase 0" } else { $det = "golden master de leitura idêntico à referência da Fase 0" }
  }
  $res += [pscustomobject]@{ Grupo = "C REGRESSAO Fase 0 + proposta"; Teste = $a.Name; Resultado = $(if ($ok) { "APROVADO" } else { "REPROVADO" }); Asserts_OK = $pass; Detalhe = $det }
}
# matriz RLS da Fase 0: quais células mudaram com a proposta (esperado: só gravações abertas demais)
$logRls = Join-Path $reg "02_rls_matriz.test.log"
if (Test-Path $logRls) {
  $mat = Get-Content $logRls -Encoding utf8 | Where-Object { $_ -match '^[a-z_]+\|(anon|inativo|sem_perm|comum|comum2|admin)\|' }
  $refm = Get-Content (Join-Path $baseWin "esperado\rls_matriz.out") -Encoding utf8
  $dif = Compare-Object $refm $mat | Sort-Object { $_.InputObject } | ForEach-Object { "{0} {1}" -f $(if ($_.SideIndicator -eq "<=") { "FASE0   " } else { "PROPOSTA" }), $_.InputObject }
  [IO.File]::WriteAllText((Join-Path $reg "rls_matriz_diferencas.txt"), ($dif -join "`n"), (New-Object Text.UTF8Encoding $false))
}
$brechas | Export-Csv (Join-Path $reg "achados_fase0_com_proposta.csv") -NoTypeInformation -Delimiter ";" -Encoding UTF8

# ---------- CSV da matriz de segurança (hoje x proposta) ----------
function Read-Mat([string]$log) {
  $h = @{}; Get-Content $log -Encoding utf8 | Where-Object { $_ -like "MAT|*" } | ForEach-Object { $c = $_ -split '\|'; $h["$($c[2])|$($c[5])"] = $c }; $h
}
$l1 = Join-Path $saida "01_provas_vulnerabilidade.test.log"; $l2 = Join-Path $saida "02_proposta_fecha_brechas.test.log"
if ((Test-Path $l1) -and (Test-Path $l2)) {
  $hoje = Read-Mat $l1; $prop = Read-Mat $l2
  $linhas = foreach ($k in ($hoje.Keys | Sort-Object)) {
    $c = $hoje[$k]; $p = $prop[$k]
    [pscustomobject][ordered]@{
      sonda = $c[2]; recurso = $c[3]; operacao = $c[4]; perfil = $c[5]; chaves_do_perfil = $c[6]
      permissao_esperada = $c[7]; efetivo_hoje = $c[8]; classificacao_hoje = $c[9]; prioridade = $c[10]
      efetivo_com_proposta = $(if ($p) { $p[8] } else { "" }); classificacao_com_proposta = $(if ($p) { $p[9] } else { "" })
      proposta_corrige = $c[11]; retorno_hoje = $c[12]; retorno_com_proposta = $(if ($p) { $p[12] } else { "" }); evidencia = $c[13]
    }
  }
  $csv = Join-Path (Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $dirWin))) "docs\precision-ui\seguranca\matriz-seguranca.csv"
  New-Item -ItemType Directory -Force (Split-Path -Parent $csv) | Out-Null
  $linhas | Export-Csv $csv -NoTypeInformation -Delimiter ";" -Encoding UTF8
  Write-Host "Matriz gravada: $csv ($(@($linhas).Count) células)"
}

$depois = Get-Contagens
Write-Host "Banco isolado DEPOIS: $depois"
Write-Host ($res | Format-Table -AutoSize -Wrap | Out-String -Width 260)
if ($brechas) { Write-Host "Achados (ACHADO-BASE) da Fase 0 com a proposta:"; Write-Host ($brechas | Group-Object Situacao | ForEach-Object { "  {0}: {1}" -f $_.Name, $_.Count } | Out-String) }
$aprov = @($res | Where-Object Resultado -eq "APROVADO").Count
Write-Host ("Total: {0}  Aprovados: {1}  Reprovados: {2}" -f @($res).Count, $aprov, (@($res).Count - $aprov))
if ($antes -eq $depois) { Write-Host "Banco isolado INALTERADO (contagens iguais antes/depois)." } else { Write-Host "ATENCAO: contagens mudaram!"; exit 2 }
if ($aprov -ne @($res).Count) { exit 1 }

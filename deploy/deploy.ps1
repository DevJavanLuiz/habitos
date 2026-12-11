# Roda na sua máquina (PowerShell): compila, empacota, envia e executa o setup no servidor.
# Requer o ssh-agent com a chave carregada (ssh-add) para não pedir a passphrase.
$ErrorActionPreference = "Stop"
$HostName = if ($env:DEPLOY_HOST) { $env:DEPLOY_HOST } else { "root@213.199.49.148" }
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

function Run($cmd) { Invoke-Expression $cmd; if ($LASTEXITCODE -ne 0) { throw "Falhou: $cmd" } }

Write-Host "==> Build do front"
Push-Location web; Run "npm run build"; Pop-Location
Write-Host "==> Build da API"
Push-Location api; Run "npx tsc"; Pop-Location

Write-Host "==> Empacotando"
$rel = Join-Path $Root ".release"
if (Test-Path $rel) { Remove-Item -Recurse -Force $rel }
New-Item -ItemType Directory -Force "$rel\api\prisma", "$rel\web", "$rel\deploy" | Out-Null
Copy-Item -Recurse api\dist "$rel\api\dist"
Copy-Item api\package.json, api\package-lock.json "$rel\api\"
Copy-Item api\prisma\schema.prisma "$rel\api\prisma\"
Copy-Item -Recurse web\dist "$rel\web\dist"
Copy-Item deploy\nginx.conf, deploy\habitos.service "$rel\deploy\"
$tgz = Join-Path $env:TEMP "habitos-release.tgz"
Run "tar -czf `"$tgz`" -C `"$rel`" ."

Write-Host "==> Enviando para $HostName"
Run "scp -o BatchMode=yes `"$tgz`" deploy\remote-setup.sh ${HostName}:/tmp/"
Run "ssh -o BatchMode=yes $HostName `"bash /tmp/remote-setup.sh`""

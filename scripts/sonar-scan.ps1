<#
  Analyse SonarQube locale sous Windows (US12).
  Prérequis : Docker Desktop démarré, SonarQube accessible, jeton d'analyse (demandé en saisie masquée, ou lu dans $env:SONAR_TOKEN).

    $env:SONAR_TOKEN = "<jeton créé dans SonarQube>"   # jamais dans un fichier du dépôt
    powershell -ExecutionPolicy Bypass -File scripts/sonar-scan.ps1

  Variables facultatives : SONAR_HOST_URL (défaut http://host.docker.internal:9000, vu depuis le conteneur du scanner).
#>
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

if (-not $env:SONAR_TOKEN) {
  # Saisie masquée : le jeton n'apparaît pas à l'écran et n'est écrit dans aucun fichier.
  $secure = Read-Host "Collez le jeton SonarQube (saisie masquée)" -AsSecureString
  $env:SONAR_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
  if (-not $env:SONAR_TOKEN) { throw "Aucun jeton saisi." }
}
$hostUrl = if ($env:SONAR_HOST_URL) { $env:SONAR_HOST_URL } else { "http://host.docker.internal:9000" }

Write-Host "1/3 Tests et couverture (coverage/lcov.info)"
npm run test:coverage
if ($LASTEXITCODE -ne 0) { throw "Les tests échouent : analyse annulée." }

# Vitest écrit des chemins Windows (app\api\...) ; le scanner tourne sous Linux et attend des « / ».
Write-Host "2/3 Chemins du rapport LCOV convertis pour le scanner Linux"
$lcov = "coverage/lcov.info"
(Get-Content $lcov) | ForEach-Object { if ($_ -like "SF:*") { $_ -replace "\\", "/" } else { $_ } } | Set-Content -Encoding ascii $lcov

Write-Host "3/3 Analyse SonarQube vers $hostUrl"
docker run --rm `
  -e SONAR_HOST_URL="$hostUrl" `
  -e SONAR_TOKEN `
  -v "${PWD}:/usr/src" `
  sonarsource/sonar-scanner-cli `
  "-Dsonar.qualitygate.wait=true" `
  "-Dsonar.qualitygate.timeout=300"
if ($LASTEXITCODE -ne 0) { throw "Analyse en échec ou Quality Gate non atteinte (voir le tableau de bord SonarQube)." }
Write-Host "Analyse terminée : $($hostUrl -replace 'host.docker.internal','localhost')/dashboard?id=boutique"

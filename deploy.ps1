$ErrorActionPreference = 'Stop'

$repoDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $repoDir

Write-Host '1/3 Building production bundle (tsc --noEmit && vite build)...' -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }

Write-Host '2/3 Committing and pushing main branch...' -ForegroundColor Cyan
git add .
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) {
  git commit -m 'feat(gesture): zero-aiming dual-hand ensemble controls & 6 curated air instruments with Handpan'
}
git push origin main
if ($LASTEXITCODE -ne 0) { throw 'git push main failed.' }

Write-Host '3/3 Deploying dist/ to gh-pages...' -ForegroundColor Cyan
$tmp = Join-Path $env:TEMP 'air-loop-gh-pages'
if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
Copy-Item -Recurse -Force (Join-Path $repoDir 'dist') $tmp
New-Item -ItemType File -Force -Path (Join-Path $tmp '.nojekyll') | Out-Null

Set-Location $tmp
git init -b gh-pages
git add .
git commit -m 'deploy: dual-hand ensemble gestures & 6 air instruments'
git remote add origin 'https://github.com/Eridok77/air-loop-station.git'
git push -f origin gh-pages
if ($LASTEXITCODE -ne 0) { throw 'git push gh-pages failed.' }

Set-Location $repoDir
Remove-Item -Recurse -Force $tmp

Write-Host 'Done! Live site will refresh in ~20s: https://eridok77.github.io/air-loop-station/' -ForegroundColor Green

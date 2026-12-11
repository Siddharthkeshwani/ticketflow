$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$tracked = git -C $repo ls-files
if ($LASTEXITCODE -ne 0) { exit 1 }

$envFiles = $tracked | Where-Object {
    $_ -match '(^|/)\.env(?:\.|$)' -and $_ -notin ('backend/.env.example', 'frontend/.env.example')
}
if ($envFiles) {
    Write-Error 'A non-example environment file is tracked. Remove it from Git before pushing.'
    exit 1
}

# Use -l so a failure never prints the credential itself.
$secretPattern = 'eyJ[A-Za-z0-9_-]{20,}|gsk_[A-Za-z0-9]{20,}|SERVICE_ROLE_KEY[[:space:]]*=[[:space:]]*[^[:space:]]{20,}'
$matching = git -C $repo grep --cached -l -I -E $secretPattern
if ($LASTEXITCODE -eq 0) {
    Write-Error ('Possible secret found in tracked files: ' + ($matching -join ', '))
    exit 1
}
if ($LASTEXITCODE -ne 1) { exit 1 }

$commits = git -C $repo log --all --format='%H' -G $secretPattern -- .
if ($LASTEXITCODE -ne 0) { exit 1 }
if ($commits) {
    Write-Error 'Possible secret found in Git history. Review history before pushing.'
    exit 1
}

Write-Output 'OK'

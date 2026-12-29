$ErrorActionPreference = 'Stop'

$desktopDir = Join-Path $PSScriptRoot 'desktop'
$innoCompilerCandidates = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\Inno Setup 6\ISCC.exe')
    (Join-Path $env:USERPROFILE 'AppData\Local\Programs\Inno Setup 6\ISCC.exe')
)

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw 'npm was not found. Install Node.js and try again.'
}

if (-not (Get-Command wails -ErrorAction SilentlyContinue)) {
    throw 'Wails CLI was not found. Install it with: go install github.com/wailsapp/wails/v2/cmd/wails@latest'
}

$innoCompiler = $innoCompilerCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $innoCompiler) {
    $iscc = Get-Command ISCC.exe -ErrorAction SilentlyContinue
    if ($iscc) {
        $innoCompiler = $iscc.Source
    }
    else {
        throw 'Inno Setup 6 was not found. Install it from https://jrsoftware.org/isinfo.php and try again.'
    }
}

Push-Location $PSScriptRoot
try {
    Write-Host 'Building the web app...'
    & npm run desktop:build
    if ($LASTEXITCODE -ne 0) {
        throw "Web app build failed with exit code $LASTEXITCODE."
    }

    Push-Location $desktopDir
    try {
        Write-Host 'Building the Windows app...'
        & wails build -s
        if ($LASTEXITCODE -ne 0) {
            throw "Desktop app build failed with exit code $LASTEXITCODE."
        }

        Write-Host 'Creating the setup installer...'
        & $innoCompiler '.\Nazmli.iss'
        if ($LASTEXITCODE -ne 0) {
            throw "Installer build failed with exit code $LASTEXITCODE."
        }
    }
    finally {
        Pop-Location
    }
}
finally {
    Pop-Location
}

Write-Host "Setup created: $(Join-Path $desktopDir 'build\installer\Nazmli-Setup-1.0.5.exe')"

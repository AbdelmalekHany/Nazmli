$ErrorActionPreference = 'Stop'
$env:NAZMLI_DESKTOP_DEV = '1'

Push-Location $PSScriptRoot
try {
    wails dev -nosyncgomod -m -s -skipbindings
}
finally {
    Pop-Location
}

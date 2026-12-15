$ErrorActionPreference='Stop'
$revision='2957b322090f9cb17ae72c71981c7218a28d81e0'
$base="https://huggingface.co/imageomics/bioclip-2/resolve/$revision"
$dir=Join-Path $PSScriptRoot "models/$revision"
New-Item -ItemType Directory -Force $dir | Out-Null
function Get-VerifiedAsset([string]$FileName, [string]$Sha256) {
    $target=Join-Path $dir $FileName
    if (Test-Path -LiteralPath $target) {
        if ((Get-FileHash -LiteralPath $target).Hash -ne $Sha256) {
            throw "Checksum mismatch for existing $FileName. Move it aside before retrying."
        }
        return
    }
    curl.exe --fail --location --silent --show-error --retry 3 --proto '=https' --output "$target.part" "$base/$FileName"
    if ($LASTEXITCODE -ne 0) { throw "Download failed for $FileName" }
    if ((Get-FileHash -LiteralPath "$target.part").Hash -ne $Sha256) {
        throw "Checksum mismatch for $FileName"
    }
    Move-Item -LiteralPath "$target.part" -Destination $target
    Write-Output "Verified $FileName $Sha256"
}
$files = Get-Content -Raw (Join-Path $PSScriptRoot 'checksums.json') | ConvertFrom-Json -AsHashtable
foreach ($asset in $files.GetEnumerator()) {
    Get-VerifiedAsset $asset.Key $asset.Value
}

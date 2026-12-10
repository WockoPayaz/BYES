# Invoke nightly on the approved runner with DB and Storage credentials injected.
# Requires PowerShell 7 and a noninteractive SecretManagement vault independent of the archive volume.
param([Parameter(Mandatory)][string]$BackupRoot, [Parameter(Mandatory)][string]$Vault)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $BackupRoot).Path
$stamp = [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssZ')
$name = "byes-prod-$stamp"
$archive = Join-Path $root $name
$script = Join-Path $PSScriptRoot 'recovery.mjs'
try {
  $key = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
  Set-Secret -Vault $Vault -Name $name -Secret $key -NoClobber
  $env:BYES_BACKUP_KEY = Get-Secret -Vault $Vault -Name $name -AsPlainText
  if ($env:BYES_BACKUP_KEY -cne $key) { throw 'Vault retrieval failed' }
  node $script backup $archive
  if ($LASTEXITCODE) { throw 'Archive creation failed' }
  node $script verify $archive
  if ($LASTEXITCODE) { throw 'Archive verification failed' }
  Write-Output "Verified $name"
  $cutoff = [DateTime]::UtcNow.AddDays(-30).ToString('yyyyMMddTHHmmssZ')
  Get-ChildItem -LiteralPath $root -Directory | Where-Object {
    $_.Name -match '^byes-prod-([0-9]{8}T[0-9]{6}Z)$' -and $Matches[1] -lt $cutoff
  } | ForEach-Object { Write-Output "Expiry review required for $($_.Name) and matching vault key" }
} catch {
  [Console]::Error.WriteLine("BYES backup failed for $name. Check vault access, storage space and archive verification.")
  exit 1
} finally {
  Remove-Item Env:BYES_BACKUP_KEY -ErrorAction SilentlyContinue
}

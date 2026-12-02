param(
  [Parameter(Mandatory)][ValidatePattern('^[a-z0-9]{20}$')][string]$ProjectRef,
  [ValidateSet('Plan','Apply','Bootstrap')][string]$Action='Plan',
  [Guid]$AdministratorId
)
$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
  $listing = & npx.cmd --yes supabase projects list --output json
  if ($LASTEXITCODE -ne 0) { throw 'Authenticate the Supabase CLI before continuing.' }
  $matchesDev = @($listing | ConvertFrom-Json | ForEach-Object { $_ } | Where-Object { $_.name -ceq 'byes-2026-dev' -and $_.id -ceq $ProjectRef })
  if ($matchesDev.Count -ne 1) { throw 'Development project name and reference did not match. No changes made.' }
  if ($Action -eq 'Bootstrap') {
    if (!$AdministratorId -or $AdministratorId -eq [Guid]::Empty) {throw 'Supply the verified Auth user UUID.'}
    & npx.cmd --yes supabase db query "--remote=$ProjectRef" --yes "select byes_private.bootstrap_super_admin('$AdministratorId'::uuid)"
  } else {
    & npx.cmd --yes supabase db push "--remote=$ProjectRef" --skip-vault --dry-run
    if ($LASTEXITCODE -ne 0) { throw 'Dry run failed.' }
    if ($Action -eq 'Apply') { & npx.cmd --yes supabase db push "--remote=$ProjectRef" --skip-vault --yes }
  }
  if ($LASTEXITCODE -ne 0) {throw 'Supabase command failed.'}
} finally {Pop-Location}

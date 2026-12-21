# Daily PostgreSQL backup script (Windows PowerShell)
# Usage:
#   $env:DATABASE_URL = "postgresql://user:pass@host:5432/jit_srs"
#   .\scripts\backup-db.ps1 -BackupDir ".\backups" -RetentionDays 14

param(
  [string]$BackupDir = ".\backups",
  [int]$RetentionDays = 14
)

$ErrorActionPreference = "Stop"

if (-not $env:DATABASE_URL) {
  Write-Error "DATABASE_URL environment variable is required."
  exit 1
}

if (-not (Get-Command pg_dump -ErrorAction SilentlyContinue)) {
  Write-Error "pg_dump not found. Install PostgreSQL client tools and ensure pg_dump is on PATH."
  exit 1
}

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$dumpFile = Join-Path $BackupDir "jit_srs_$timestamp.dump"
$checksumFile = "$dumpFile.sha256"

Write-Host "Starting backup to $dumpFile ..."
pg_dump --format=custom --no-owner --no-privileges --dbname="$env:DATABASE_URL" --file="$dumpFile"
if ($LASTEXITCODE -ne 0) {
  Write-Error "pg_dump failed with exit code $LASTEXITCODE."
  exit $LASTEXITCODE
}

$hash = (Get-FileHash -Path $dumpFile -Algorithm SHA256).Hash
Set-Content -Path $checksumFile -Value "$hash  $(Split-Path -Leaf $dumpFile)" -Encoding ascii

$sizeBytes = (Get-Item $dumpFile).Length
Write-Host "Backup complete: $dumpFile ($sizeBytes bytes)"
Write-Host "SHA-256: $hash"

# Prune backups older than RetentionDays
$cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $BackupDir -Filter "jit_srs_*.dump*" |
  Where-Object { $_.LastWriteTime -lt $cutoff } |
  ForEach-Object {
    Write-Host "Pruning old backup: $($_.Name)"
    Remove-Item $_.FullName -Force
  }

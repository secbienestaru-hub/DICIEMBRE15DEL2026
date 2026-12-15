param(
  [string]$OutputDirectory = (Split-Path -Parent (Get-Location).Path)
)

$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
$OutputDirectory = [System.IO.Path]::GetFullPath($OutputDirectory)
[System.IO.Directory]::CreateDirectory($OutputDirectory) | Out-Null
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Test-PortableEntry {
  param([string]$Name, [switch]$IncludeBuild, [switch]$IncludeMasterSnapshot)

  $portableName = $Name.Replace('\', '/')
  $parts = $portableName -split '/'
  $baseName = [System.IO.Path]::GetFileName($portableName)
  $excludedDirectories = @('.git', 'node_modules', 'dist-server', 'coverage', 'logs', 'storage', '.playwright-mcp')
  if (-not $IncludeBuild) { $excludedDirectories += 'dist' }
  $hasExcludedDirectory = $excludedDirectories | Where-Object { $parts -contains $_ }
  $masterSnapshotEntries = @(
    'Backup/master-snapshot/database.sql.aes256gcm',
    'Backup/master-snapshot/environment.env.aes256gcm',
    'Backup/master-snapshot/restore-report.json'
  )
  $isAllowedMasterSnapshot = $IncludeMasterSnapshot -and ($portableName -in $masterSnapshotEntries)
  $isUnapprovedBackup = ($parts -contains 'Backup') -and -not $isAllowedMasterSnapshot
  $isSecret = $baseName -eq '.env' -or ($baseName -like '.env.*' -and $baseName -ne '.env.example')
  $isGenerated = $baseName -like '*.tsbuildinfo' -or $baseName -like '*.log' -or $baseName -eq '.DS_Store'
  $isArchive = $baseName -match '\.(zip|rar|7z|tar|gz)$'
  $isMachineLocal = $baseName -match '\.(lnk|url)$'
  $isUnneeded = $baseName -in @(
    'SECURITY-REVIEW.md',
    '.app-i18n-scan.cjs',
    '.app-i18n-scan.json',
    'PROMPT MAESTRO DE INGENIERIA DE SOFTWARE.docx',
    '40876.jpg',
    'LOGO COMEDOR UNCA.png'
  )

  return -not $hasExcludedDirectory -and -not $isUnapprovedBackup -and -not $isSecret -and -not $isGenerated -and
    -not $isArchive -and -not $isMachineLocal -and -not $isUnneeded
}

function New-SystemArchive {
  param([string]$Name, [switch]$IncludeBuild, [switch]$IncludeMasterSnapshot)

  $destination = Join-Path $OutputDirectory ($Name + '.zip')
  $temporaryPath = Join-Path $OutputDirectory ($Name + '.' + [guid]::NewGuid().ToString('N') + '.tmp')
  $stream = [System.IO.File]::Open($temporaryPath, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::None)
  $archive = [System.IO.Compression.ZipArchive]::new($stream, [System.IO.Compression.ZipArchiveMode]::Create, $false)

  try {
    Get-ChildItem -LiteralPath $root -File -Recurse -Force | ForEach-Object {
      $relative = $_.FullName.Substring($root.Length + 1).Replace('\', '/')
      if (-not (Test-PortableEntry $relative -IncludeBuild:$IncludeBuild -IncludeMasterSnapshot:$IncludeMasterSnapshot)) { return }
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
        $archive,
        $_.FullName,
        $relative,
        [System.IO.Compression.CompressionLevel]::Optimal
      ) | Out-Null
    }
  }
  finally {
    $archive.Dispose()
  }

  try {
    $check = [System.IO.Compression.ZipFile]::OpenRead($temporaryPath)
    try {
      $entries = @($check.Entries)
      $entryNames = @($entries | ForEach-Object { $_.FullName.Replace('\', '/') })
      $required = @(
        'README.md',
        '.env.example',
        'package.json',
        'package-lock.json',
        'client/src/main.tsx',
        'server/index.ts',
        'shared/domain.ts',
        'database/comedor_unca.sql',
        'docs/despliegue-portable.md'
      )
      if ($IncludeMasterSnapshot) {
        $required += @(
          'Backup/master-snapshot/database.sql.aes256gcm',
          'Backup/master-snapshot/environment.env.aes256gcm',
          'Backup/master-snapshot/restore-report.json'
        )
      }
      $missing = @($required | Where-Object { $_ -notin $entryNames })
      $unsafe = @($entries | Where-Object {
        $entryName = $_.FullName.Replace('\', '/')
        $entryBaseName = [System.IO.Path]::GetFileName($entryName)
        $parts = $entryName -split '/'
        $allowedMasterEntries = @(
          'Backup/master-snapshot/database.sql.aes256gcm',
          'Backup/master-snapshot/environment.env.aes256gcm',
          'Backup/master-snapshot/restore-report.json'
        )
        $isAllowedMasterEntry = $IncludeMasterSnapshot -and ($entryName -in $allowedMasterEntries)
        $isBackupEntry = ($parts -contains 'Backup') -and -not $isAllowedMasterEntry
        $entryBaseName -eq '.env' -or
          ($entryBaseName -like '.env.*' -and $entryBaseName -ne '.env.example') -or
          (@('.git', 'node_modules', '.playwright-mcp', 'dist-server', 'coverage', 'logs', 'storage') | Where-Object { $parts -contains $_ }) -or
          $isBackupEntry -or
          $entryBaseName -match '\.(zip|rar|7z|tar|gz|tsbuildinfo|log)$'
      })

      if ($missing.Count -gt 0) { throw "Required files missing from $Name`: $($missing -join ', ')" }
      if ($unsafe.Count -gt 0) { throw "Local or sensitive files found in $Name." }
      if ($IncludeBuild -and 'dist/index.html' -notin $entryNames) { throw 'The operational package has no dist/index.html.' }
      if (-not $IncludeBuild -and @($entryNames | Where-Object { $_ -like 'dist/*' }).Count -gt 0) {
        throw 'The GitHub source package unexpectedly contains dist files.'
      }
      if ($IncludeMasterSnapshot -and @($entryNames | Where-Object { $_ -like 'Backup/*' }).Count -ne 3) {
        throw 'The master package must contain only the three verified encrypted snapshot files.'
      }

      $secretKeys = @('DATABASE_URL', 'DB_PASSWORD', 'GOOGLE_CLIENT_SECRET', 'SESSION_SECRET', 'QR_SIGNING_SECRET', 'TOTP_ENCRYPTION_SECRET', 'COCINEROIA_LLM_API_KEY', 'BACKUP_ENCRYPTION_KEY', 'FISERV_API_KEY')
      $environmentEntry = $check.GetEntry('.env.example')
      $reader = [System.IO.StreamReader]::new($environmentEntry.Open())
      try {
        $environmentText = $reader.ReadToEnd()
      }
      finally {
        $reader.Dispose()
      }
      foreach ($line in ($environmentText -split "`r?`n")) {
        if ($line -match '^\s*([A-Z0-9_]+)\s*=\s*(.*)$' -and $matches[1] -in $secretKeys -and $matches[2].Trim().Length -gt 0) {
          throw "A secret-like value is configured in .env.example ($($matches[1]))."
        }
      }
    }
    finally {
      $check.Dispose()
    }

    Move-Item -LiteralPath $temporaryPath -Destination $destination -Force
    $finalCheck = [System.IO.Compression.ZipFile]::OpenRead($destination)
    try {
      return [pscustomobject]@{
        Package = $destination
        Entries = $finalCheck.Entries.Count
        SizeMB = [math]::Round((Get-Item -LiteralPath $destination).Length / 1MB, 2)
      }
    }
    finally {
      $finalCheck.Dispose()
    }
  }
  catch {
    if (Test-Path -LiteralPath $temporaryPath) { Remove-Item -LiteralPath $temporaryPath -Force }
    throw
  }
}

& npm run build
if ($LASTEXITCODE -ne 0) { throw 'No se pudo construir el cliente de producción.' }

& node .\scripts\create-master-snapshot.mjs
if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear y verificar la instantánea completa del sistema.' }

New-SystemArchive -Name 'SistemaComedor2027' -IncludeBuild -IncludeMasterSnapshot
New-SystemArchive -Name 'SistemaComedorGitHub2027'

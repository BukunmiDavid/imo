# Builds a release-signed APK for ìmọ̀.
#
# Windows cannot build this project from its normal home because CMake object
# paths exceed MAX_PATH, so the project is mirrored to a short root (C:\i) and
# built there. The signing key lives outside the repository and is passed in
# through environment variables.
#
# Usage:
#   $env:IMO_KEYSTORE_FILE     = "C:\Users\JORC\.imo-secrets\imo-release.keystore"
#   $env:IMO_KEYSTORE_PASSWORD = "..."
#   $env:IMO_KEY_ALIAS         = "imo"
#   $env:IMO_KEY_PASSWORD      = "..."
#   powershell -File tools/build-release.ps1
#
# Optional: -BuildRoot C:\i -Architectures "arm64-v8a,armeabi-v7a" -SkipSync

[CmdletBinding()]
param(
    [string]$BuildRoot = "C:\i",
    [string]$Architectures = "arm64-v8a,armeabi-v7a",
    [switch]$SkipSync
)

$ErrorActionPreference = "Stop"

$repo = Split-Path -Parent $PSScriptRoot
$jdk = "C:\Users\JORC\.imo-build\jdk\jdk-17.0.21.1+2"
$sdk = "C:\Users\JORC\.imo-build\sdk"

foreach ($name in "IMO_KEYSTORE_FILE", "IMO_KEYSTORE_PASSWORD", "IMO_KEY_ALIAS") {
    if (-not (Get-Item "env:$name" -ErrorAction SilentlyContinue)) {
        throw "Missing environment variable $name. See the header of this script."
    }
}
if (-not $env:IMO_KEY_PASSWORD) { $env:IMO_KEY_PASSWORD = $env:IMO_KEYSTORE_PASSWORD }

$version = (Get-Content (Join-Path $repo "app.json") -Raw | ConvertFrom-Json).expo.version
Write-Host "Building ìmọ̀ $version into $BuildRoot"

if (-not $SkipSync) {
    Write-Host "Mirroring source to $BuildRoot ..."
    $null = robocopy $repo $BuildRoot /MIR /NFL /NDL /NJH /NJS /NP /R:1 /W:1 `
        /XD "$repo\node_modules" "$repo\.git" "$repo\dist" "$repo\.expo" "$repo\android" "$repo\.claude"
    if ($LASTEXITCODE -ge 8) { throw "robocopy failed with code $LASTEXITCODE" }
}

$gradleFile = Join-Path $BuildRoot "android\app\build.gradle"
if (-not (Test-Path $gradleFile)) {
    throw "No generated android project at $gradleFile. Run 'npx expo prebuild --platform android' in $BuildRoot first."
}

$gradle = Get-Content $gradleFile -Raw
$original = $gradle

# 1. Keep CMake object paths short.
if ($gradle -notmatch "CMAKE_OBJECT_PATH_MAX") {
    $gradle = $gradle -replace "(?m)^(\s*)externalNativeBuild \{\r?\n(\s*)cmake \{\r?\n", "`$0`$2    arguments `"-DCMAKE_OBJECT_PATH_MAX=200`"`r`n"
}

# 2. Add the permanent release signing config.
if ($gradle -notmatch "signingConfigs \{\s*[\s\S]*?release \{") {
    $releaseConfig = @"
        release {
            // Permanent ìmọ̀ release key. Credentials come from the environment.
            storeFile file(System.getenv("IMO_KEYSTORE_FILE"))
            storePassword System.getenv("IMO_KEYSTORE_PASSWORD")
            keyAlias System.getenv("IMO_KEY_ALIAS")
            keyPassword System.getenv("IMO_KEY_PASSWORD")
        }
"@
    $gradle = $gradle -replace "(?s)(signingConfigs \{\r?\n\s*debug \{[^}]*\}\r?\n)", "`$1$releaseConfig"
}

# 3. Sign the release build with that config instead of the debug key.
if ($gradle -match "(?s)release \{[^}]*signingConfig signingConfigs\.debug") {
    $gradle = $gradle -replace "(?s)(release \{\r?\n)(\s*)(?://[^\r\n]*\r?\n\s*)*(signingConfig signingConfigs\.debug)", "`$1`$2signingConfig signingConfigs.release"
}

if ($gradle -ne $original) {
    Set-Content -Path $gradleFile -Value $gradle -NoNewline
    Write-Host "Patched android/app/build.gradle"
}
if ($gradle -notmatch "signingConfigs\.release") {
    throw "Release signing config was not applied. Check $gradleFile"
}

$env:JAVA_HOME = $jdk
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk
$env:Path = "$jdk\bin;$env:Path"
$env:NODE_ENV = "production"

Push-Location (Join-Path $BuildRoot "android")
try {
    $log = Join-Path $BuildRoot "gradle-release.log"
    & .\gradlew.bat assembleRelease "-PreactNativeArchitectures=$Architectures" --console=plain *> $log
    if ($LASTEXITCODE -ne 0) {
        Get-Content $log -Tail 40
        throw "Gradle failed with exit code $LASTEXITCODE (full log: $log)"
    }
}
finally {
    Pop-Location
}

$apk = Join-Path $BuildRoot "android\app\build\outputs\apk\release\app-release.apk"
$outDir = Join-Path $repo "dist"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$dest = Join-Path $outDir "imo-$version.apk"
Copy-Item $apk $dest -Force

$hash = (Get-FileHash $dest -Algorithm SHA256).Hash
$size = [Math]::Round((Get-Item $dest).Length / 1MB, 1)
Write-Host ""
Write-Host "APK:    $dest"
Write-Host "Size:   $size MB"
Write-Host "SHA256: $hash"

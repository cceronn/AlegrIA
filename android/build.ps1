param(
    [string]$Jdk,
    [string]$BuildTools,
    [string]$PlatformJar,
    [string]$Version = '0.24.0',
    [switch]$InitializeSigning
)

$ErrorActionPreference = 'Stop'
$toolRoot = Join-Path $env:LOCALAPPDATA 'AlegrIA/android-tools'
if (!$Jdk) { $Jdk = (Get-ChildItem -LiteralPath $toolRoot -Directory -Filter 'jdk-*' | Select-Object -First 1).FullName }
if (!$BuildTools) { $BuildTools = Join-Path $toolRoot 'build-tools/android-15' }
if (!$PlatformJar) { $PlatformJar = Join-Path $toolRoot 'platform/android-35/android.jar' }
if ($Version -notmatch '^(\d+)\.(\d{1,3})\.(\d{1,3})$') { throw 'Usa una versión X.Y.Z.' }
$versionCode = 1000000 * [int]$Matches[1] + 1000 * [int]$Matches[2] + [int]$Matches[3]
if ($versionCode -lt 1 -or $versionCode -gt 2100000000) { throw 'Código de versión fuera del rango de Android.' }

$java = Join-Path $Jdk 'bin/java.exe'
$javac = Join-Path $Jdk 'bin/javac.exe'
$jar = Join-Path $Jdk 'bin/jar.exe'
$keytool = Join-Path $Jdk 'bin/keytool.exe'
$aapt = Join-Path $BuildTools 'aapt2.exe'
$zipalign = Join-Path $BuildTools 'zipalign.exe'
$signer = Join-Path $BuildTools 'lib/apksigner.jar'
$d8 = Join-Path $BuildTools 'lib/d8.jar'
foreach ($path in @($java,$javac,$jar,$keytool,$aapt,$zipalign,$signer,$d8,$PlatformJar)) {
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "No se encontró $path" }
}

function Invoke-AndroidTool([string]$Tool, [string[]]$Arguments) {
    & $Tool @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Falló $(Split-Path $Tool -Leaf), código $LASTEXITCODE." }
}

$signingDir = Join-Path $env:LOCALAPPDATA 'AlegrIA/signing'
$keystore = Join-Path $signingDir 'alegria-release.p12'
$protectedPassword = Join-Path $signingDir 'alegria-release.dpapi'
$work = Join-Path $env:TEMP ('alegria-android-' + [guid]::NewGuid().ToString('N'))
$project = Split-Path -Parent $PSScriptRoot
$releaseDir = Join-Path $project 'web/downloads'

try {
    if ($InitializeSigning) {
        if ((Test-Path -LiteralPath $keystore) -or (Test-Path -LiteralPath $protectedPassword)) {
            throw 'Ya existe material de firma. Compila con la clave existente.'
        }
        New-Item -ItemType Directory -Force -Path $signingDir | Out-Null
        $passwordBytes = [byte[]]::new(32)
        [System.Security.Cryptography.RandomNumberGenerator]::Fill($passwordBytes)
        $env:ALEGRIA_ANDROID_SIGN_PASSWORD = [Convert]::ToBase64String($passwordBytes)
        $secure = ConvertTo-SecureString $env:ALEGRIA_ANDROID_SIGN_PASSWORD -AsPlainText -Force
        $secure | ConvertFrom-SecureString | Set-Content -LiteralPath $protectedPassword -NoNewline
        Invoke-AndroidTool $keytool @('-genkeypair','-noprompt','-storetype','PKCS12','-keystore',$keystore,
            '-storepass:env','ALEGRIA_ANDROID_SIGN_PASSWORD','-alias','alegria','-keyalg','RSA',
            '-keysize','3072','-validity','12000','-dname','CN=AlegrIA,O=NoguIA,C=CO')
    }
    if (!(Test-Path -LiteralPath $keystore) -or !(Test-Path -LiteralPath $protectedPassword)) {
        throw 'Falta la clave de firma o su contraseña protegida.'
    }
    $secure = Get-Content -LiteralPath $protectedPassword | ConvertTo-SecureString
    $env:ALEGRIA_ANDROID_SIGN_PASSWORD = [System.Net.NetworkCredential]::new('', $secure).Password

    $resources = Join-Path $work 'res'
    $icons = Join-Path $resources 'drawable-nodpi'
    $classes = Join-Path $work 'classes'
    $sources = Join-Path $work 'sources'
    $dex = Join-Path $work 'dex'
    New-Item -ItemType Directory -Force -Path $icons,$classes,$dex | Out-Null
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'res/values') -Destination $resources -Recurse
    Copy-Item -LiteralPath (Join-Path $project 'web/brand/icon-192.png') -Destination (Join-Path $icons 'alegria_icon.png')
    $compiled = Join-Path $work 'resources.zip'
    $unsigned = Join-Path $work 'unsigned.apk'
    $aligned = Join-Path $work 'aligned.apk'
    $signed = Join-Path $work 'signed.apk'

    Invoke-AndroidTool $aapt @('compile','--dir',$resources,'-o',$compiled)
    Invoke-AndroidTool $aapt @('link','-I',$PlatformJar,'--manifest',(Join-Path $PSScriptRoot 'AndroidManifest.xml'),
        '--min-sdk-version','26','--target-sdk-version','35','--version-name',$Version,'--version-code',
        "$versionCode",'--java',$sources,'-o',$unsigned,$compiled)
    $resourceSource = Join-Path $sources 'co/noguia/alegria/R.java'
    $javaSources = Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'src') -Filter '*.java' | ForEach-Object FullName
    Invoke-AndroidTool $javac (@('-encoding','UTF-8','--release','8','-classpath',$PlatformJar,'-d',$classes) +
        $javaSources + @($resourceSource))
    $classPaths = Get-ChildItem -LiteralPath $classes -Recurse -Filter '*.class' | ForEach-Object FullName
    Invoke-AndroidTool $java (@('-cp',$d8,'com.android.tools.r8.D8','--release','--min-api','26','--lib',$PlatformJar,'--output',$dex) + $classPaths)
    Invoke-AndroidTool $jar @('--update','--file',$unsigned,'--no-compress','-C',$dex,'classes.dex')
    Invoke-AndroidTool $zipalign @('4',$unsigned,$aligned)
    Invoke-AndroidTool $java @('-jar',$signer,'sign','--ks',$keystore,'--ks-key-alias','alegria',
        '--ks-pass','env:ALEGRIA_ANDROID_SIGN_PASSWORD','--v4-signing-enabled','false','--out',$signed,$aligned)
    Invoke-AndroidTool $java @('-jar',$signer,'verify','--verbose','--print-certs',$signed)
    New-Item -ItemType Directory -Force -Path $releaseDir | Out-Null
    Copy-Item -LiteralPath $signed -Destination (Join-Path $releaseDir 'alegria-android.apk')
} finally {
    Remove-Item Env:ALEGRIA_ANDROID_SIGN_PASSWORD -ErrorAction SilentlyContinue
    if (Test-Path -LiteralPath $work) {
        $resolvedWork = (Resolve-Path -LiteralPath $work).Path
        $tempPath = (Resolve-Path -LiteralPath $env:TEMP).Path.TrimEnd('\') + '\'
        if ($resolvedWork.StartsWith($tempPath, [StringComparison]::OrdinalIgnoreCase)) {
            Remove-Item -LiteralPath $resolvedWork -Recurse -Force
        }
    }
}

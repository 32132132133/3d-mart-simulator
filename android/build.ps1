$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$and = $PSScriptRoot
$sdk = 'C:\Users\gu214\android-emu\sdk'
$bt = Join-Path $sdk 'build-tools\36.1.0'
$jar = Join-Path $sdk 'platforms\android-36\android.jar'
$jdk = 'C:\Users\gu214\android-emu\jdk'
$env:JAVA_HOME = $jdk
$env:PATH = (Join-Path $jdk 'bin') + ';' + $env:PATH
$dist = Join-Path $root 'dist'
$B = Join-Path $and 'build'
$A = Join-Path $and 'assets_demo'
if (Test-Path $B) { Remove-Item $B -Recurse -Force }
if (Test-Path $A) { Remove-Item $A -Recurse -Force }
New-Item -ItemType Directory -Force -Path "$B\obj", "$B\dex", "$A\www" | Out-Null
Copy-Item "$dist\*" "$A\www" -Recurse -Force
Set-Location $and

& "$bt\aapt2.exe" compile --dir res -o "$B\res.zip"
if ($LASTEXITCODE -ne 0) { throw 'aapt2 compile failed' }
$link = @('-I', $jar, '--manifest', 'AndroidManifest.xml', '--rename-manifest-package', 'com.pjk.jangbogi',
  '-A', $A, "$B\res.zip", '--min-sdk-version', '26', '--target-sdk-version', '36',
  '--version-code', '18', '--version-name', '2.7.1', '-0', 'webp', '-0', 'woff2', '-0', 'glb')
& "$bt\aapt2.exe" link -o "$B\base.apk" @link --java "$B\gen"
if ($LASTEXITCODE -ne 0) { throw 'aapt2 link failed' }
$javaFiles = @(Get-ChildItem -Recurse -File -Include *.java "$and\src", "$B\gen" | ForEach-Object { $_.FullName })
$ErrorActionPreference = 'Continue'
& "$jdk\bin\javac.exe" -encoding UTF-8 --release 11 -classpath $jar -d "$B\obj" @javaFiles 2>&1 | Where-Object { $_ -notmatch 'Picked up|^Note:|deprecated API|^\s*$|^\s+\^' }
if ($LASTEXITCODE -ne 0) { throw 'javac failed' }
$ErrorActionPreference = 'Stop'
$classes = @(Get-ChildItem -Recurse -File -Include *.class "$B\obj" | ForEach-Object { $_.FullName })
& "$bt\d8.bat" --release --min-api 26 --lib $jar --output "$B\dex" @classes
if ($LASTEXITCODE -ne 0) { throw 'd8 failed' }

# APK (for direct install)
Copy-Item "$B\base.apk" "$B\unsigned.apk" -Force
Add-Type -AssemblyName System.IO.Compression.FileSystem
$z = [System.IO.Compression.ZipFile]::Open("$B\unsigned.apk", 'Update')
[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z, "$B\dex\classes.dex", 'classes.dex', 'Optimal') | Out-Null
$z.Dispose()
& "$bt\zipalign.exe" -p -f 4 "$B\unsigned.apk" "$B\aligned.apk"
& "$bt\apksigner.bat" sign --ks "$and\keystore\jangbogi.jks" --ks-key-alias jangbogi --ks-pass pass:5uTv4MgKtHDatkwUb0gp --key-pass pass:5uTv4MgKtHDatkwUb0gp --out "$B\mart3d-2.7.1.apk" "$B\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw 'apksigner failed' }

# AAB (for Google Play)
& "$bt\aapt2.exe" link --proto-format -o "$B\proto.apk" @link
if ($LASTEXITCODE -ne 0) { throw 'aapt2 proto link failed' }
$mod = "$B\mod"
New-Item -ItemType Directory -Force -Path "$mod\manifest", "$mod\dex" | Out-Null
[System.IO.Compression.ZipFile]::ExtractToDirectory("$B\proto.apk", $mod)
Move-Item "$mod\AndroidManifest.xml" "$mod\manifest\AndroidManifest.xml" -Force
Copy-Item "$B\dex\classes.dex" "$mod\dex\classes.dex" -Force
Add-Type -AssemblyName System.IO.Compression.FileSystem
if (Test-Path "$B\base.zip") { Remove-Item "$B\base.zip" -Force }
$zip = [System.IO.Compression.ZipFile]::Open("$B\base.zip", 'Create')
Get-ChildItem -Recurse -File $mod | ForEach-Object {
  $rel = $_.FullName.Substring($mod.Length + 1) -replace '\\', '/'
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel, 'Optimal') | Out-Null
}
$zip.Dispose()
& "$jdk\bin\java.exe" -jar 'C:\Users\gu214\Deepseek\bundletool.jar' build-bundle --modules="$B\base.zip" --output="$B\mart3d-2.7.1.aab"
if ($LASTEXITCODE -ne 0) { throw 'bundletool failed' }
& "$jdk\bin\jarsigner.exe" -keystore "$and\keystore\jangbogi.jks" -storepass 5uTv4MgKtHDatkwUb0gp -keypass 5uTv4MgKtHDatkwUb0gp -sigalg SHA256withRSA -digestalg SHA-256 "$B\mart3d-2.7.1.aab" jangbogi
if ($LASTEXITCODE -ne 0) { throw 'jarsigner failed' }
Get-ChildItem "$B\mart3d-2.7.1.*" | Select-Object Name, Length


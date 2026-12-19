$ErrorActionPreference="Stop"
$base=Join-Path $env:LOCALAPPDATA "AlegrIA\motor"
New-Item -ItemType Directory -Force -Path $base | Out-Null
function Install-AlegriaFile($name,$url,$sha){
  $target=Join-Path $base $name
  if(!(Test-Path -LiteralPath $target) -or (Get-FileHash -LiteralPath $target).Hash -ne $sha){
    curl.exe -4 -fLsS --retry 4 --retry-all-errors --connect-timeout 12 -C - --max-time 1800 $url -o "$target.part"
    if($LASTEXITCODE -ne 0 -or (Get-FileHash -LiteralPath "$target.part").Hash -ne $sha){throw "No se pudo verificar $name"}
    Move-Item -LiteralPath "$target.part" -Destination $target -Force
  }
}
Install-AlegriaFile "llama.zip" "https://github.com/ggml-org/llama.cpp/releases/download/b13494/llama-b13494-bin-win-cpu-x64.zip" "60d3182c9ef369847771545e47a28904823e3309ca5c36044f1ab503c00acf9f"
if((Test-Path "$base\bin\llama-server.exe") -and (Get-Process llama-server -ErrorAction SilentlyContinue)){throw "Cierra el motor antes de reinstalar."}
Expand-Archive -LiteralPath "$base\llama.zip" -DestinationPath "$base\bin" -Force
Get-ChildItem "$base\bin" -Recurse -Filter "*server.exe" | Select-Object FullName
Install-AlegriaFile "qwen.gguf" "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf" "6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e"

param([ValidateSet("off","ollama","openai")][string]$Provider="off")
$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
if (!(Test-Path .venv/Scripts/python.exe)) {throw "Follow the Python setup section of README.md first."}
if ($Provider -eq "openai" -and !$env:OPENAI_API_KEY) { throw "External inference requires a server key. Use off or ollama for local use." }
$env:HARBOR_AI=$Provider
.venv/Scripts/python -m uvicorn server.main:api --host 127.0.0.1 --port 8920 --no-access-log

@echo off
cd /d "%~dp0"
echo Publishes the public starter app only to your Cloudflare account.
echo No review history, private lexicon, papers or research corpus are included.
where npx.cmd >nul 2>&1
if errorlevel 1 (
 echo Install Node.js LTS and reopen this file.
 pause
 exit /b 1
)
if not exist public\index.html exit /b 1
for /f "delims=" %%F in ('dir /b /a public') do if /i not "%%F"=="index.html" (
 echo Unexpected file in public. Stopping.
 pause
 exit /b 1
)
call npx.cmd --yes wrangler@4.177.0 login
if errorlevel 1 goto failed
call npx.cmd --yes wrangler@4.177.0 whoami
if errorlevel 1 goto failed
call npx.cmd --yes wrangler@4.177.0 deploy --config wrangler.toml
if errorlevel 1 goto failed
echo Open the workers.dev address shown above.
pause
exit /b 0
:failed
echo Cloudflare setup did not complete.
pause
exit /b 1

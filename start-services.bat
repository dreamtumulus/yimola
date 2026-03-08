@echo off
echo Starting Yimola services...

REM Start backend API
start /B cmd /c "cd C:\Users\Administrator\Documents\Yimola\packages\server && npx tsx src/index.ts > C:\tmp\yimola-api.log 2>&1"

REM Wait for backend to start
timeout /t 5 /nobreak > nul

REM Start frontend web
start /B cmd /c "cd C:\Users\Administrator\Documents\Yimola\packages\mobile && npx expo start --web --port 8082 > C:\tmp\yimola-web.log 2>&1"

REM Wait for frontend to start
timeout /t 10 /nobreak > nul

REM Start frpc tunnel
start /B cmd /c "C:\Users\Administrator\.local\bin\frpc.exe -c C:\tmp\frpc.toml > C:\tmp\frpc.log 2>&1"

echo All services started.

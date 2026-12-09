@echo off
cd /d "%~dp0"
npm run dev >> dev-run.log 2>&1

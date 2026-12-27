@echo off
title TradeX AI - Master Launcher
echo ========================================================
echo           TradeX AI - Starting Platform Services        
echo ========================================================

:: 1. Ollama Local LLM Engine (Port 11434)
start "Ollama Engine (Port 11434)" cmd /k "ollama serve"
timeout /t 2 >nul

:: 2. ML Service - XGBoost, LSTM, Ensemble (Port 8000)
start "ML Service (Port 8000)" cmd /k "cd ml-service && .venv\Scripts\activate && uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"
timeout /t 1 >nul

:: 3. AI Assistant Microservice - Qwen2.5-3B (Port 8001)
start "AI Assistant (Port 8001)" cmd /k "cd ai-assistant && .venv\Scripts\activate && uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload"
timeout /t 1 >nul

:: 4. Node.js Express Backend (Port 5000)
start "Express Backend (Port 5000)" cmd /k "cd backend && npm run dev"
timeout /t 1 >nul

:: 5. React Frontend (Port 5173)
start "React Frontend (Port 5173)" cmd /k "cd frontend && npm run dev"

echo.
echo All services have been launched in separate terminal windows:
echo   - Ollama LLM:      http://127.0.0.1:11434
echo   - ML Service:      http://127.0.0.1:8000
echo   - AI Assistant:    http://127.0.0.1:8001
echo   - Express Backend: http://localhost:5000
echo   - Frontend UI:     http://localhost:5173
echo.
echo You can open your browser at: http://localhost:5173
pause


#!/usr/bin/env bash
set -e

ROOT_DIR="$HOME/Desktop/Angular/paypilot-bill-management"
BACKEND_LOG="/tmp/paypilot-backend.log"
FRONTEND_LOG="/tmp/paypilot-frontend.log"

echo "🔄 Restarting Spring Boot backend with live OTP log capture..."
kill -9 $(lsof -t -i:8080) 2>/dev/null || true
cd "$ROOT_DIR/paypilot-backend"
./mvnw spring-boot:run > "$BACKEND_LOG" 2>&1 &
BACKEND_PID=$!

echo "⏳ Waiting for Backend (port 8080)..."
for i in {1..45}; do
  if curl -s http://localhost:8080/api/auth/login > /dev/null 2>&1 || lsof -i:8080 > /dev/null 2>&1; then
    break
  fi
  sleep 1
done

if ! lsof -i:4200 > /dev/null 2>&1; then
  echo "🚀 Starting Angular frontend (port 4200)..."
  cd "$ROOT_DIR/paypilot-frontend"
  npm start > "$FRONTEND_LOG" 2>&1 &
  for i in {1..45}; do
    if curl -s http://localhost:4200 > /dev/null 2>&1; then
      break
    fi
    sleep 1
  done
fi

echo "🧪 Running Full Start-to-End Playwright Automation Suite..."
cd "$ROOT_DIR/paypilot-frontend"
npx playwright test e2e/paypilot-e2e.spec.ts --reporter=list

#!/usr/bin/env bash
set -euo pipefail

echo "==> Building ChronoGrid web bundle (with offline alarm WAVs)..."
npm run build

echo "==> Installing Capacitor CLI & Android platform (if missing)..."
if [ ! -d "node_modules/@capacitor/core" ]; then
  npm install @capacitor/core @capacitor/android
  npm install -D @capacitor/cli
fi

if [ ! -d "android" ]; then
  npx cap add android
fi

echo "==> Syncing offline dist/ assets into Android project..."
npx cap sync android

echo "==> Compiling debug APK..."
cd android
chmod +x ./gradlew
./gradlew assembleDebug

APK_PATH="app/build/outputs/apk/debug/app-debug.apk"
echo "==> Done! Offline APK created at: android/${APK_PATH}"

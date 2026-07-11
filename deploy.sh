#!/bin/bash

# 結束若發生錯誤
set -e

echo "🚀 開始部署流程..."

# 1. 確保在根目錄
cd "$(dirname "$0")"

# 2. 清理或建立 dist 目錄
rm -rf dist
mkdir -p dist

# 3. 複製入口首頁到 dist
echo "📦 打包根目錄首頁..."
cp index.html dist/
cp favicon.png dist/

# 4. 打包子專案: kanamaster2
echo "🏗️ 正在編譯 apps/kanamaster2..."
cd apps/kanamaster2
if [ ! -d "node_modules" ]; then
  npm install
fi
npm run build
cd ../..

# 5. 將子專案產出移至 dist/kanamaster2
echo "📂 整理目錄結構..."
mkdir -p dist/kanamaster2
cp -r apps/kanamaster2/dist/* dist/kanamaster2/

# 6. 部署至 Firebase Hosting 與更新 Firestore 規則
echo "📤 正在發佈至 Firebase..."
firebase deploy --only hosting,firestore:rules

echo "✅ 部署完成！"
echo "🌐 您的網站預計在幾分鐘後上線："
echo "   https://lss-webfactory.web.app/"


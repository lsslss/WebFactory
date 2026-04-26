# 原子技能庫 (Atomic Skills)

| 技能名稱 | 執行指令 (範例) | 使用時機 |
| :--- | :--- | :--- |
| `scaffold-app` | `mkdir -p apps/$1 && cp template.html apps/$1/index.html` | 建立新程式資料夾與基礎結構。 |
| `fb-emulator` | `firebase emulators:start` | 本地測試 Firestore 邏輯。 |
| `gh-push` | `git add . && git commit -m "$1" && git push` | 將代碼同步至 GitHub。 |
| `deploy-pages` | `gh cp-remote -b gh-pages` | 將最新狀態發佈至 GitHub Pages。 |
| `update-portal` | `node update-index.js` | 自動將新程式連結加入根目錄的 index.html。 |

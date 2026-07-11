# KanaMaster2 專案上下文 (Context)

## 專案概述
- **目標**: 日語五十音與單字學習工具。
- **架構**: Vite + React + TypeScript + Tailwind CSS + Firebase。
- **狀態**: 已從舊獨立倉庫遷移至 `WebFactory` Monorepo 的 `apps/kanamaster2/`。

## 環境設定 (2026-07-12 更新)
- **Node.js**: 已升級至 **v20.20.2** (透過 nvm)。
- **Git**: 隸屬於 `WebFactory` 根目錄 Git 倉庫。
- **Firebase**: 已安裝 `firebase-tools` (v15.15.0)，已成功進行 Hosting 與 Firestore 設定。
- **Edge-TTS**: 在 Linux 上本地安裝了 `edge-tts` python CLI 工具，做為高品質音訊產生器。
- **Firestore 安全規則**: 
  ```javascript
  match /{document=**} {
    allow read, write: if request.time < timestamp.date(2026, 12, 31);
  }
  ```

## 目前進度與注意事項
- [x] 完成檔案搬遷與 Monorepo 結構對齊。
- [x] 根據 2026-04-28 新規範優化全域 Rules 與 Skills。
- [x] 建立 `course_generator` 技能（基於 v3.4 提示詞）。
- [x] 測試從原始資料到部署的全自動化工作流 (完成 Firebase 遷移與本機測試)。
- [x] 執行視覺大修 Phase 2 (無邊框沈浸式、背面模糊背景浮水印、Note Glassmorphism 彈出視窗)。
- [x] 執行首次正式的 Firebase Hosting 部署測試與 PWA 快取極致瘦身（127 個快取項目）。
- [x] 解決 Android 手機無障礙設定導致的 PWA 縮放與跑版問題，並完成安全規則延長與部署。

## 遺留問題與未來計畫 (2026-07-12)
- **NotebookLM 課程內容生成流程**：
  * 下次將深入討論「如何從 NotebookLM 到新增課程到 Firebase 上架的完整流程」。

## 踩坑與除錯紀錄

### 1. Monorepo 環境變數路徑災難 (2026-04-30)
- 將 `.env.local` 移至根目錄後，Vite 透過 `envDir: '../../'` 讀取很順利。但 Node 腳本（如 `upload_courses.js`）透過 `dotenv` 讀取時，相對路徑必須是 **往上三層 `../../../.env.local`**。少一層會導致變數載入失敗，進而引發 Firestore `INVALID_ARGUMENT` 錯誤。

### 2. CSV Ruby 標註與發音分離 (2026-04-30)
- VoiceVOX 生成語音若混入 `漢字[假名]` 會造成讀音錯誤。已將 `convert_csv.js` 改寫，嚴格確保 `word` / `sentence` 保留標註供 UI 顯示，而 `wordReading` / `sentenceReading` 為純假名專供音訊引擎使用。

### 3. PWA Manifest 安裝資格缺失 (2026-06-04)
- Vite PWA 插件的 `manifest` 必須包含 `display: 'standalone'`、`start_url` 和有效尺寸的 `icons`。若缺少這些屬性，Android/Chrome 等系統將無法觸發安裝 App 橫幅，導致 PWA 無法被安裝在手機上。

### 4. 3D 旋轉卡片與 transform 動畫衝突 (2026-06-04)
- 在 3D 旋轉卡片（帶有 `rotateY(180deg)`）的容器上套用 `transform: scale` 的 CSS 動畫（如 `speaking-pulse`）會直接覆寫旋轉角度，導致背面播音時卡片會突然轉回正面或消失。應改用不影響 `transform` 屬性的 `box-shadow` 發光呼吸動畫。

### 5. PWA 快取 GlobPatterns 重複掃描 (2026-06-04)
- 將待刪除音訊放在 `public/audio/待刪除/` 底下時，因它仍位於 `public` 中，`includeAssets` 與 `globPatterns` 的 `audio/**/*.mp3` 會把待刪除檔案一併預快取，未能省下 PWA 空間。必須將「待刪除」資料夾移到 `public` 目錄之外。

### 6. 微軟 Edge TTS 403 被阻擋與 CLI 方案 (2026-06-04)
- 微軟對 Edge 內建 TTS API 加上了 `Sec-MS-GEC` 短期認證 token 機制。在 Node.js 中使用 websocket 會有高機率收到 403 Forbidden。最穩固的解法是直接在本地安裝 python `edge-tts`，並在 JS 中透過 `execSync` 呼叫 CLI 命令來生成語音。

### 7. Android 系統無障礙縮放（Display Zoom 與 Font Size）跑版問題 (2026-07-12)
- **問題**：Android 手機的無障礙字型放大（Font Size）會觸發瀏覽器的 Font Boosting / Text Autosizing 機制，強行放大網頁文字，導致 UI 卡片版面錯位與重疊。同時，無障礙「螢幕縮放」（Display Zoom）會縮小視埠邏輯像素高度，在 `h-[100dvh]` 容器中搭配 `overflow-hidden` 會將底部操作按鈕擠出螢幕外。
- **解法**：
  1. **JS rem 動態反向補償**：在 `index.html` 的 `<head>` 中注入一個立即執行函數（IIFE），偵測實際的 `1rem` 渲染像素。當系統放大比例大於 1.15 倍時，動態對根節點的 `font-size` 進行反向補償計算，將系統強制放大鎖定在合理範圍內，並藉由 IIFE 防止頁面載入時的 Layout Shift。
  2. **CSS 限制 Font Boosting**：在全域 CSS 中為 `html` 加入 `text-size-adjust: 100%`，主動關閉瀏覽器的自動放大機制。
  3. **響應式卡片最大高度**：將學習卡片的最大高度從固定 `max-h-[720px]` 修改為視埠相關的 `max-h-[58dvh]`。這使得卡片高度在可用垂直高度扁平的手機上自動收縮，留出空間給底部操作按鈕。
  4. **全域規範**：將此守則寫入 `.antigravity/rules`，當作小程式工廠的開發標準。


## 技術細節
- 使用 `edge-tts` CLI / `VoiceVOX` 產生音訊。
- 資料存儲於 Firebase Firestore (`lss-webfactory`)，並透過 Firebase Hosting 部署。
- 支援完全離線功能，並實現了 100% 離線 PWA 快取（圖片及語音檔）。
- **隱私安全**: Firebase API Key 已透過 `.env.local` 管理（統一存放於根目錄），不會上傳至 GitHub。

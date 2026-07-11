# 📱 Android PWA 無障礙縮放（Display Zoom & Font Size）跑版踩坑與解決方案

在開發適配行動端的 Web App 或 PWA 時，若使用者在 Android 手機的「無障礙設定」中調整了 **「字型大小」** 或 **「螢幕縮放」**，常會遇到極嚴重的 UI 排版錯亂、文字溢出重疊，或是操作按鈕被擠出螢幕的問題。

本文件記錄了這些問題的底層原因以及在 `kanamaster2` 專案中驗證成功的終極三層防禦解決方案，避免後續開發其他小程式時重複踩坑。

---

## 🔍 問題剖析

### 1. 字型大小（Font Size）放大 -> 觸發 Font Boosting
* **現象**：網頁內的某些字體被強行放大到不可思議的程度，造成文字重疊、溢出容器或斷行。
* **原因**：Android Chrome 等瀏覽器內建 **Font Boosting (Text Autosizing)** 機制。當瀏覽器認為網頁沒做好行動端適配且文字過小，或者偵測到系統字體放大時，會主動且不成比例地放大特定文字。這會完全打亂我們在 CSS / Tailwind 中設定好的 `rem` 佈局。

### 2. 螢幕縮放（Display Zoom）放大 -> 視埠高度（dvh/vh）嚴重縮水
* **現象**：主卡片將底部的操作按鈕（例如上一張、下一張）擠出了手機螢幕之外，且因為外層容器設定了 `overflow-hidden`，使用者完全無法點擊按鈕。
* **原因**：螢幕縮放是透過縮小視埠的邏輯像素（CSS Pixels）來放大畫面的（例如將 `390px` 寬的手機邏輯解析度降低至 `320px`）。這會同步使可用垂直像素高度縮水。如果內容容器（卡片）設定了固定的最大高度（如 `max-h-[720px]`），在可用高度變扁的手機上，它就會硬生生把其他 `shrink-0` 的元素擠出可視區域。

---

## 🛠️ 終極三層防禦解決方案

### 🛡️ 第一防線：JS 根節點 rem 動態反向補償（針對字型放大）
* **做法**：在 [index.html](file:///home/lss/WebFactory/apps/kanamaster2/index.html) 的 `<head>` 中注入 IIFE 立即執行腳本。
* **核心邏輯**：
  在 DOM 渲染前，藉由一個臨時生成的隱藏 `div` 偵測系統實際渲染出來的 `1rem` 像素大小。如果大於預設的 `16px`（說明系統字體放大了），且放大倍率大於 `1.15` 倍時，我們便對 `document.documentElement.style.fontSize` 進行**反向補償調整**：
  $$\text{compensatedSize} = 16 \times \frac{1.15}{\text{實際放大倍率}}$$
  這能將系統字體的最大自動縮放程度控制在 `1.15` 倍以內。
* **為什麼使用 IIFE 放入 Head？**
  如果等待 `DOMContentLoaded` 再修改 `fontSize`，會造成網頁載入時文字突然「縮小」的排版閃爍（Layout Shift）現象。IIFE 放在 `<head>` 中會在頁面即將渲染前瞬間套用，體驗極致流暢。

### 🛡️ 第二防線：CSS 停用 Font Boosting（雙重保險）
* **做法**：在全域 [index.css](file:///home/lss/WebFactory/apps/kanamaster2/src/index.css) 的 `html` 元素加上 `text-size-adjust` 屬性。
  ```css
  html {
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;
  }
  ```
* **核心邏輯**：主動宣告關閉瀏覽器自作主張的 Font Boosting 功能，強制所有元件的文字大小完全遵守我們寫好的 CSS/Tailwind 規則。

### 🛡️ 第三防線：卡片最大高度響應式 dvh（針對螢幕縮放）
* **做法**：在 [FlashCard.tsx](file:///home/lss/WebFactory/apps/kanamaster2/src/components/FlashCard.tsx) 中將原先卡片限制高度的固定數值改為視埠高度單位 `dvh`/`vh`：
  - 原本：`max-h-[720px]`
  - 修改為：`max-h-[58dvh] sm:max-h-[720px]`
* **核心邏輯**：當手機邏輯高度因為縮放被壓縮時，卡片最大高度會自動以 `58%` 的視埠高度收縮，為頂部 Header 與底部操作按鈕（`shrink-0`）空出充足的顯示面積，確保按鈕永不被擠出螢幕。

---

## 📜 專案行為憲法規避

我們已經將此無障礙適配流程記錄進工廠最高行為憲法 [.antigravity/rules](file:///home/lss/WebFactory/.antigravity/rules) 之中：
> **RULE-UI-01 (Android 系統縮放防禦)**：為了防止 Android 系統無障礙字型放大與螢幕縮放導致 PWA 版面跑版，所有專案的入口 HTML/JS 中必須注入「1rem 字型縮放動態校正與補償腳本」，並優先使用 `rem` 進行間距與字型佈局。
> **RULE-UI-02 (自適應卡片最大高度)**：在高度受限的行動裝置或高縮放比例環境中，主要內容容器（如卡片）的最大高度應採用視埠高度比例（如 `dvh`），以確保底部控制按鈕不會被擠出螢幕。

未來不論是我們還是 AI 子代理在自動化新增、優化其他小程式時，都會主動讀取此規則並遵循此防禦佈局，免去再次踩坑的問題！

# Skill: course_generator
> 模型建議：`gemini-2.0-pro` (處理複雜標註) / `gemini-2.0-flash` (快速生成)

## 功能說明
將原始教學內容（如 NotebookLM 筆記）轉換為嚴格對齊的 "Kana Master v3.4" CSV 格式。

## 系統提示詞 (核心規範)
使用以下規範進行數據生成：
- **絕對拆解**: 禁止多個漢字包在同一個 `[]`，如 `田[たな]中[か]`。
- **欄位定義**: unit, category, primary, reading, meaning, secondary, secondaryReading, notes, emoji。
- **標點與包裹**: 使用日文標點 `。`，所有欄位值必須使用雙引號 `"` 包裹。

## 指令流程
1. 接收用戶提供的原始資料。
2. 產出符合規範的 CSV 文字。
3. 自動呼叫 `write_to_file` 寫入 `apps/kanamaster2/data/[name].csv`。

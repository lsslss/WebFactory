# Skill: gh_pages_publisher
> 模型建議：`gemini-2.0-flash`

## 功能說明
處理 GitHub Pages 靜態發佈與 Git 版本管理。

## 指令集
- **同步提交**: `git add . && git commit -m "[msg]" && git push`
- **發佈至 Pages**: `gh cp-remote -b gh-pages` 或 `bash deploy.sh` (全站部署)
- **環境檢查**: `gh auth status`

# 自動化工作流 (Workflows)

### 工作流：新建小程式 (New App Flow)
1. **節點 1 (Scaffolding)**: 調用 `scaffold-app` 建立目錄。
2. **節點 2 (Initialization)**: 初始化基礎程式碼（HTML/JS/CSS）。
3. **節點 3 (Registration)**: 調用 `update-portal` 將新程式加入入口索引。
4. **節點 4 (Git Sync)**: 調用 `gh-push` 同步至遠端倉庫。

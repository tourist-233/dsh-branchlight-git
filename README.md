# 枝光 Git 4.1.1

## 界面预览

点击图片可查看大图。

### 通用设置

[![通用设置：账号凭据与默认 Git 署名](./docs/screenshots/settings.png)](./docs/screenshots/settings.png)

### 仓库状态

[![仓库状态：工作区改动与远程同步](./docs/screenshots/status.png)](./docs/screenshots/status.png)

### 分支与标签

[![分支与标签：本地分支、远程分支和标签列表](./docs/screenshots/branches.png)](./docs/screenshots/branches.png)

### 提交历史

[![提交历史：提交记录与分支图](./docs/screenshots/history.png)](./docs/screenshots/history.png)

## 主要功能

**枝光 Git（Branchlight Git）** 是 DeepSeek Harness 的可视化 Git 插件。你可以在当前会话里查看代码差异、提交改动、管理分支并同步远程仓库。

- **查看改动**：用文件树浏览变更，切换左右对比或统一视图，按目录、文件或代码块暂存或丢弃未暂存改动。
- **提交与同步**：手动填写或用 AI 生成提交说明，支持提交并推送、获取远程更新和快进拉取。
- **管理分支与历史**：创建、切换或合并分支，管理标签和储藏，通过分支图和文件历史追踪改动，对比当前分支与指定分支的差异。
- **并排审查**：会话标题栏的 Git 标签显示改动文件数；点击「审查」在右侧打开面板，边聊天边查看差异并按文件暂存。**AI 上一轮**标签可查看最近一轮 AI 修改的工作区净变化或可用的工具编辑记录。
- **远程协作**：在 **PR** 标签查看当前分支或全部打开的 Pull Request / Merge Request 及 CI 检查状态，选择目标分支后创建 PR / MR；支持 AI 生成标题与描述，并可确认后让 AI 分析失败的 CI 注解或日志摘要。
- **管理仓库与账号**：克隆或切换仓库，为不同远程仓库绑定账号，设置默认 Git 署名和新仓库的默认分支。

## 快速上手

在本机 Windows 上安装 Git for Windows，并将 DSH 会话权限设为**工作区内修改**或**完全访问**。请只在可信仓库中操作。

1. **打开仓库**：在会话顶部点击 **Git → 仓库**，选择工作区内的仓库，或通过 HTTPS 克隆仓库。
2. **检查改动**：在「状态」页点击文件查看差异。点击 **＋** 暂存整个文件，或点击「暂存此块」只选中部分改动。
3. **提交代码**：填写提交说明，选择**提交更改**或**提交并推送**，核对暂存文件和目标后确认。

如需设置账号或署名，打开左侧的**枝光 Git**。当前仓库的远程地址和账号绑定则在会话的 **Git → 远程仓库管理** 中设置。

> 使用 **AI 生成**时，确认后会将筛选过的代码差异发送给当前会话的模型。请先检查敏感信息。生成说明不会自动提交或推送。

### 远程协作说明

- 支持 GitHub、GitLab 和 Gitee；当前面向同一远程仓库内的分支协作，不包含跨 fork 流程。
- 访问令牌通过本机 Git Credential Manager 读取，只用于访问对应平台，不保存到浏览器、不返回给界面或模型。请在左侧通用设置的账号凭据中配置具有仓库 PR/MR 读取与创建权限的令牌。
- 创建 PR / MR 前请先把当前分支推送到所选远程；创建操作不会自动推送本地提交。AI 生成标题描述只会填入表单，创建仍需要确认。
- GitHub 读取 Actions 检查结果与注解；GitLab 读取 MR pipeline、jobs 与失败日志摘要；Gitee 支持 PR 列表和创建，但 Gitee API v5 暂不提供标准 CI 检查状态，因此不提供 Gitee 的 CI 展示和失败分析。

## 来源与许可证

本项目参考了 [AiCode 的 Git 源码](https://github.com/jieapi/AiCode/tree/main/app/src/main/java/com/aicode/feature/git)和[使用指南](https://github.com/jieapi/AiCode/blob/main/docs-site/docs/guide/git.md)，按 [GNU GPL v3.0（GPL-3.0-only）](./LICENSE) 发布。分发时请保留许可证全文和来源说明。

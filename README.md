# 枝光 Git 5.0.0

## 界面预览

| 通用设置 | 仓库状态 |
| --- | --- |
| [![通用设置](./docs/screenshots/settings.png)](./docs/screenshots/settings.png) | [![仓库状态](./docs/screenshots/status.png)](./docs/screenshots/status.png) |
| **分支与标签** | **提交历史** |
| [![分支与标签](./docs/screenshots/branches.png)](./docs/screenshots/branches.png) | [![提交历史](./docs/screenshots/history.png)](./docs/screenshots/history.png) |

**枝光 Git（Branchlight Git）** 是 DeepSeek Harness 的可视化 Git 插件，可在会话内查看差异、提交改动、管理分支和同步远程仓库。

## 快速上手

在 Windows 上安装 Git for Windows，将 DSH 会话权限设为**工作区内修改**或**完全访问**。请只操作可信仓库。

1. 打开会话顶部的 **Git → 仓库**，选择工作区内的仓库，或通过 HTTPS 克隆。
2. 在 **状态** 页打开文件，检查差异，按文件或代码块暂存。
3. 填写提交说明，核对改动与远程目标后，选择**提交更改**或**提交并推送**。

## 功能一览

- **改动与历史**：统一或分栏 Diff、分支图、文件历史、分支比较和 **AI 上一轮**改动。会话标题栏的 **审查**按钮可在聊天右侧打开差异。
- **Git 管理**：分支、标签、储藏、远程仓库和工作树。工作树支持创建、切换会话目录、快进移交、空间统计和清理；除查看登记信息外，需要**完全访问**。创建不会复制未提交的改动，移交不会推送，移除保留分支。
- **远程协作**：支持 GitHub、GitLab 和 Gitee 的同仓库 PR/MR。创建前须先推送分支；支持 AI 起草标题和描述，GitHub、GitLab 还支持 CI 失败分析。凭据由本机 Git Credential Manager 管理。

## AI 代码审查

- **开始审查**：在 **Git → 状态**或 Diff 工具栏点击 **AI 代码审查**。优先审查暂存区，否则审查已跟踪文件的工作区差异；大改动可分批审查。
- **查看问题与评论**：从发现列表跳到 Diff 对应行，或点击行号旁的按钮添加本地评论。评论只保留在当前打开的工作台；差异变化后，旧标记不再显示在行上。
- **发送选段与请求修复**：在普通的已跟踪文件 Diff 中选取同侧的连续行（最多 30 行、6000 字符），预览后发送到当前会话。也可对指定问题点击 **请求修复**。差异过期时需刷新后重试。
- **合并冲突**：在冲突详情获取只读的 **AI 冲突建议**，或另行 **请求协助**。后者只发送路径，但会话可按原权限读取文件。
- **自定义规则**：在左栏 **枝光 Git → AI 助手**中填写，确认代码审查时才随差异发送。

> 调用模型或向会话发送内容前需要确认。过滤不能识别所有敏感信息，请先核对分享范围，不要填写密钥。插件不会自动应用建议、暂存、提交或推送。

## 通用设置

打开左栏 **枝光 Git**，无需启动会话即可搜索或调整外观、自动刷新、Git 与账号、AI 提示词、PR 和工作树默认选项。

- 默认 Git 署名和默认分支会写入 Git 全局配置；当前仓库的远程和账号绑定在 **Git → 远程仓库管理**中设置。
- **AI 助手**支持额外文件排除项，例如 `*.csv, private/*`，以逗号或换行分隔。
- 偏好可导入、导出或恢复默认。导入会替换当前偏好，缺失项恢复默认；导出的明文 JSON 不含账号、凭据或 Git 全局配置。

## 开发与许可证

修改 `workbench.js` 或 `settings/` 后，运行 `node build-client.mjs` 重新生成客户端入口，再运行 `node --test *.test.mjs`。请勿手工编辑生成的 `client.js`。

参考 [AiCode 的 Git 源码](https://github.com/jieapi/AiCode/tree/main/app/src/main/java/com/aicode/feature/git)和[使用指南](https://github.com/jieapi/AiCode/blob/main/docs-site/docs/guide/git.md)，按 [GNU GPL v3.0（GPL-3.0-only）](./LICENSE) 发布。分发时请保留许可证和来源说明。

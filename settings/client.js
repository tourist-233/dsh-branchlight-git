export function createSettings(R, accounts, preferences) {
  const h=R.createElement
  const {accountKey,globalDefaultKey,globalSignatureKey,providers,providerHosts,readJSON,writeJSON,validProfile,readLocalAccounts}=accounts
  // Keep every helper inside this factory: the client bundle embeds it via Function#toString.
  const NAV_ICONS={
    all:['M4 4h6v6H4z','M14 4h6v6h-6z','M4 14h6v6H4z','M14 14h6v6h-6z'],
    basic:['M4 6h8','M16 6h4','M4 12h3','M11 12h9','M4 18h10','M18 18h2','M12 4v4','M7 10v4','M14 16v4'],
    accounts:['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z','M4 20c1.5-3.2 4.4-4.6 8-4.6s6.5 1.4 8 4.6'],
    environment:['M4 5h16v14H4z','M7 9l2.5 2.5L7 14','M12 15h4'],
    display:['M3 5h18v11H3z','M9 20h6','M12 16v4'],
    refresh:['M20 11a8 8 0 0 0-14.5-4.2L4 9','M4 4v5h5','M4 13a8 8 0 0 0 14.5 4.2L20 15','M20 20v-5h-5'],
    git:['M6 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4','M6 7v14','M6 9c0 3 3 5 7 5h5','M18 12a2 2 0 1 0 0 4 2 2 0 0 0 0-4','M18 16v5'],
    ai:['M12 3l1.8 4.6L18 9.5l-4.2 1.9L12 16l-1.8-4.6L6 9.5l4.2-1.9L12 3z','M18.5 15l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1z'],
    pr:['M6 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4','M6 7v14','M18 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4','M18 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4','M18 7v10','M8 6h8'],
    worktree:['M12 3v5','M6 8h12','M6 8v3','M12 8v3','M18 8v3','M6 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6','M18 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6','M12 11a3 3 0 1 0 0 6 3 3 0 0 0 0-6'],
    data:['M4 7c0-2 3.6-3 8-3s8 1 8 3-3.6 3-8 3-8-1-8-3z','M4 7v10c0 2 3.6 3 8 3s8-1 8-3V7','M4 12c0 2 3.6 3 8 3s8-1 8-3'],
  }
  const labels={
    githubConnected:['GitHub 已连接','GitHub connected'],
    addAccount:['添加另一个 GitHub 账号','Add another GitHub account'],
    accounts:['账号管理','Accounts'],
    addGithub:['GitHub快捷登录','GitHub quick sign-in'],
    addPlatform:['手动配置凭证','Configure credentials manually'],
    noAccounts:['还没有账号，请选择下方的登录或配置方式。','No accounts yet. Choose a sign-in or configuration method below.'],
    addProfile:['保存账号配置','Save account profile'],
    profileProvider:['平台','Provider'],
    profileUsername:['账号用户名','Username'],
    profileEmail:['提交邮箱','Commit email'],
    profileHost:['服务域名','Host'],
    profileToken:['访问令牌（可选）','Access token (optional)'],
    tokenHint:['填写令牌时会存入本机 Git Credential Manager，不写入浏览器配置或仓库；不填写则使用凭据管理器中已有的凭据。','A token is stored in the local Git Credential Manager, never in browser storage or the repository. Leave blank to use existing credentials.'],
    profileHelp:['统一管理 GitHub 快捷登录和手动配置的多平台账号凭证。','Manage quick GitHub sign-ins and manually configured multi-platform credentials in one place.'],
    removeProfile:['移除配置','Remove profile'],
    profileAdded:['账号配置已保存','Account profile saved'],
    profileInvalid:['请填写有效的平台、用户名、提交邮箱和域名。','Enter a valid provider, username, commit email and host.'],
    systemGithub:['GitHub 系统登录','GitHub system sign-in'],
    github:['GitHub','GitHub'],
    gitee:['Gitee','Gitee'],
    gitlab:['GitLab','GitLab'],
    gitea:['Gitea','Gitea'],
    bitbucket:['Bitbucket','Bitbucket'],
    custom:['其他平台','Other'],
    generalSettings:['枝光 Git 通用设置','Branchlight Git settings'],
    sidebarTitle:['枝光 Git','Branchlight Git'],
    generalSubtitle:['本机账号凭据与默认身份设置；无需打开会话。','Local account credentials and default identity. No session is required.'],
    accountLoginMethods:['账号登录方式','Account sign-in methods'],
    defaultAccount:['新仓库默认身份','Default identity for new repositories'],
    defaultHelp:['选择一个已保存账号后点击「设为默认」，会立即写入本机 Git 全局署名；之后初始化新仓库时也会把它写入该仓库的本地身份。不会改动已有仓库的本地配置，但未单独设置身份的仓库仍会沿用全局配置。','Choose a saved account and click Set default to write the local global Git identity. New repositories initialized afterward also receive it as their local identity. Existing repositories keep their local configuration, but repositories without their own identity still fall back to the global setting.'],
    setDefault:['设为默认','Set default'],
    defaultSet:['已设为新仓库默认身份','Default identity selected'],
    noDefault:['还没有设置默认账号。先添加一个手动凭据，或到「基础设置」填写默认 Git 署名。','No default account is set. Add a manual credential, or fill in the default Git identity under Basics.'],
    globalSignature:['默认 Git 署名','Default Git identity'],
    signatureName:['Git 提交姓名','Git commit name'],
    signatureEmail:['Git 提交邮箱','Git commit email'],
    saveSignature:['保存默认署名','Save default identity'],
    signatureSaved:['默认署名已保存到本机全局 Git 配置；不会写入已有仓库的本地配置。','Default identity saved to the local global Git configuration. Existing repositories keep their local configuration.'],
    signatureRequired:['请输入有效的提交姓名和邮箱。','Enter a valid commit name and email.'],
    defaultBranchName:['新仓库默认分支','Default branch for new repositories'],
    defaultBranchNameHelp:['只影响之后初始化的新仓库，不会修改现有仓库或当前分支。','Only affects repositories initialized later. Existing repositories and branches are unchanged.'],
    defaultBranchNamePlaceholder:['例如 main','e.g. main'],
    saveDefaultBranch:['保存默认分支','Save default branch'],
    defaultBranchSaved:['新仓库默认分支已保存。','Default branch saved for new repositories.'],
    environmentDiagnostics:['Git 环境诊断','Git environment diagnostics'],
    environmentDiagnosticsHelp:['只读取本机 Git 与凭据管理器版本，不会修改配置或打开登录流程。','Reads local Git and credential manager versions without changing configuration or starting sign-in.'],
    runDiagnostics:['重新检查','Run diagnostics'],
    gitVersion:['Git 版本','Git version'],
    gcmVersion:['Git Credential Manager','Git Credential Manager'],
    available:['可用','Available'],
    unavailable:['不可用','Unavailable'],
    unknownVersion:['未检测到','Not detected'],
    platform:['系统平台','Platform'],
    githubLogin:['浏览器登录 GitHub','Sign in via browser'],
    authHint:['通过 Git Credential Manager 管理本机账号。退出会影响其他仓库，不撤销网站授权。','Git Credential Manager accounts are shared across repositories. Signing out does not revoke website access.'],
    githubLogout:['退出本机账号','Sign out locally'],
    credentialManager:['Windows 凭据管理器','Windows Credential Manager'],
    gcm:['未检测到 Git Credential Manager','Git Credential Manager unavailable'],
    settingsEyebrow:['本机通用设置','Local preferences'],
    categoryAll:['全部概览','All settings'],
    categoryBasic:['基础设置','Basics'],
    categoryAccounts:['账号与凭据','Accounts & credentials'],
    categoryEnvironment:['Git 环境','Git environment'],
    categoryDisplay:['界面与显示','Interface & display'],
    categoryRefresh:['自动刷新','Auto refresh'],
    categoryGit:['提交与同步','Commit & sync'],
    categoryAi:['AI 助手','AI assistant'],
    categoryPr:['PR 与协作','PR & collaboration'],
    categoryWorktree:['工作树','Worktrees'],
    categoryData:['数据管理','Data management'],
    categoryBasicDesc:['新仓库的默认分支与默认 Git 署名。','Default branch and Git identity for new repositories.'],
    categoryAccountsDesc:['管理本机账号、登录方式与凭据。','Manage local accounts, sign-in methods and credentials.'],
    categoryEnvironmentDesc:['检查本机 Git 与凭据管理器。','Inspect local Git and Git Credential Manager.'],
    categoryDisplayDesc:['Git 工作台的初始页面、文件与差异视图、提交历史显示和标签改动计数。','Initial Git tab, file and diff views, commit history display and Git tab change count.'],
    categoryRefreshDesc:['工作台、右侧审查面板与 Git 标签改动检测的自动刷新开关和间隔。','Auto-refresh switches and intervals for the workbench, review panel and Git tab change detection.'],
    categoryGitDesc:['合并、储藏、推送、提交与比较的默认选择，以及提交说明模板。','Preferred merge, stash, push, commit and comparison defaults, plus the commit message template.'],
    categoryAiDesc:['AI 生成提交说明、PR 文案与 CI 失败分析的开关、输出语言、提示词及敏感文件排除规则。','Toggles, output language, instructions and sensitive-file exclusions for AI commit messages, PR drafts and CI analysis.'],
    categoryPrDesc:['PR 列表范围、创建方式、目标分支、远程仓库与 CI 详情显示。','PR list scope, creation mode, base branch, remote and CI detail display.'],
    categoryWorktreeDesc:['创建工作树的名称、完成后提示、空间预警与默认存放目录。','Worktree names, post-create prompt, size warnings and default storage directory.'],
    categoryDataDesc:['导出或导入本机偏好，以及恢复全部默认设置。不包含账号、凭据或 Git 全局配置。','Export or import local preferences and reset all defaults. Accounts, credentials and global Git config are not included.'],
    settingsCategories:['设置分类','Settings categories'],
    settingsSearch:['搜索全部设置…','Search all settings…'],
    settingsSearchLabel:['搜索设置','Search settings'],
    clearSearch:['清除搜索','Clear search'],
    searchResults:['找到 {count} 项匹配的设置','{count} matching settings'],
    noSearchResults:['没有找到匹配的设置，换个关键词试试吧。','No matching settings. Try a different keyword.'],
    preferencesTitle:['偏好选项','Preferences'],
    preferencesHint:['修改会立即保存在本机。','Changes are saved locally as soon as you make them.'],
    autoSavedHint:['偏好修改会自动保存在本机。','Preference changes are saved locally as you go.'],
    resetPreferences:['恢复本分类默认值','Reset category defaults'],
    preferencesReset:['已恢复本分类的默认偏好。','Category preferences restored to defaults.'],
    preferencesUnavailable:['偏好设置当前不可用。','Preferences are currently unavailable.'],
    noPreferences:['这个分类暂时没有额外偏好项。','No extra preferences in this category yet.'],
    secretHint:['请勿填写访问令牌、密码或其他密钥；凭据请交由 Git Credential Manager 保管。','Do not enter access tokens, passwords or other secrets here. Keep credentials in Git Credential Manager.'],
    enabled:['已开启','On'],
    disabled:['已关闭','Off'],
    refreshAccounts:['刷新账号列表','Refresh accounts'],
    accountsRefreshed:['账号信息已刷新。','Accounts refreshed.'],
    credentialManagerOpened:['已打开 Windows 凭据管理器。','Windows Credential Manager opened.'],
    resetConfirm:['恢复本分类默认值会重置该分类中的自定义内容（如模板、提示词、排除规则、自定义目标分支、名称前缀或默认目录），且无法撤销。','Resetting this category replaces its custom values (such as templates, prompts, exclusions, a custom base branch, name prefix or default directory) and cannot be undone.'],
    resetConfirmAction:['确认恢复默认值','Confirm reset'],
    preferenceInvalid:['无法保存「{label}」：内容不符合输入说明，请按说明检查后重试。','Could not save “{label}”: the value does not match its guidance. Check it and try again.'],
    tabUp:['上移','Move up'],tabDown:['下移','Move down'],
    resetConfirmLabel:['确认恢复本分类默认值','Confirm category reset'],
    dataExportTitle:['导出偏好设置','Export preferences'],
    dataExportHelp:['下载当前全部枝光 Git 偏好的 JSON 文件。文件以明文包含模板、提示词和排除规则；不包含账号、访问令牌或 Git 全局配置。请妥善保管导出文件。','Download a JSON file of all Branchlight Git preferences. It contains templates, prompts and exclusion rules in plain text; accounts, access tokens and global Git settings are not included. Keep exported files private.'],
    exportPreferences:['导出 JSON','Export JSON'],
    exportDone:['偏好设置已导出。','Preferences exported.'],
    exportFailed:['无法导出偏好设置，请检查浏览器下载能力。','Could not export preferences. Check browser download support.'],
    dataImportTitle:['导入偏好设置','Import preferences'],
    dataImportHelp:['选择之前导出的 JSON 文件。先校验内容，确认后才会替换当前全部偏好；文件缺失的键会恢复默认值。不会导入账号、凭据或修改 Git 全局配置。','Choose a previously exported JSON file. It is validated first and replaces all current preferences only after confirmation; missing keys return to defaults. Accounts, credentials and global Git settings are untouched.'],
    importPreferences:['选择 JSON 文件','Choose JSON file'],
    importPending:['将导入 {count} 项偏好并替换当前全部偏好。现有自定义模板、提示词、标签排列等会被替换，缺失项会恢复默认值。','{count} preferences will be imported, replacing all current preferences. Existing custom templates, prompts, tab layout and other settings will be replaced; missing keys return to defaults.'],
    importPendingFile:['已选择文件：{file}','Selected file: {file}'],
    importConfirm:['确认导入并替换','Import and replace'],
    importDone:['已导入 {count} 项偏好。','Imported {count} preferences.'],
    importInvalid:['导入文件格式或偏好值无效，未修改任何设置。','The import file format or a preference value is invalid. No settings were changed.'],
    importTooLarge:['导入文件过大（上限约 200 KB），未修改任何设置。','The import file is too large (limit about 200 KB). No settings were changed.'],
    importVersion:['不支持此导入文件的版本（{version}），当前仅支持版本 1。未修改任何设置。','Import file version {version} is not supported; only version 1 is supported. No settings were changed.'],
    importPreferenceInvalid:['导入文件中「{label}」的值无效，未修改任何设置。','The value for “{label}” in the import file is invalid. No settings were changed.'],
    importReadFailed:['无法读取导入文件，未修改任何设置。','Could not read the import file. No settings were changed.'],
    importWriteFailed:['保存导入的偏好失败，未确认写入成功。','Failed to save imported preferences.'],
    dataResetTitle:['恢复全部默认设置','Reset all preferences'],
    dataResetHelp:['将所有枝光 Git 偏好恢复为默认值，包括模板、提示词、排除规则、标签排列、自动刷新间隔、PR 默认选项、工作树名称前缀与默认存放目录。账号、凭据、Git 全局配置及仓库数据不受影响。无法撤销。','Restores every Branchlight Git preference to its default, including templates, prompts, exclusions, tab layout, refresh intervals, PR defaults, and the worktree name prefix and default directory. Accounts, credentials, global Git configuration and repository data are unaffected. This cannot be undone.'],
    resetAllPreferences:['恢复全部默认值','Reset all defaults'],
    resetAllConfirm:['确认恢复全部默认设置？模板、提示词、排除规则、PR 默认选项、工作树名称前缀与默认存放目录等都会回到初始值，此操作无法撤销。','Reset all preferences? Templates, prompts, exclusions, PR defaults, the worktree name prefix and default directory, and other settings return to their initial values. This cannot be undone.'],
    resetAllConfirmAction:['确认恢复全部默认值','Confirm reset all'],
    resetAllDone:['全部偏好已恢复默认值。','All preferences restored to defaults.'],
    wtDirInvalidSetting:['目录格式看起来无效：请填写绝对路径，且不能是根目录。工作树页会停用新创建并显示提醒，直到路径修正。','This directory looks invalid: enter an absolute path that is not a root directory. New worktree creation will stay disabled with a warning until fixed.'],
  }
  const settingsCss=`
    .acgit .accountCard{padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--soft)}
    .acgit.gsc{background:radial-gradient(1100px 380px at 100% -8%,color-mix(in srgb,var(--accent) 9%,transparent),transparent 72%),var(--dsw-alias-bg-base)}
    .acgit .gscHero{position:sticky;top:0;z-index:6;margin:0;background:color-mix(in srgb,var(--dsw-alias-bg-base) 88%,transparent);backdrop-filter:blur(14px) saturate(1.2);border-bottom:1px solid var(--line)}
    .acgit .gscHeroInner{display:grid;grid-template-columns:minmax(0,1fr) minmax(220px,340px);align-items:end;gap:14px 24px;max-width:1180px;margin:0 auto;padding:20px clamp(20px,4vw,44px) 16px}
    .acgit .gscEyebrow{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--accent);margin-bottom:5px}
    .acgit .gscHero h1{font-size:22px;font-weight:600;letter-spacing:-.01em;line-height:1.3;margin:0}
    .acgit .gscHero .sub{margin:6px 0 0;font-size:12.5px;color:var(--dsw-alias-label-secondary);line-height:1.55}
    .acgit .gscSearch{position:relative;display:flex;align-items:center;min-width:0}
    .acgit .gscSearchIcon{position:absolute;left:12px;width:15px;height:15px;color:var(--dsw-alias-label-tertiary);pointer-events:none}
    .acgit .gscSearchInput{width:100%;height:38px;padding:0 36px 0 34px;border-radius:11px;border:1px solid var(--line);background:var(--dsw-alias-bg-layer-1);font-size:13px;color:var(--dsw-alias-label-primary);transition:border-color .15s,box-shadow .15s}
    .acgit .gscSearchInput::-webkit-search-cancel-button{display:none}
    .acgit .gscSearchClear{position:absolute;right:7px;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--dsw-alias-label-secondary);font-size:15px;line-height:1}
    .acgit .gscSearchClear:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
    .acgit .gscNotices{max-width:1180px;margin:0 auto;padding:10px clamp(20px,4vw,44px) 0}
    .acgit .gscNotices .notice{margin:0 0 6px}
    .acgit .gscBody{display:grid;grid-template-columns:minmax(176px,212px) minmax(0,1fr);gap:22px 28px;align-items:start;max-width:1180px;margin:0 auto;padding:20px clamp(20px,4vw,44px) 56px}
    .acgit .gscSide{position:sticky;top:122px;min-width:0}
    .acgit .gscNav{display:flex;flex-direction:column;align-items:stretch;flex-wrap:nowrap;gap:3px;margin:0;padding:8px;border:1px solid var(--line);border-radius:16px;background:var(--dsw-alias-bg-layer-1);box-shadow:0 1px 2px color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent)}
    .acgit .gscNav button.gscNavItem{display:flex;align-items:center;gap:9px;width:100%;padding:9px 11px;border:1px solid transparent;border-radius:10px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:13px;font-weight:500;line-height:1.35;text-align:left;overflow-wrap:normal;transition:background .15s,color .15s,border-color .15s}
    .acgit .gscNav button.gscNavItem:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
    .acgit .gscNav button.gscNavItem[aria-current]{background:color-mix(in srgb,var(--accent) 13%,transparent);border-color:color-mix(in srgb,var(--accent) 30%,transparent);color:var(--accent);font-weight:600}
    .acgit .gscNavIcon{flex:none;width:15px;height:15px;opacity:.9}
    .acgit .gscNavText{flex:1;min-width:0;overflow-wrap:anywhere}
    .acgit .gscSideHint{margin:10px 6px 0;font-size:11.5px;color:var(--dsw-alias-label-tertiary);line-height:1.6}
    .acgit .gscMain{min-width:0;display:flex;flex-direction:column;gap:22px}
    .acgit .gscSearchMeta{padding:0 2px;margin:0 0 -8px;font-size:12px;color:var(--dsw-alias-label-secondary)}
    .acgit .gscCategory{min-width:0;display:flex;flex-direction:column;gap:11px}
    .acgit .gscCatHead{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:0 2px}
    .acgit .gscCatTitle{min-width:0}
    .acgit .gscCatTitle h2{font-size:15.5px;font-weight:600;line-height:1.4;margin:0;letter-spacing:.01em}
    .acgit .gscCatTitle p{margin:3px 0 0;font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.55}
    .acgit .gscReset{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;font-size:12px;font-weight:500;border-radius:9px;border:1px solid var(--line);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary)}
    .acgit .gscReset::before{content:'↺';font-size:12px;line-height:1;opacity:.8}
    .acgit .gscReset:hover{color:var(--accent);border-color:color-mix(in srgb,var(--accent) 40%,var(--line));background:color-mix(in srgb,var(--accent) 8%,transparent)}
    .acgit .gscConfirm{display:flex;align-items:center;justify-content:space-between;gap:10px 14px;flex-wrap:wrap;padding:10px 12px;border:1px solid color-mix(in srgb,var(--bad) 38%,var(--line));border-radius:11px;background:color-mix(in srgb,var(--bad) 8%,var(--dsw-alias-bg-layer-1))}
    .acgit .gscConfirmText{margin:0;font-size:12.5px;line-height:1.55;color:var(--dsw-alias-label-primary);flex:1 1 240px;min-width:0}
    .acgit .gscConfirmActions{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
    .acgit .gscConfirmActions button{padding:5px 10px;font-size:12px;font-weight:500}
    .acgit .gscConfirmActions button.gscConfirmOk{color:var(--bad);border-color:color-mix(in srgb,var(--bad) 45%,var(--line));font-weight:600}
    .acgit .gscCatBody{display:flex;flex-direction:column;gap:11px;min-width:0}
    .acgit .gscCatBody>section{margin:0;padding:15px 16px;border:1px solid var(--line);border-radius:13px;background:var(--dsw-alias-bg-layer-1);box-shadow:0 1px 2px color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent)}
    .acgit .gscCatBody>section.gscPrefSection{padding:2px 16px 4px}
    .acgit .gscCatBody>section.gscPrefSection>:not(:first-child){margin-top:0}
    .acgit .gscPrefSectionHead{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding:12px 0 3px}
    .acgit .gscPrefSectionHead .sub{font-size:11.5px}
    .acgit .gscPref{display:flex;flex-direction:column;gap:7px;padding:13px 0;border-top:1px solid color-mix(in srgb,var(--line) 72%,transparent)}
    .acgit .gscPrefHead{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .acgit .gscTab{display:flex;gap:6px;align-items:center;margin-top:6px}
    .acgit .gscTab label{display:flex;flex:1;gap:8px;align-items:center}
    .acgit .gscTab input{width:auto;accent-color:var(--accent)}
    .acgit .gscTab button{padding:2px 9px}
    .acgit .gscPrefText{min-width:0;display:flex;flex-direction:column;gap:4px}
    .acgit .gscPrefLabel{display:block;margin:0;font-size:13.5px;font-weight:600;line-height:1.45;color:var(--dsw-alias-label-primary);cursor:pointer}
    .acgit .gscPrefHelp{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
    .acgit .gscSelect{width:100%;max-width:100%;min-height:36px;padding:8px 10px;font:inherit;font-size:13px;color:inherit;background:var(--soft);border:1px solid var(--line);border-radius:9px;cursor:pointer}
    .acgit .gscTextarea{display:block;width:100%;min-height:76px;padding:9px 11px;font:inherit;font-size:13px;line-height:1.6;border-radius:10px;border:1px solid var(--line);background:var(--soft);resize:vertical}
    .acgit .gscTextInput{display:block;width:100%;height:38px;padding:8px 11px;font:inherit;font-size:13px;border-radius:10px;border:1px solid var(--line);background:var(--soft)}
    .acgit .gscDataActions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:4px}
    .acgit .gscDataActions button.gscDangerButton{color:var(--bad);border-color:color-mix(in srgb,var(--bad) 38%,var(--line));background:color-mix(in srgb,var(--bad) 6%,transparent);font-weight:600}
    .acgit .gscFileInput{display:block;width:100%;max-width:420px;padding:7px 9px;font:inherit;font-size:12.5px;border:1px solid var(--line);border-radius:10px;background:var(--soft);color:var(--dsw-alias-label-secondary);cursor:pointer}
    .acgit .gscFileInput::file-selector-button{margin-right:9px;padding:5px 10px;border:1px solid var(--line);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;cursor:pointer}
    .acgit .gscSecretHint{display:flex;align-items:flex-start;gap:6px;margin:0;font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-tertiary)}
    .acgit .gscSecretHint::before{content:'ⓘ';flex:none;font-size:11px;line-height:1.6;opacity:.85}
    .acgit .gscSwitch{display:inline-flex;align-items:center;gap:8px;flex:none;margin:0;cursor:pointer;font-size:12px;color:var(--dsw-alias-label-secondary);user-select:none}
    .acgit .gscSwitch input{position:absolute;opacity:0;width:1px;height:1px;margin:0;padding:0;pointer-events:none}
    .acgit .gscSwitchTrack{position:relative;display:inline-block;flex:none;width:36px;height:20px;border-radius:999px;background:var(--soft);border:1px solid var(--line);transition:background .18s,border-color .18s}
    .acgit .gscSwitchThumb{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:var(--dsw-alias-label-tertiary);transition:transform .18s,background .18s}
    .acgit .gscSwitch input:checked+.gscSwitchTrack{background:color-mix(in srgb,var(--accent) 26%,var(--soft));border-color:color-mix(in srgb,var(--accent) 55%,var(--line))}
    .acgit .gscSwitch input:checked+.gscSwitchTrack .gscSwitchThumb{transform:translateX(16px);background:var(--accent)}
    .acgit .gscSwitch input:focus-visible+.gscSwitchTrack{box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 18%,transparent)}
    .acgit .gscEmpty,.acgit .gscNoResults{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:26px 18px;border:1px dashed var(--line);border-radius:13px;color:var(--dsw-alias-label-secondary);font-size:12.5px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 60%,transparent)}
    .acgit .gscMain input:focus-visible,.acgit .gscMain select:focus-visible,.acgit .gscMain textarea:focus-visible,.acgit .gscSearchInput:focus-visible{outline:none;border-color:color-mix(in srgb,var(--accent) 60%,var(--line));box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 13%,transparent)}
    .acgit .gscMain .accountCard{background:var(--dsw-alias-bg-layer-2)}
    @container gitpage (max-width:820px){
      .acgit .gscHeroInner{grid-template-columns:minmax(0,1fr);gap:12px;padding-top:17px;padding-bottom:14px}
      .acgit .gscBody{grid-template-columns:minmax(0,1fr);gap:16px;padding-top:16px}
      .acgit .gscSide{position:static}
      .acgit .gscNav{flex-direction:row;overflow-x:auto;padding:6px;gap:4px;border-radius:13px;scrollbar-width:thin;-webkit-overflow-scrolling:touch}
      .acgit .gscNav button.gscNavItem{width:auto;flex:0 0 auto;white-space:nowrap;padding:7px 11px;overflow-wrap:normal}
      .acgit .gscSideHint{display:none}
    }
    @container gitpage (max-width:560px){
      .acgit .gscHeroInner{padding-left:16px;padding-right:16px}
      .acgit .gscNotices{padding-left:16px;padding-right:16px}
      .acgit .gscBody{padding-left:16px;padding-right:16px;padding-bottom:36px}
      .acgit .gscHero h1{font-size:19px}
      .acgit .gscMain{gap:18px}
      .acgit .gscCatBody>section{padding:13px}
      .acgit .gscCatBody>section.gscPrefSection{padding:2px 13px 4px}
    }
    @media (prefers-reduced-motion: reduce){.acgit.gsc *{transition:none!important}}
  `
  const prefSource=preferences&&typeof preferences==='object'?preferences:{items:[],defaults:{}}
  const prefItems=(()=>{
    if(!Array.isArray(prefSource.items))return []
    const seen=new Set()
    return prefSource.items.filter(item=>{
      if(!item||typeof item!=='object'||typeof item.key!=='string'||!item.key||typeof item.group!=='string'||!item.group||seen.has(item.key))return false
      seen.add(item.key)
      return true
    })
  })()
  const prefDefaults=prefSource.defaults&&typeof prefSource.defaults==='object'&&!Array.isArray(prefSource.defaults)?prefSource.defaults:{}
  const usePreferenceValues=typeof prefSource.useValues==='function'?()=>prefSource.useValues():()=>prefDefaults
  const categoryDefs=[
    {id:'basic',labelKey:'categoryBasic',descKey:'categoryBasicDesc'},
    {id:'accounts',labelKey:'categoryAccounts',descKey:'categoryAccountsDesc'},
    {id:'environment',labelKey:'categoryEnvironment',descKey:'categoryEnvironmentDesc'},
    {id:'display',labelKey:'categoryDisplay',descKey:'categoryDisplayDesc'},
    {id:'refresh',labelKey:'categoryRefresh',descKey:'categoryRefreshDesc'},
    {id:'git',labelKey:'categoryGit',descKey:'categoryGitDesc'},
    {id:'ai',labelKey:'categoryAi',descKey:'categoryAiDesc'},
    {id:'pr',labelKey:'categoryPr',descKey:'categoryPrDesc'},
    {id:'worktree',labelKey:'categoryWorktree',descKey:'categoryWorktreeDesc'},
    {id:'data',labelKey:'categoryData',descKey:'categoryDataDesc'},
  ]
  const knownGroups=categoryDefs.map(category=>category.id)
  const extraGroups=[...new Set(prefItems.map(item=>item.group).filter(group=>!knownGroups.includes(group)))]
  const allCategories=[...categoryDefs,...extraGroups.map(id=>({id,labelKey:'',descKey:''}))]

  function GeneralSettings({ctx,baseCss=''}){
    const t=ctx.locale.bind('branchlightGit')
    let activeLocale='zh'
    try{activeLocale=ctx.locale.getLocale()?.active||'zh'}catch{}
    const langIndex=String(activeLocale).toLowerCase().startsWith('en')?1:0
    const signature=readJSON(globalSignatureKey,{name:'',email:''})
    const [state,set]=R.useReducer((a,b)=>({...a,...b}),{profiles:[],accounts:[],available:false,activeProfile:readJSON(globalDefaultKey,''),signatureName:signature?.name||'',signatureEmail:signature?.email||'',provider:'github',username:'',email:'',host:'github.com',token:'',adding:false,busy:false,error:'',notice:'',defaultBranch:'',environment:null,category:'all',search:'',confirmReset:'',confirmResetAll:false,pendingImport:null})
    const importRequest=R.useRef(0)
    const storedPreferences=usePreferenceValues()
    const stored=storedPreferences&&typeof storedPreferences==='object'&&!Array.isArray(storedPreferences)?storedPreferences:{}
    const preferenceValues={...prefDefaults,...stored}
    const task=async fn=>{
      if(state.busy)return
      set({busy:true,error:'',notice:''})
      try{await fn()}catch(error){set({error:error.message||String(error)})}
      finally{set({busy:false})}
    }
    const call=async request=>{
      const result=await ctx.connection.rpc.call('/api','branchlight-git/operate',{sessionId:null,request})
      if(!result.ok)throw Error(result.error.message)
      return result.value
    }
    const reload=async()=>{
      const {profiles}=readLocalAccounts()
      const [github,signature,branch,environment]=await Promise.all([call({action:'githubAccounts'}),call({action:'globalIdentity'}),call({action:'defaultBranch'}),call({action:'environmentInfo'})])
      const activeProfile=profiles.some(profile=>profile.id===state.activeProfile)?state.activeProfile:''
      set({profiles,accounts:github.accounts||[],available:github.available,activeProfile,signatureName:signature.name||'',signatureEmail:signature.email||'',defaultBranch:branch.value||'',environment})
    }
    R.useEffect(()=>{void task(reload)},[])
    const saveProfile=()=>task(async()=>{
      const provider=state.provider,username=state.username.trim(),email=state.email.trim(),host=state.host.trim().toLowerCase()
      if(!providers.includes(provider)||!validProfile({id:'check',provider,username,email,host}))throw Error(t('profileInvalid'))
      if(state.token)await call({action:'accountStore',provider,host,username,value:state.token})
      const profile={id:provider+':'+host+':'+username,provider,username,email,host}
      const profiles=[...state.profiles.filter(item=>item.id!==profile.id),profile]
      writeJSON(accountKey,profiles)
      set({profiles,username:'',email:'',token:'',notice:t('profileAdded')})
    })
    const chooseDefault=profile=>task(async()=>{
      const id=profile?.id||profile
      const selected=state.profiles.find(item=>item.id===id)
      if(!selected)throw Error(t('profileInvalid'))
      await call({action:'globalIdentitySave',name:selected.username,email:selected.email})
      writeJSON(globalDefaultKey,id)
      set({activeProfile:id,signatureName:selected.username,signatureEmail:selected.email,notice:t('defaultSet')})
    })
    const saveSignature=()=>task(async()=>{
      const name=state.signatureName.trim(),email=state.signatureEmail.trim()
      if(typeof name!=='string'||!name.trim()||name.length>200||/[\x00-\x1f\x7f<>]/.test(name)||typeof email!=='string'||!email.trim()||email.length>200||/[\x00-\x1f\x7f<>]/.test(email)||!/^\S+@\S+$/.test(email.trim()))throw Error(t('signatureRequired'))
      await call({action:'globalIdentitySave',name,email})
      writeJSON(globalSignatureKey,{name,email})
      writeJSON(globalDefaultKey,'')
      set({activeProfile:'',notice:t('signatureSaved'),error:''})
    })
    const saveDefaultBranch=()=>task(async()=>{
      const value=state.defaultBranch.trim()
      await call({action:'defaultBranchSave',value})
      set({defaultBranch:value,notice:t('defaultBranchSaved'),error:''})
    })
    const diagnose=()=>task(async()=>set({environment:await call({action:'environmentInfo'})}))
    const removeProfile=profile=>{
      const profiles=state.profiles.filter(item=>item.id!==profile.id)
      writeJSON(accountKey,profiles)
      const activeProfile=state.activeProfile===profile.id?'':state.activeProfile
      if(activeProfile!==state.activeProfile)writeJSON(globalDefaultKey,'')
      set({profiles,activeProfile})
    }
    const reloadAccounts=async()=>{
      const github=await call({action:'githubAccounts'})
      const {profiles}=readLocalAccounts()
      set({profiles,accounts:github.accounts||[],available:github.available,activeProfile:readJSON(globalDefaultKey,'')})
    }
    const login=()=>task(async()=>{await call({action:'githubLogin'});await reloadAccounts()})
    const logout=account=>task(async()=>{await call({action:'githubLogout',value:account});await reloadAccounts()})
    const refreshAccounts=()=>task(async()=>{await reloadAccounts();set({notice:t('accountsRefreshed')})})
    const openCredentialManager=()=>task(async()=>{await call({action:'credentialManager'});set({notice:t('credentialManagerOpened')})})
    const btn=(text,onClick,disabled=false,cls='')=>h('button',{type:'button',disabled:state.busy||disabled,onClick,className:cls},text)
    const field=(key,label)=>h('input',{value:state[key],placeholder:t(label),'aria-label':t(label),disabled:state.busy,onChange:event=>set({[key]:event.target.value,error:'',notice:''})})
    const defaults=state.profiles.map(profile=>h('div',{key:profile.id,className:'accountCard'},
      h('div',{className:'row'},
        h('strong',null,profile.username),
        h('span',{className:'accent'},t(profile.provider)),
        h('small',null,profile.host),
        profile.id===state.activeProfile&&h('span',{className:'ok'},'✓')),
      h('div',{className:'sub'},profile.email),
      h('div',{className:'row'},btn(profile.id===state.activeProfile?t('defaultSet'):t('setDefault'),()=>chooseDefault(profile),false,profile.id===state.activeProfile?'active':''),btn(t('removeProfile'),()=>removeProfile(profile),false,'bad')),
    ))

    const pick=pair=>Array.isArray(pair)?(pair[langIndex]||pair[0]||pair[1]||''):(typeof pair==='string'?pair:'')
    const localizedLabel=key=>Array.isArray(labels[key])?labels[key].join(' '):''
    const haystackForKeys=keys=>keys.map(key=>key+' '+localizedLabel(key)+' '+String(t(key)||'')).join(' ').toLowerCase()
    const preferenceHaystack=item=>{
      const parts=[item.key,item.group]
      if(Array.isArray(item.label))parts.push(...item.label.filter(value=>typeof value==='string'))
      else if(typeof item.label==='string')parts.push(item.label)
      if(Array.isArray(item.help))parts.push(...item.help.filter(value=>typeof value==='string'))
      else if(typeof item.help==='string')parts.push(item.help)
      if(Array.isArray(item.options))for(const option of item.options){if(!Array.isArray(option))continue;if(typeof option[1]==='string')parts.push(option[1]);if(typeof option[2]==='string')parts.push(option[2])}
      return parts.join(' ').toLowerCase()
    }
    const categoryHaystack=category=>[category.id,category.labelKey,category.descKey,localizedLabel(category.labelKey),localizedLabel(category.descKey),category.labelKey?t(category.labelKey):'',category.descKey?t(category.descKey):''].join(' ').toLowerCase()
    const optionLabel=option=>{
      if(!Array.isArray(option))return String(option)
      const zh=option[1],en=option[2]
      return (langIndex===1?en:zh)||zh||en||String(option[0])
    }
    const preferenceErrorMessage=error=>{
      if(error?.code==='INVALID_PREFERENCE'){
        const item=prefItems.find(entry=>entry.key===error.key)
        return t('preferenceInvalid',{label:item?(pick(item.label)||item.key):String(error.key||'')})
      }
      return error?.message||String(error)
    }
    const importErrorMessage=error=>{
      if(error?.code==='IMPORT_TOO_LARGE')return t('importTooLarge')
      if(error?.code==='IMPORT_VERSION')return t('importVersion',{version:String(error.version)})
      if(error?.code==='IMPORT_PREFERENCE'){
        const item=prefItems.find(entry=>entry.key===error.key)
        return t('importPreferenceInvalid',{label:item?(pick(item.label)||item.key):String(error.key||'')})
      }
      return t('importInvalid')
    }
    const savePreference=(key,value)=>{
      if(typeof prefSource.save!=='function'){set({error:t('preferencesUnavailable'),notice:''});return}
      try{
        const result=prefSource.save({[key]:value})
        if(result&&typeof result.catch==='function')result.catch(error=>set({error:preferenceErrorMessage(error),notice:''}))
        if(state.error||state.notice||state.confirmReset||state.confirmResetAll||state.pendingImport)set({error:'',notice:'',confirmReset:'',confirmResetAll:false,pendingImport:null})
      }catch(error){set({error:preferenceErrorMessage(error),notice:''})}
    }
    const resetCategoryPreferences=group=>{
      if(typeof prefSource.reset!=='function'){set({error:t('preferencesUnavailable'),notice:'',confirmReset:''});return}
      try{
        const result=prefSource.reset(group)
        if(result&&typeof result.catch==='function')result.catch(error=>set({error:error?.message||String(error),notice:'',confirmReset:''}))
        set({error:'',notice:t('preferencesReset'),confirmReset:'',confirmResetAll:false,pendingImport:null})
      }catch(error){set({error:error?.message||String(error),notice:'',confirmReset:'',confirmResetAll:false,pendingImport:null})}
    }
    const resetNeedsConfirm=group=>prefItems.some(item=>item.group===group&&item.maxLength)
    const requestReset=group=>{
      if(resetNeedsConfirm(group))set({confirmReset:state.confirmReset===group?'':group,error:'',notice:''})
      else resetCategoryPreferences(group)
    }
    const exportPreferences=()=>{
      try{
        if(typeof prefSource.exportData!=='function')throw Error(t('preferencesUnavailable'))
        if(typeof Blob==='undefined'||typeof URL==='undefined'||typeof URL.createObjectURL!=='function'||typeof document==='undefined'||typeof document.createElement!=='function')throw Error(t('exportFailed'))
        const text=prefSource.exportData()
        const url=URL.createObjectURL(new Blob([text],{type:'application/json'}))
        const link=document.createElement('a')
        link.href=url
        link.download='branchlight-git-preferences-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'
        try{
          if(typeof document.body?.appendChild==='function')document.body.appendChild(link)
          if(typeof link.click!=='function')throw Error(t('exportFailed'))
          link.click()
        }finally{
          if(typeof link.remove==='function')link.remove()
          if(typeof URL.revokeObjectURL==='function')URL.revokeObjectURL(url)
        }
        set({error:'',notice:t('exportDone'),confirmReset:'',confirmResetAll:false,pendingImport:null})
      }catch(error){set({error:error?.message||t('exportFailed'),notice:''})}
    }
    const handleImportFile=async event=>{
      const file=event?.target?.files?.[0]
      if(!file)return
      const requestId=++importRequest.current
      try{
        if(typeof prefSource.parseImport!=='function'||typeof prefSource.importData!=='function'){set({error:t('preferencesUnavailable'),notice:'',pendingImport:null});return}
        if(Number(file.size)>200000){set({error:t('importTooLarge'),notice:'',pendingImport:null});return}
        let text
        try{text=await file.text()}catch{
          if(requestId===importRequest.current)set({error:t('importReadFailed'),notice:'',pendingImport:null})
          return
        }
        if(requestId!==importRequest.current)return
        try{
          const parsed=prefSource.parseImport(text)
          set({pendingImport:{text,count:parsed?.count??0,fileName:file.name||''},error:'',notice:'',confirmReset:'',confirmResetAll:false})
        }catch(error){set({error:importErrorMessage(error),notice:'',pendingImport:null})}
      }finally{if(requestId===importRequest.current){try{event.target.value=''}catch{}}}
    }
    const confirmImport=()=>{
      if(!state.pendingImport)return
      try{
        const result=prefSource.importData(state.pendingImport.text)
        set({pendingImport:null,confirmReset:'',confirmResetAll:false,error:'',notice:t('importDone',{count:result?.count??state.pendingImport.count})})
      }catch{set({pendingImport:null,error:t('importWriteFailed'),notice:''})}
    }
    const cancelImport=()=>set({pendingImport:null,error:'',notice:''})
    const requestResetAll=()=>set({confirmResetAll:!state.confirmResetAll,confirmReset:'',pendingImport:null,error:'',notice:''})
    const resetAllPreferences=()=>{
      try{
        if(typeof prefSource.resetAll!=='function')throw Error(t('preferencesUnavailable'))
        prefSource.resetAll()
        set({confirmResetAll:false,confirmReset:'',pendingImport:null,error:'',notice:t('resetAllDone')})
      }catch(error){set({error:error?.message||t('preferencesUnavailable'),notice:''})}
    }
    const renderPreferenceRow=item=>{
      const labelText=pick(item.label)||item.key
      const helpText=pick(item.help)
      const storedValue=preferenceValues[item.key]
      const value=storedValue!==undefined?storedValue:item.defaultValue
      if(item.key==='tabLayout')return h('div',{key:item.key,className:'gscPref',role:'group','aria-label':labelText,'data-preference':item.key},
        h('strong',{className:'gscPrefLabel'},labelText),h('p',{className:'gscPrefHelp'},helpText),
        value.map((entry,i)=>{
          const id=entry.replace(/^-/,'')
          const name=prefSource.tabs.find(tab=>tab[0]===id)[langIndex+1]
          const move=delta=>{
            const next=[...value];next.splice(i,1);next.splice(i+delta,0,entry)
            savePreference(item.key,next)
          }
          return h('div',{key:id,className:'gscTab'},
            h('label',null,h('input',{type:'checkbox','data-tab-visible':id,checked:id===entry,disabled:id==='status',onChange:e=>savePreference(item.key,value.map(v=>v===entry?(e.target.checked?id:'-'+id):v))}),name),
            ...[-1,1].map(delta=>h('button',{key:delta,type:'button','aria-label':t(delta<0?'tabUp':'tabDown')+' · '+name,disabled:!value[i+delta],onClick:()=>move(delta)},delta<0?'↑':'↓')))
        }))
      const domId='branchlight-pref-'+String(item.key).replace(/[^A-Za-z0-9_-]/g,'-')
      const hasOptions=Array.isArray(item.options)&&item.options.length>0
      const isSwitch=!hasOptions&&(typeof value==='boolean'||typeof item.defaultValue==='boolean')
      let control=null
      let hint=null
      if(hasOptions){
        const current=value===undefined||value===null?'':String(value)
        control=h('select',{id:domId,className:'gscSelect','data-preference':item.key,'aria-label':labelText,value:current,onChange:event=>{
          const rawValue=event.target.value
          const match=item.options.find(option=>Array.isArray(option)&&String(option[0])===rawValue)
          savePreference(item.key,match?match[0]:rawValue)
        }},...item.options.map((option,index)=>h('option',{key:item.key+':option:'+index,value:String(Array.isArray(option)?option[0]:option)},optionLabel(option))))
      }else if(isSwitch){
        const checked=value===true
        control=h('label',{className:'gscSwitch'},
          h('input',{type:'checkbox',role:'switch',id:domId,'data-preference':item.key,'aria-label':labelText,checked,onChange:event=>savePreference(item.key,event.target.checked)}),
          h('span',{className:'gscSwitchTrack','aria-hidden':'true'},h('span',{className:'gscSwitchThumb'})),
          h('span',{className:'gscSwitchText'},checked?t('enabled'):t('disabled'))
        )
      }else if(item.input){
        const attrs={type:'text',id:domId,className:'gscTextInput','data-preference':item.key,'aria-label':labelText,value:value===undefined||value===null?'':String(value),autoComplete:'off',spellCheck:false,onChange:event=>savePreference(item.key,event.target.value)}
        if(Number.isFinite(item.maxLength)&&item.maxLength>0)attrs.maxLength=item.maxLength
        control=h('input',attrs)
        if(item.key==='wtDefaultDir'&&typeof value==='string'&&value.trim()){
          const dir=value.trim(),invalid=!/^(?:[A-Za-z]:[\\/]|\\\\|\/)/.test(dir)||/^(?:[A-Za-z]:[\\/]?|\/|\\\\[^\\/]+\\[^\\/]+[\\/]?)$/.test(dir)
          if(invalid)hint=h('p',{className:'gscPrefHelp bad'},t('wtDirInvalidSetting'))
        }
      }else{
        const text=value===undefined||value===null?'':String(value)
        const attrs={id:domId,className:'gscTextarea','data-preference':item.key,'aria-label':labelText,value:text,rows:3,spellCheck:false,onChange:event=>savePreference(item.key,event.target.value)}
        if(Number.isFinite(item.maxLength)&&item.maxLength>0)attrs.maxLength=item.maxLength
        control=h('textarea',attrs)
        hint=h('p',{className:'gscSecretHint'},t('secretHint'))
      }
      if(isSwitch){
        return h('div',{key:'pref:'+item.key,className:'gscPref gscPrefSwitch','data-preference-row':item.key},
          h('div',{className:'gscPrefHead'},
            h('div',{className:'gscPrefText'},
              h('label',{htmlFor:domId,className:'gscPrefLabel'},labelText),
              helpText&&h('p',{className:'gscPrefHelp'},helpText)),
            control),
          hint)
      }
      return h('div',{key:'pref:'+item.key,className:'gscPref','data-preference-row':item.key},
        h('div',{className:'gscPrefHead'},h('label',{htmlFor:domId,className:'gscPrefLabel'},labelText)),
        helpText&&h('p',{className:'gscPrefHelp'},helpText),
        control,hint)
    }

    const renderDefaultAccount=()=>h('section',{key:'section:defaultAccount','data-section':'defaultAccount'},
      h('strong',null,t('defaultAccount')),
      h('p',{className:'sub'},t('defaultHelp')),
      !state.activeProfile&&h('p',{className:'sub'},t('noDefault')),
      ...defaults)
    const renderDefaultBranch=()=>h('section',{key:'section:defaultBranch','data-section':'defaultBranch'},
      h('strong',null,t('defaultBranchName')),
      h('p',{className:'sub'},t('defaultBranchNameHelp')),
      h('input',{value:state.defaultBranch,placeholder:t('defaultBranchNamePlaceholder'),'aria-label':t('defaultBranchName'),disabled:state.busy,onChange:e=>set({defaultBranch:e.target.value,error:'',notice:''})}),
      btn(t('saveDefaultBranch'),saveDefaultBranch,!state.defaultBranch.trim(),'active'))
    const renderSignature=()=>h('section',{key:'section:signature','data-section':'signature'},
      h('strong',null,t('globalSignature')),
      field('signatureName','signatureName'),field('signatureEmail','signatureEmail'),
      btn(t('saveSignature'),saveSignature,false,'active'))
    const renderLoginMethods=()=>h('section',{key:'section:login','data-section':'login'},
      h('div',{className:'row'},
        h('strong',{className:'grow'},t('accountLoginMethods')),
        h('button',{type:'button',className:'gscGhost',disabled:state.busy,'data-account-action':'refresh',onClick:refreshAccounts},t('refreshAccounts')),
        h('button',{type:'button',className:'gscGhost',disabled:state.busy,'data-account-action':'credentialManager',onClick:openCredentialManager},t('credentialManager'))),
      h('p',{className:'sub'},t('profileHelp')),
      ...state.accounts.map(account=>h('div',{key:'github:'+account,className:'accountCard'},
        h('div',{className:'row'},h('strong',null,account),h('span',{className:'accent'},t('systemGithub')),h('span',{className:'ok'},'✓ '+t('githubConnected'))),
        btn(t('githubLogout'),()=>logout(account),false,'bad'))),
      !state.available&&h('p',{className:'sub'},t('gcm')),
      h('div',{className:'row'},btn(t('addGithub'),login,!state.available,'active'),btn(t('addPlatform'),()=>set({adding:!state.adding,error:'',notice:''}),false,state.adding?'active':'')))
    const renderAddProfile=()=>h('section',{key:'section:addProfile','data-section':'addProfile'},
      h('strong',null,t('addProfile')),
      h('div',{className:'row'},h('select',{value:state.provider,disabled:state.busy,'aria-label':t('profileProvider'),onChange:event=>{
        const provider=event.target.value,previous=providerHosts[state.provider]||'',next=providerHosts[provider]||''
        set({provider,host:!state.host||state.host===previous?next:state.host,error:'',notice:''})
      }},...providers.map(provider=>h('option',{key:provider,value:provider},t(provider))))),
      field('username','profileUsername'),field('email','profileEmail'),field('host','profileHost'),
      h('input',{type:'password',value:state.token,placeholder:t('profileToken'),'aria-label':t('profileToken'),disabled:state.busy,autoComplete:'new-password',onChange:event=>set({token:event.target.value,error:'',notice:''})}),
      h('p',{className:'sub'},t('tokenHint')),
      h('div',{className:'row'},btn(t('addProfile'),saveProfile,!state.username.trim()||!state.email.trim()||!state.host.trim(),'active'),btn(t('cancel'),()=>set({adding:false,username:'',email:'',token:'',error:'',notice:''}))))
    const renderEnvironment=()=>h('section',{key:'section:diagnostics','data-section':'diagnostics'},
      h('div',{className:'row'},h('strong',{className:'grow'},t('environmentDiagnostics')),btn(t('runDiagnostics'),diagnose,false,'active')),
      h('p',{className:'sub'},t('environmentDiagnosticsHelp')),
      state.environment&&h('div',{className:'accountCard'},
        h('div',{className:'row'},h('strong',null,t('gitVersion')),h('span',{className:state.environment.git.available?'ok':'bad'},state.environment.git.available?t('available'):t('unavailable')),h('code',null,state.environment.git.version||t('unknownVersion'))),
        h('div',{className:'row'},h('strong',null,t('gcmVersion')),h('span',{className:state.environment.credentialManager.available?'ok':'bad'},state.environment.credentialManager.available?t('available'):t('unavailable')),h('code',null,state.environment.credentialManager.version||t('unknownVersion'))),
        h('div',{className:'row'},h('strong',null,t('platform')),h('code',null,state.environment.platform))))
    const renderDataExport=()=>h('section',{key:'section:dataExport','data-section':'dataExport'},
      h('strong',null,t('dataExportTitle')),h('p',{className:'sub'},t('dataExportHelp')),
      h('div',{className:'gscDataActions'},btn(t('exportPreferences'),exportPreferences,false,'active')))
    const renderDataImport=()=>h('section',{key:'section:dataImport','data-section':'dataImport'},
      h('strong',null,t('dataImportTitle')),h('p',{className:'sub'},t('dataImportHelp')),
      h('input',{type:'file',className:'gscFileInput',accept:'.json,application/json','aria-label':t('importPreferences'),'data-settings-import':'true',onChange:handleImportFile}),
      state.pendingImport&&h('div',{className:'gscConfirm',role:'group','aria-label':t('dataImportTitle'),'data-settings-import-confirm':'true'},
        state.pendingImport.fileName&&h('p',{className:'sub'},t('importPendingFile',{file:state.pendingImport.fileName})),
        h('p',{className:'gscConfirmText'},t('importPending',{count:state.pendingImport.count})),
        h('div',{className:'gscConfirmActions'},
          h('button',{type:'button',className:'gscConfirmOk','data-settings-import-confirm-button':'true',onClick:confirmImport},t('importConfirm')),
          h('button',{type:'button','data-settings-import-cancel':'true',onClick:cancelImport},t('cancel')))))
    const renderDataReset=()=>h('section',{key:'section:dataReset','data-section':'dataReset'},
      h('strong',null,t('dataResetTitle')),h('p',{className:'sub'},t('dataResetHelp')),
      h('div',{className:'gscDataActions'},
        h('button',{type:'button',className:'gscDangerButton','data-settings-reset-all':'true',onClick:requestResetAll},t('resetAllPreferences'))),
      state.confirmResetAll&&h('div',{className:'gscConfirm',role:'group','aria-label':t('resetAllConfirmAction'),'data-settings-reset-all-confirm':'true'},
        h('p',{className:'gscConfirmText'},t('resetAllConfirm')),
        h('div',{className:'gscConfirmActions'},
          h('button',{type:'button',className:'gscConfirmOk','data-settings-reset-all-confirm-button':'true',onClick:resetAllPreferences},t('resetAllConfirmAction')),
          h('button',{type:'button','data-settings-reset-all-cancel':'true',onClick:()=>set({confirmResetAll:false})},t('cancel')))))
    const sectionDefs={
      basic:[
        {id:'defaultBranch',labels:['defaultBranchName','defaultBranchNameHelp','defaultBranchNamePlaceholder','saveDefaultBranch','defaultBranchSaved'],render:renderDefaultBranch},
        {id:'signature',labels:['globalSignature','signatureName','signatureEmail','saveSignature','signatureSaved','signatureRequired'],render:renderSignature},
      ],
      accounts:[
        {id:'defaultAccount',labels:['defaultAccount','defaultHelp','setDefault','defaultSet','noDefault','removeProfile','profileAdded','accountCard'],render:renderDefaultAccount},
        {id:'login',labels:['accountLoginMethods','profileHelp','systemGithub','githubConnected','githubLogout','githubLogin','addGithub','addPlatform','gcm','refreshAccounts','accountsRefreshed','credentialManager','credentialManagerOpened','authHint','github'],render:renderLoginMethods},
        {id:'addProfile',labels:['addProfile','profileProvider','profileUsername','profileEmail','profileHost','profileToken','tokenHint','profileInvalid','cancel',...providers],when:()=>state.adding,render:renderAddProfile},
      ],
      environment:[
        {id:'diagnostics',labels:['environmentDiagnostics','environmentDiagnosticsHelp','runDiagnostics','gitVersion','gcmVersion','available','unavailable','unknownVersion','platform'],render:renderEnvironment},
      ],
      data:[
        {id:'dataExport',labels:['dataExportTitle','dataExportHelp','exportPreferences','exportDone','exportFailed'],render:renderDataExport},
        {id:'dataImport',labels:['dataImportTitle','dataImportHelp','importPreferences','importPending','importConfirm','importDone','importInvalid','importReadFailed','importWriteFailed'],render:renderDataImport},
        {id:'dataReset',labels:['dataResetTitle','dataResetHelp','resetAllPreferences','resetAllConfirm','resetAllConfirmAction','resetAllDone'],render:renderDataReset},
      ],
    }

    const query=state.search.trim().toLowerCase()
    const activeCategory=state.category==='all'||allCategories.some(category=>category.id===state.category)?state.category:'all'
    let totalMatches=0
    const categoryNodes=[]
    for(const category of allCategories){
      const sections=sectionDefs[category.id]||[]
      const categoryPrefs=prefItems.filter(item=>item.group===category.id)
      let shownSections=[]
      let shownPrefs=[]
      if(query){
        const categoryMatches=categoryHaystack(category).includes(query)
        if(categoryMatches){
          shownSections=sections.filter(section=>!section.when||section.when())
          shownPrefs=categoryPrefs
        }else{
          shownSections=sections.filter(section=>haystackForKeys(section.labels).includes(query))
          shownPrefs=categoryPrefs.filter(item=>preferenceHaystack(item).includes(query))
          if(shownSections.length===0&&shownPrefs.length===0)continue
        }
        totalMatches+=shownSections.length+shownPrefs.length
        if(shownSections.length===0&&shownPrefs.length===0)totalMatches+=1
      }else{
        if(activeCategory!=='all'&&activeCategory!==category.id)continue
        shownSections=sections.filter(section=>!section.when||section.when())
        shownPrefs=categoryPrefs
      }
      const hasContent=shownSections.length>0||shownPrefs.length>0
      categoryNodes.push(h('div',{key:'category:'+category.id,className:'gscCategory','data-category':category.id},
        h('div',{className:'gscCatHead'},
          h('div',{className:'gscCatTitle'},
            h('h2',null,category.labelKey?t(category.labelKey):category.id),
            category.descKey&&h('p',null,t(category.descKey))),
          !query&&categoryPrefs.length>0&&h('button',{type:'button',className:'gscReset','data-settings-reset':category.id,onClick:()=>requestReset(category.id)},t('resetPreferences'))),
        !query&&state.confirmReset===category.id&&h('div',{className:'gscConfirm',role:'group','aria-label':t('resetConfirmLabel'),'data-settings-confirm':category.id},
          h('p',{className:'gscConfirmText'},t('resetConfirm')),
          h('div',{className:'gscConfirmActions'},
            h('button',{type:'button',className:'gscConfirmOk','data-settings-reset-confirm':category.id,onClick:()=>resetCategoryPreferences(category.id)},t('resetConfirmAction')),
            h('button',{type:'button','data-settings-reset-cancel':category.id,onClick:()=>set({confirmReset:''})},t('cancel')))),
        h('div',{className:'gscCatBody'},
          ...shownSections.map(section=>section.render()),
          shownPrefs.length>0&&h('section',{key:'prefs:'+category.id,className:'gscPrefSection','data-preference-group':category.id},
            h('div',{className:'gscPrefSectionHead'},h('strong',null,t('preferencesTitle')),h('span',{className:'sub'},t('preferencesHint'))),
            ...shownPrefs.map(renderPreferenceRow)),
          !hasContent&&h('div',{className:'gscEmpty'},t('noPreferences')))))
    }
    const selectCategory=id=>set({category:id,search:'',error:'',notice:'',confirmReset:''})
    const navIcon=id=>h('svg',{className:'gscNavIcon',viewBox:'0 0 24 24',width:15,height:15,fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':'true',focusable:'false'},
      ...(NAV_ICONS[id]||NAV_ICONS.all).map((d,index)=>h('path',{key:id+':path:'+index,d})))
    const navButton=(id,text)=>h('button',{key:'nav:'+id,type:'button',className:'gscNavItem','data-settings-category':id,'aria-current':activeCategory===id?'page':undefined,onClick:()=>selectCategory(id)},
      navIcon(id),h('span',{className:'gscNavText'},text))
    const searchIcon=h('svg',{className:'gscSearchIcon',viewBox:'0 0 24 24',width:15,height:15,fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round','aria-hidden':'true',focusable:'false'},
      h('path',{d:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z'}),h('path',{d:'M16.5 16.5L21 21'}))
    return h('div',{className:'acgit gsc',role:'region','aria-label':t('generalSettings')},
      h('style',null,baseCss+settingsCss),
      h('header',{className:'gscHero'},
        h('div',{className:'gscHeroInner'},
          h('div',{className:'gscHeroText'},
            h('span',{className:'gscEyebrow'},t('settingsEyebrow')),
            h('h1',null,t('generalSettings')),
            h('p',{className:'sub'},t('generalSubtitle'))),
          h('div',{className:'gscSearch'},
            searchIcon,
            h('input',{className:'gscSearchInput',type:'search','data-settings-search':'true',value:state.search,placeholder:t('settingsSearch'),'aria-label':t('settingsSearchLabel'),autoComplete:'off',spellCheck:false,onChange:event=>set({search:event.target.value,category:'all',error:'',notice:'',confirmReset:''})}),
            state.search&&h('button',{type:'button',className:'gscSearchClear','aria-label':t('clearSearch'),title:t('clearSearch'),onClick:()=>set({search:'',confirmReset:''})},'×')))),
      (state.error||state.notice)&&h('div',{className:'gscNotices'},
        state.error&&h('div',{className:'notice bad',role:'alert'},state.error),
        state.notice&&h('div',{className:'notice ok',role:'status'},state.notice)),
      h('div',{className:'gscBody'},
        h('aside',{className:'gscSide'},
          h('nav',{className:'gscNav','aria-label':t('settingsCategories')},
            navButton('all',t('categoryAll')),
            ...allCategories.map(category=>navButton(category.id,category.labelKey?t(category.labelKey):category.id))),
          prefItems.length>0&&h('p',{className:'gscSideHint'},t('autoSavedHint'))),
        h('main',{className:'gscMain'},
          query&&totalMatches>0&&h('div',{className:'gscSearchMeta',role:'status'},t('searchResults',{count:totalMatches})),
          ...categoryNodes,
          categoryNodes.length===0&&h('div',{className:'gscNoResults'},t('noSearchResults')))))
  }

  function register(ctx,id,GitIcon,baseCss){
    const t=ctx.locale.bind('branchlightGit')
    ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:id,locale:'branchlightGit'},()=>h(GeneralSettings,{ctx,baseCss})))
    ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id,order:11,label:()=>t('sidebarTitle'),locale:'branchlightGit'},GitIcon))
  }
  return {labels,GeneralSettings,register}
}

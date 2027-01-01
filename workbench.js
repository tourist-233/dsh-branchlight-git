export function createWorkbench(R,accounts,settings,preferences){
    const h=R.createElement
    const {GeneralSettings}=settings
    const {defaultProfile,activeKey,remoteAccountsKey,writeJSON,readLocalAccounts}=accounts
    const labels = {
      ...settings.labels,
      useTemplate:['插入模板','Insert template'],onlyStagedHint:['已选择仅暂存区。请先暂存文件。','Staged only: stage files first.'],
      aiChanged:['AI 偏好已经更改，请返回并重新确认。','AI preferences changed. Go back and confirm again.'],
      aiExtra:['以下自定义提示词或模板也将发送给模型：','These instructions or templates will also be sent to the model:'],
      aiOff:['AI 助手已关闭；可在通用设置的「AI 助手」中开启。','AI assistant is disabled; enable it in Settings → AI assistant.'],
      templateNeedsEmpty:['请先清空当前内容再插入模板，避免覆盖已填写的文字。','Clear the current text before inserting the template to avoid overwriting it.'],
      draftReplaces:['继续生成将替换当前已填写的提交说明。','Continuing will replace the commit message you entered.'],
      checkDivergence:['检查分叉','Check divergence'],rebasePush:['整合并推送','Rebase and push'],
      checkingDivergence:['正在检查分叉…','Checking divergence…'],
      checkHint:['推送被拒？先获取所选远程的同名分支，检查双方各自新增的提交。检查不会变基或推送。','Push rejected? Fetch and compare the selected remote’s same-name branch. This check does not rebase or push.'],
      checkDirty:['请先提交或储藏所有改动（包括未跟踪文件），并完成合并。','Commit or stash all changes, including untracked files, and finish merging first.'],
      checkEndpoint:['请先核对远程配置。整合需要单一、可显示且相同的获取和推送地址。','Integration requires one visible, matching fetch and push URL. Check the remote settings.'],
      localOnly:['仅本地提交','Local-only commits'],remoteOnlyCommits:['仅远程提交','Remote-only commits'],
      rebaseWarning:['将本地独有提交移到远程最新提交之后，再正常推送。变基会改变提交哈希；遇到冲突会尝试自动中止，不会强推。','Reapply local-only commits on the remote tip, then push normally. Rebasing changes commit IDs. Conflicts trigger an abort attempt. No force push.'],
      rejectedHint:['若双方都有新提交，打开「推送 → 检查分叉」，核对目标后再整合。','If both sides have new commits, use Push → Check divergence and review the target.'],
      remoteAddress:['远程仓库地址','Remote repository URL'],remoteSave:['保存仓库地址','Save remote URL'],pushTarget:['推送目标','Push destination'],
      remoteBoth:['此地址用于获取和推送，影响使用该远程的所有分支。保存不会自动推送。','Used for fetch and push on all branches sharing this remote. Saving does not push.'],
      remoteOnly:['已设置独立推送地址。这里只修改推送地址，不改变获取地址。','This remote has a separate push URL. Only that URL will change.'],
      remoteMany:['该远程有多个地址，请使用 Git 单独管理，避免误推送。','Multiple URLs found. Manage them in Git to avoid unintended pushes.'],
      remoteHidden:['现有地址已隐藏（含凭据或格式不支持）。','Existing URL hidden: unsupported format or embedded credentials.'],
      remoteHelp:['请使用 HTTPS 或 Git SSH 地址，不要填写密码、令牌或查询参数。','Use HTTPS or Git SSH without passwords, tokens or query parameters.'],
      configure:['设置远程仓库','Configure remote'],savedRemote:['地址已保存。提交后到「状态」点击「推送」。','URL saved. After committing, use Push on the Status tab.'],
      graph:['分支图','Graph'],compact:['列表','List'],records:['提交记录','Commits'],end:['没有更多了','End of history'],mergeNode:['合并提交','Merge commit'],emptySubject:['无提交说明','Untitled commit'],historyChanged:['历史已更新，请刷新后再加载。','History changed. Refresh before loading more.'],
      selectCommit:['选择一条提交','Select a commit'],selectCommitHint:['提交说明、变更文件和操作会显示在这里。','Commit message, changed files, and actions appear here.'],commitDetails:['提交详情','Commit details'],olderCommit:['上一条','Previous commit'],newerCommit:['下一条','Next commit'],selectedHiddenByFilter:['当前提交不在筛选结果中；详情仍保留。','The selected commit is outside the filtered results; its details remain visible.'],viewCommitDetails:['查看提交详情','View commit details'],clearSearch:['清除搜索','Clear search'],viewingCommit:['正在查看','Viewing'],commitMetadataUnknown:['无法确认该提交的父级信息，暂不提供撤销操作。','Parent metadata is unavailable, so revert is disabled.'],

      activeProfile:['当前署名账号','Current identity account'],useProfile:['使用并设为署名','Use and set identity'],profileApplied:['已切换仓库署名账号','Repository identity account changed'],noProfiles:['还没有账号配置','No account profiles yet'],
      remoteManage:['远程仓库管理','Remotes'],addRemote:['添加远程','Add remote'],remoteName:['远程名称，例如 origin、gitee','Remote name, e.g. origin or gitee'],newRemoteUrl:['新远程仓库地址','New remote URL'],editRemote:['编辑','Edit'],removeRemote:['移除远程','Remove remote'],remoteRemoved:['远程已移除','Remote removed'],remoteListEmpty:['尚未配置远程仓库。','No remotes configured yet.'],bindAccount:['绑定推送账号','Bound push account'],noBoundAccount:['使用系统默认账号','Use system default'],remoteNameInvalid:['远程名称只能包含字母、数字、点、下划线和短横线。','Remote names may use letters, numbers, dots, underscores and hyphens.'],remoteExists:['远程名称已存在。','A remote with this name already exists.'],
      pushTag:['推送标签','Push tag'],pushTagHelp:['将选定的本地标签推送到所选远程；不会强制覆盖远端同名标签。','Push the selected local tag to the chosen remote without force-overwriting a remote tag.'],noRemoteConfigured:['没有可用的远程仓库，请先在「凭据与署名」中添加远程。','No remote available. Add one under Credentials & identity first.'],tagRemote:['标签推送目标','Tag destination'],

      noDraftDiff:['没有可用于生成提交说明的差异。请先暂存文件；AI 不读取未跟踪文件。','No diff is available for a draft. Stage a file first; AI does not read untracked files.'],
      unstagedDraftNote:['当前没有暂存文件，将使用已跟踪文件的工作区差异；不会自动暂存。','No staged files. Tracked working-tree changes will be used without staging them.'],
      draftHint:['AI 草稿仅依据当前暂存差异。','AI drafts use only the current staged diff.'],
      prepareCommit:['准备提交','Prepare commit'],amendOnly:['无新增暂存内容，仅修改上次提交说明。','No staged changes. Only the last message will change.'],
      amendMode:['修改上次提交会改写历史，不能同时推送或撤回。','Amending rewrites history. Push and undo are unavailable in this mode.'],
      detachedPush:['当前未检出分支，只能本地提交。','Detached HEAD: only local commits are available.'],
      filtered:['清空筛选后可批量操作','Clear the filter to enable bulk actions'],
      historyRefreshNotice:['检测到新的提交；已保留当前已加载的历史。','New commits found. Loaded history has been preserved.'],
      title:['枝光 Git','Branchlight Git'],chat:['返回聊天','Back to chat'],stashTab:['储藏','Stashes'],preview:['差异预览','Diff preview'],choose:['选择左侧文件查看差异','Choose a file to view its diff'],filter:['筛选文件路径','Filter files by path'],changes:['文件变更','Changes'],
      sessionTitle:['Git','Git'],
      selectSession:['请先选择一个本地会话','Select a local session first'],
      currentFile:['用记事本打开当前版本','Open working copy in Notepad'],keepFile:['取消暂存，保留文件','Unstage and keep file'],restoreBoth:['从 HEAD 恢复暂存区和工作区。','Restore the index and working copy from HEAD.'],restoreWork:['从暂存区恢复工作区文件。','Restore the working copy from the index.'],
      url:['HTTPS 仓库地址','HTTPS repository URL'],saveStash:['储藏改动','Stash changes'],confirmText:['确认前请核对目标和当前仓库。','Check the target and current repository.'],
      noUpstream:['尚无上游分支，首次推送将关联 origin。','No upstream. First push sets it on origin.'],
      status:['状态','Status'],branches:['分支','Branches'],history:['提交','Commits'],refresh:['刷新','Refresh'],close:['关闭','Close'],back:['返回','Back'],
      staged:['已暂存','Staged'],modified:['已修改','Modified'],untracked:['未跟踪','Untracked'],conflict:['冲突 · 解决后再暂存','Conflicts · resolve before staging'],conflictShort:['冲突','Conflicts'],
      allFiles:['全部文件','All files'],
      resetFilters:['清空筛选','Clear filters'],sideBySide:['并排','Side by side'],unified:['统一','Unified'],
      stage:['暂存','Stage'],unstage:['取消暂存','Unstage'],stageAll:['暂存全部','Stage all'],unstageAll:['全部取消暂存','Unstage all'],
      clean:['工作区干净','Working tree clean'],cleanHint:['没有待处理文件变更。你可以查看最近提交，或继续其他 Git 操作。','No pending file changes. Review recent commits or continue with another Git action.'],

      commitTarget:['即将提交','About to commit'],commitTargetEmpty:['暂存文件后会显示在这里；未暂存改动不会包含在提交中。','Stage files to see them here. Unstaged changes will not be included.'],
      amendTargetHint:['修改上次提交时，Git 会把当前暂存内容一并写入新的提交。','Amending also includes currently staged changes in the replacement commit.'],
      mergeCommit:['完成合并提交','Complete merge commit'],commitMessageLabel:['提交说明','Commit message'],
      amendNoDraft:['修改上次提交时，AI 草稿只依据当前暂存差异；请先暂存想描述的内容。','When amending, AI drafts only from staged changes. Stage the content you want described first.'],
      commitBlockedConflict:['请先解决冲突并暂存，再生成草稿或提交。','Resolve and stage conflicts before drafting or committing.'],commitBlockedMerge:['请先完成合并提交，再单独推送。','Finish the merge commit before pushing separately.'],commitBlockedStage:['请先暂存至少一个文件。','Stage at least one file first.'],commitBlockedMessage:['请填写提交说明。','Enter a commit message.'],commitBlockedFilter:['文件筛选不影响提交范围，所有暂存内容都会提交。','File filters do not limit the commit. All staged changes are included.'],
      syncAhead:['本地领先 {count} 个提交','Local is {count} commit(s) ahead'],syncBehind:['远程领先 {count} 个提交','Remote is {count} commit(s) ahead'],syncDiverged:['本地与远程已分叉：本地 {ahead}，远程 {behind}','Branches diverged: local {ahead}, remote {behind}'],syncCurrent:['与上游同步','Up to date with upstream'],
      detachedSync:['分离 HEAD；切换到分支后才能推送','Detached HEAD. Switch to a branch to push.'],
      commit:['提交更改','Commit'],lastCommitTools:['上次提交操作','Last commit actions'],message:['填写提交说明，仅提交已暂存的文件','Describe the staged changes'],
      tree:['树形','Tree'],flat:['平铺','Flat'],leftSide:['当前版本','Current'],rightSide:['修改版本','Modified'],lineHistory:['文件历史','File history'],pathHistory:['此文件的提交记录','Commits for this file'],noFileHistory:['此文件没有可显示的提交记录。','No commits found for this file.'],
      autoRefresh:['自动刷新','Auto-refresh'],refreshSeconds:['每 {seconds} 秒','Every {seconds}s'],refreshPaused:['页面隐藏或正在操作，自动刷新已暂停。','Auto-refresh pauses while the page is hidden or you are interacting.'],
      hunkHelp:['此文件超过差异分块暂存限制。可暂存整个文件。','This file is too large for hunk staging. You can stage the whole file.'],
      diffTooLarge:['差异超过 2 MiB 或 30000 行，不适合在页面分栏显示。可尝试忽略空白差异，或使用命令行查看。','This diff exceeds 2 MiB or 30,000 lines, which is too large to display here. Try ignoring whitespace or use the terminal.'],
      treeLimit:['文件太多，为避免误操作，请改在平铺模式选择文件。','Too many files for safe folder actions. Switch to Flat view to select files.'],
      stageDir:['暂存此目录','Stage this folder'],unstageDir:['取消暂存此目录','Unstage this folder'],
      commitPush:['提交并推送','Commit & push'],commitPushTarget:['远程推送目标','Remote destination'],commitPushWarning:['确认后会先创建本地提交，再立即推送到远程分支。请核对提交说明、暂存文件、分支和地址；推送成功后远程分支会被更新。','After confirmation, a local commit will be created and immediately pushed. Check the message, staged files, branch and address; the remote branch will be updated on success.'],commitPushFailure:['如果推送失败，本地提交会保留，可在状态页点击推送重试。','If pushing fails, the local commit is kept and can be pushed again from Status.'],
      prevChange:['上一处改动','Previous change'],nextChange:['下一处改动','Next change'],ignoreWhitespace:['忽略空白','Ignore whitespace'],copyLine:['复制此行代码','Copy line'],stageHunk:['暂存此块','Stage hunk'],unstageHunk:['取消暂存此块','Unstage hunk'],whitespaceNote:['忽略空白的视图仅供查看。关闭后可逐块暂存。','Whitespace-filtered diffs are view-only. Turn it off to stage individual hunks.'],
      revertCommit:['撤销此提交','Revert commit'],revertCommitTitle:['安全撤销所选提交（Revert）','Safely revert this commit'],revertCommitWarning:['不会改写已有历史，而是创建一个新的反向提交。不能有未提交改动；若遇到冲突会自动中止，不留下冲突文件。撤销后请到状态页推送新提交。','Existing history is kept; a new inverse commit is created. Commit or stash changes first. A conflict aborts safely without leaving conflict markers. Push the new commit from Status.'],
      revertBlocked:['请先提交或储藏当前改动，再撤销此提交。','Commit or stash current changes before reverting.'],
      revertUnsupported:['初始提交或合并提交暂不支持此操作。','Initial and merge commits are not supported here.'],
      undoCommit:['撤回上次提交','Undo last commit'],undoTarget:['撤回最近一次提交','Undo latest commit'],undoRoot:['首次提交没有上一条提交，无法撤回。','The first commit has no earlier commit to return to.'],
      undoWarning:['将撤回最近一次本地提交，改动会保留在工作区并取消暂存。','The latest local commit will be undone. Its changes stay in the working tree, unstaged.'],undoRemote:['不会修改远程仓库。如果这次提交已经推送，请先与协作者确认，再处理远端历史。','The remote is not changed. If already pushed, coordinate before updating remote history.'],undoDirty:['当前已暂存的改动也会取消暂存，但内容不会丢失。','Currently staged changes will be unstaged too; their content is preserved.'],
      fetch:['获取','Fetch'],pull:['拉取（快进）','Pull (fast-forward)'],push:['推送','Push'],stash:['储藏已跟踪改动','Stash tracked changes'],pop:['弹出','Pop'],
      init:['初始化仓库','Initialize repository'],empty:['当前目录不是 Git 仓库','Not a Git repository'],
      create:['创建并切换','Create and switch'],tag:['添加标签','Add tag'],name:['新分支或标签名称','New branch or tag name'],
      heads:['本地分支','Local branches'],remotes:['远程分支','Remote branches'],tags:['标签','Tags'],switch:['切换','Switch'],merge:['快进合并','Fast-forward merge'],
      search:['搜索已加载提交 · 作者、说明、哈希','Search loaded commits · author, message, hash'],none:['暂无记录','No results'],
      repositories:['仓库','Repositories'],open:['打开','Open'],relative:['已有仓库相对路径','Existing repository relative path'],clone:['克隆','Clone'],dest:['新目录名，留空使用空工作区','New folder, or blank for empty workspace'],
      identity:['远程仓库管理','Remotes'],identitySave:['保存仓库署名','Save repository identity'],author:['提交者姓名','Author name'],email:['提交邮箱','Email'],

      draft:['AI 生成','Draft with AI'],privacy:['将截取下方所列来源的差异并发送给当前会话模型。自动脱敏可能遗漏敏感信息。结果仅替换草稿，不会提交。','An excerpt from the changes listed below will be sent to your session model. Filtering may miss secrets. Only the draft will be replaced.'],
      amend:['修改上次提交','Amend last commit'],rewrite:['将改写历史，若已推送请先与协作者确认。','Rewrites history. Coordinate before changing shared commits.'],
      stashBox:['储藏箱','Stashes'],stashNote:['储藏说明（可选）','Stash note (optional)'],include:['包含未跟踪文件','Include untracked files'],apply:['应用并保留','Apply and keep'],drop:['丢弃储藏','Drop stash'],clear:['清空全部储藏','Clear all stashes'],
      restore:['恢复文件','Restore file'],revert:['回退改动','Discard changes'],revertAll:['回退全部未暂存改动','Discard all unstaged tracked changes'],deleteUntracked:['删除未跟踪文件','Delete untracked file'],ignore:['添加到 .gitignore','Add to .gitignore'],file:['忽略文件','Ignore file'],extension:['忽略同类型','Ignore extension'],directory:['忽略所在目录','Ignore parent folder'],
      edit:['在记事本打开','Open in Notepad'],copy:['复制路径','Copy path'],hash:['复制哈希','Copy hash'],actions:['更多操作','Actions'],irreversible:['此操作可能永久丢失数据，无法从工作台撤销。','Data may be permanently lost. This cannot be undone in the workbench.'],both:['同时丢弃暂存区与工作区改动。','Discards both staged and unstaged edits.'],
      merging:['合并中','Merge in progress'],pending:['冲突已解决，合并待提交','Conflicts resolved. Commit to complete the merge.'],abortMerge:['中止合并','Abort merge'],normal:['合并分支','Merge branch'],'no-ff':['创建合并提交','Create merge commit'],
      rename:['重命名分支','Rename branch'],deleteBranch:['删除本地分支','Delete local branch'],deleteRemote:['删除远程分支','Delete remote branch'],deleteTag:['删除本地标签','Delete local tag'],stay:['仅创建分支','Create branch only'],detach:['切换到标签后将进入分离 HEAD 状态。','Switching to a tag detaches HEAD.'],renameMain:['改名为 main 并推送','Rename to main and push'],
      reset:['重置到此提交','Reset to this commit'],soft:['Soft · 保留暂存区和工作区','Soft · keep index and working tree'],mixed:['Mixed · 重置暂存区，保留工作区','Mixed · reset index, keep working tree'],files:['变更文件','Changed files'],all:['完整差异','Full patch'],
      type:['输入目标名称以确认','Type target to confirm'],reload:['刷新并检查状态','Refresh and check state'],root:['工作区根目录','Workspace root'],invalidURL:['仅支持不含凭据和查询参数的 HTTPS 仓库地址','Use an HTTPS repository URL without credentials or query parameters'],
      confirm:['确认','Confirm'],cancel:['取消','Cancel'],done:['已完成','Done'],dirty:['工作区有改动，请先确认不会影响当前工作。','Your working tree has changes. Review them before proceeding.'],
      more:['显示更多','Show more'],nodiff:['无可显示的差异','No diff to display'],busy:['处理中…','Working…'],review:['检查后确认操作','Review this action'],
      retry:['请刷新后核对仓库状态','Refresh to verify repository state'],noRemote:['未配置远程仓库','No remote configured'],
      discardHunk:['丢弃此块','Discard hunk'],discardHunkWarning:['只丢弃这一处未暂存改动；同一文件的其他代码块和已暂存内容会保留。丢弃后无法从枝光 Git 撤销。','Discard only this unstaged hunk. Other hunks and staged changes in this file are kept. This cannot be undone in Branchlight Git.'],
      compare:['对比','Compare'],compareBase:['比较基准','Compare against'],compareHint:['只比较已提交内容，不包含未提交改动。比较范围为基准分支与当前分支的分叉点到当前提交。','Committed changes only. This compares the current branch with the merge base of the selected branch.'],
      compareAhead:['当前分支独有 {count} 个提交','{count} commit(s) only on current branch'],compareBehind:['基准分支独有 {count} 个提交','{count} commit(s) only on base branch'],
      compareEmpty:['当前分支相对此基准没有独有改动。','No changes are unique to the current branch.'],noCompareRefs:['没有可用于比较的其他分支。','No other branch is available to compare.'],compareDetached:['分离 HEAD 时暂不支持分支对比。','Branch comparison is unavailable while HEAD is detached.'],
      sessionTabCount:['Git · {count}','Git · {count}'],
      pr:['PR','PR'],prHeadline:['Pull Request 与 CI','Pull Requests & CI'],prRemote:['远程仓库','Remote'],prThisBranch:['当前分支','This branch'],prAllOpen:['全部打开','All open'],prCurrent:['当前分支','Current branch'],prTarget:['目标分支','Base branch'],prTitleField:['PR 标题','PR title'],prTitlePlaceholder:['一句话说明这次改动','Summarize this change'],prBodyField:['PR 描述','PR description'],prBodyPlaceholder:['补充背景、改动内容和验证方式','Add context, changes and validation notes'],prDraftMode:['创建为草稿','Create as draft'],prCreateHint:['创建前请确认当前分支已推送到所选远程；这里只创建 PR / MR，不会自动推送本地提交。','Push the current branch to the selected remote first. This creates the PR/MR only; it does not push local commits.'],prCreateConfirmHint:['此操作会在远程平台创建记录；请确认目标分支、标题和描述。若结果不明，请先刷新列表再重试。','This creates a remote record. Check the destination, title and description. If the result is unclear, refresh the list before retrying.'],prAiDraft:['AI 生成标题与描述','AI draft title & description'],prAiDraftPrivacy:['仅发送已推送到远程的已提交分支内容，不读取工作区或未跟踪文件。确认后会向当前会话使用的模型发送：平台与仓库名称、源/目标分支名、最多 30 条提交摘要、筛选后的差异（最多约 12,000 字符）和过滤后的变更统计。自动脱敏可能遗漏敏感信息；结果会替换当前标题和描述，不会自动创建 PR。','Only committed branch content already pushed to the remote is included; uncommitted or untracked files are not read. After confirmation the current session model receives platform and repository names, source/base branch names, up to 30 commit summaries, a filtered diff (about 12,000 characters max) and filtered change statistics. Filtering may miss secrets; the result replaces the current title and description and never creates the PR.'],prCreate:['创建 PR','Create PR'],prDraft:['发送给 AI 并生成标题与描述','Send to AI & generate title and description'],ciAnalyze:['发送给 AI 并分析失败原因','Send to AI & analyze failure'],prCreated:['PR 已创建','PR created'],prDraftGenerated:['标题和描述已生成，请检查后再创建。','Title and description generated. Review them before creating.'],prNoBase:['请选择目标分支。','Select a base branch.'],prNeedTitle:['请填写 PR 标题。','Enter a PR title.'],prNoPrs:['没有找到相关的 Pull Request / Merge Request。','No matching Pull Request / Merge Request found.'],prNoRemote:['尚未配置远程仓库，请先在远程仓库管理中添加远程并绑定账号。','No remote configured. Add a remote and bind an account under Remotes first.'],prMoreNote:['仅显示最近 10 条 PR / MR；更多请到平台查看。','Showing the latest 10 PRs/MRs; open the platform for more.'],mrCreate:['创建 MR','Create MR'],mrTitleField:['MR 标题','MR title'],mrBodyField:['MR 描述','MR description'],mrAiDraft:['AI 生成 MR 标题与描述','AI draft MR title & description'],prOpenLink:['在平台打开 ↗','Open on platform ↗'],prChecksCount:['检查 · {count}','Checks · {count}'],prChecksSuccess:['CI 通过','CI passed'],prChecksFailure:['CI 失败','CI failed'],prChecksPending:['CI 进行中','CI pending'],prChecksNone:['无 CI 检查','No CI checks'],prChecksUnknown:['CI 状态未知','CI status unknown'],prChecksUnsupported:['Gitee 暂不支持读取 CI 检查状态','CI checks are not available for Gitee'],prChecksError:['CI 状态读取失败：','Could not read CI checks: '],prMergeStatus:['合并状态','Merge status'],prDraftBadge:['草稿','Draft'],prStateOpen:['打开','Open'],prStateClosed:['已关闭','Closed'],prStateMerged:['已合并','Merged'],prCheckSuccess:['通过','Passed'],prCheckFailure:['失败','Failed'],prCheckPending:['进行中','Pending'],prCheckCancelled:['已取消','Cancelled'],prCheckSkipped:['已跳过','Skipped'],prCheckNeutral:['中性','Neutral'],prCheckUnknown:['未知','Unknown'],prAiAnalyze:['AI 分析失败原因','AI analyze failure'],prAnalysisFor:['AI 构建失败分析','AI CI failure analysis'],prCiPrivacy:['仅读取该 PR / MR 的失败检查，不读取其他会话或文件。确认后会向当前会话使用的模型发送：平台、仓库路径、源/目标分支名、PR/MR 编号与标题、失败检查名称与链接，以及注解或日志摘要（GitHub 最多 5 个失败项、每项 30 条注解和约 8KB 输出；GitLab 最多 3 个失败 job、每个日志原始读取上限 32KB；清洗后合计约 24KB）。自动脱敏可能遗漏敏感信息；结果只在本页显示，不会修改代码或发布评论。','Only failed checks of this PR/MR are read; other sessions and files are not read. After confirmation the current session model receives platform, repository path, source/base branch names, PR/MR number and title, failed check names/URLs, and annotation or log excerpts (GitHub up to 5 failed checks, 30 annotations each and about 8KB output; GitLab up to 3 failed jobs with a 32KB raw trace limit each; about 24KB sanitized total). Filtering may miss secrets; the result is shown here only and never edits code or posts comments.'],prChars:['{count} 字符','{count} chars'],prChecksList:['查看检查详情','View checks'],prCopyAnalysis:['复制分析','Copy analysis'],prAllowFailure:['允许失败','Allowed to fail'],
      reviewTitle:['Git 审查','Git review'],reviewButton:['审查','Review'],reviewGuide:['与聊天并排查看当前会话的改动和代码差异。','Review this session’s Git changes and diffs alongside chat.'],reviewFilesHint:['选择文件查看差异','Select a file to view its diff'],reviewNoChanges:['当前没有未提交改动。','No uncommitted changes.'],reviewHint:['与聊天并排显示；当前仓库：','Shown beside chat; current repository:'],reviewEmptyHelp:['请切换到会话顶部的 Git 标签页初始化仓库。','Switch to the Git tab above the conversation to initialize this repository.'],
      ai:['AI 上一轮','Last AI turn'],aiTurnLabel:['AI 回合','AI turn'],aiTruncated:['已截断','Truncated'],aiWorkspaceSource:['工作区净变化：本轮开始到结束；可能包含你同时进行的手工或终端改动。','Workspace net changes from turn start to end; may include your own concurrent edits or shell changes.'],aiToolsSource:['工作区快照不可用；以下为工具记录中的修改前后片段，不是完整文件差异。','Workspace snapshot unavailable. These are before/after excerpts from tool records, not a complete file diff.'],aiBefore:['修改前片段','Before excerpt'],aiAfter:['修改后片段','After excerpt'],aiShowing:['仅显示 {shown} / {total} 个文件','Showing {shown} of {total} files'],aiNoTurn:['还没有可查看的 AI 回合。','No AI turn is available yet.'],aiNoEdits:['上一轮没有记录到文件修改。','No file changes were recorded in the last turn.'],aiRunning:['本轮仍在进行，修改可能继续变化。','This turn is still running; changes may continue.'],aiCoarse:['差异较长，已按整段替换显示。','Large diff displayed as a coarse replacement.'],aiBinary:['二进制文件无法显示文本差异。','Binary file; text diff is unavailable.'],aiOversized:['文件过大，无法显示差异。','File is too large to display a diff.'],aiSnapshotLost:['上一轮的工作区快照已不可用；没有可读取的 AI 编辑记录，不会用当前 Git 差异代替。','The workspace snapshot for the last turn is unavailable and no AI edit records could be read; current Git diff is not substituted.'],aiStatusCompleted:['已完成','Completed'],aiStatusRunning:['进行中','Running'],aiStatusError:['失败','Error'],aiStatusAborted:['已中止','Stopped'],aiStatusMaxTokens:['达到输出上限','Max tokens'],aiStatusInterrupted:['已中断','Interrupted'],aiStatusBlocked:['已阻止','Blocked'],aiStatusForked:['已分叉','Forked'],aiStatusUnknown:['状态未知','Unknown'],compareMergeBase:['分叉点','Branch point'],
      worktrees:['工作树','Worktrees'],wtTitle:['工作树','Worktrees'],
      wtMain:['主工作树','Main worktree'],wtSource:['来源','Source'],wtDestination:['目标','Destination'],wtSize:['已统计','Measured'],
      wtReasonMain:['不能移除主工作树。','The main worktree cannot be removed.'],
      wtReasonCurrent:['不能移除当前会话所在的工作树。','Switch away before removing this worktree.'],
      wtReasonMissing:['工作树目录缺失或无效。','The worktree directory is missing or invalid.'],
      wtReasonLocked:['工作树已锁定，不能移除。','Unlock the worktree before removal.'],
      wtReasonOccupied:['仍有会话绑定到此工作树。','A session is still using this worktree.'],
      wtReasonDetached:['分离头指针的工作树不能移除。','Cannot remove a detached checkout.'],
      wtReasonHead:['工作树没有有效提交，不能移除。','Cannot remove a checkout without a valid commit.'],
      wtReasonBusy:['工作树有未完成的 Git 操作。','A Git operation is in progress.'],
      wtReasonChanges:['工作树有未提交的改动或未跟踪文件。','Uncommitted changes or untracked files remain.'],
      wtReasonIgnored:['工作树包含被忽略的文件。','Ignored files remain in this worktree.'],
      wtReasonMainTransfer:['主工作树无需移交。','This is the destination worktree.'],
      wtReasonSourceDirty:['源工作树有未提交的改动。','The source worktree has uncommitted changes.'],
      wtReasonSourceBusy:['源工作树有未完成的 Git 操作。','A Git operation is in progress at the source.'],
      wtReasonUnavailable:['主工作树不可用。','The main worktree is unavailable.'],
      wtReasonMainDirty:['主工作树有未提交的改动。','The main worktree has uncommitted changes.'],
      wtReasonMainBusy:['主工作树有未完成的 Git 操作。','A Git operation is in progress in the main worktree.'],
      wtReasonNoBranch:['主工作树不在分支上，无法快进。','Check out a branch in the main worktree first.'],
      wtReasonUnsupported:['主工作树分支名不受支持。','Unsupported branch name in the main worktree.'],
      wtReasonInvalid:['缺少可移交的提交。','No valid commit to transfer.'],
      wtReasonSynced:['没有可移交的新提交。','No new commits to transfer.'],
      wtReasonDiverged:['主工作树分支无法快进到该工作树。','The main worktree cannot fast-forward to this commit.'],
      wtReasonStale:['工作树状态发生变化，请刷新后重新确认。','Worktrees changed. Refresh and confirm again.'],
      wtReasonRunning:['会话正在运行或维护中，请等本轮结束后再切换。','Wait until the session is idle before switching.'],
      wtReasonTransferRunning:['移交涉及的工作树中仍有会话正在运行，请稍后重试。','A session in one of these worktrees is running. Try again later.'],
      wtHint:['每个工作树对应一个独立目录，可同时处理不同分支；移除只删除目录，不删除分支。','Each worktree is a separate directory for working on another branch at the same time. Removing a worktree deletes its directory but keeps the branch.'],
      wtListOnly:['当前权限只能查看工作树列表；创建、切换、移交和移除需要完全访问权限。','The current permission only allows viewing worktrees; creating, switching, transferring and removing require full access.'],
      wtScan:['扫描空间','Scan workspace'],wtScanNote:['扫描空间只统计已登记工作树目录的磁盘占用（跳过符号链接和 .git），不会发现未登记目录；未扫描前不显示大小。','Scan workspace only measures disk usage of registered worktree directories (skipping symlinks and .git); it does not discover unregistered directories. Sizes stay hidden until scanned.'],
      wtReload:['刷新工作树','Refresh worktrees'],wtNone:['当前仓库还没有其他工作树。','This repository has no worktrees yet.'],
      wtCurrent:['当前仓库','Current'],wtBound:['已绑定 {count} 个会话','{count} session(s) bound'],wtLocked:['已锁定','Locked'],wtMissing:['目录缺失','Missing'],wtDirty:['有未提交改动','Uncommitted changes'],wtPartial:['占用统计不完整','Size scan incomplete'],wtDetached:['分离 HEAD','Detached HEAD'],wtAhead:['领先主树 {count} 个提交','{count} commit(s) ahead of main tree'],
      wtCreateTitle:['新建工作树','New worktree'],wtName:['新分支名','New branch name'],wtNamePlaceholder:['例如 feature-login','e.g. feature-login'],
      wtPrefix:['名称前缀','Name prefix'],wtFinalName:['最终分支名','Final branch name'],
      wtPrefixInvalid:['名称前缀格式不正确：需以小写字母开头，仅含小写字母、数字和短横线。请到通用设置中修改或清空前缀。','Invalid name prefix: start with a lowercase letter and use only lowercase letters, digits and hyphens. Edit or clear it in Settings.'],
      wtDirInvalid:['默认工作树存放目录无效：需为绝对路径，且不能是根目录。当前不会使用该目录，也无法创建新工作树。请到通用设置中修改或清空。','The default worktree directory is invalid: use an absolute path that is not a root directory. It will not be used and new worktrees cannot be created until you fix or clear it in Settings.'],
      wtDirMissingParent:['工作树存放目录的父目录必须已存在且为普通目录，请检查或修改默认目录。','The parent of the worktree directory must already exist and be a regular directory. Check or change the default directory.'],
      wtDirSymlink:['工作树存放目录及其父目录不能是符号链接，实际路径必须与请求路径一致。','The worktree directory and its parent cannot be symbolic links, and the resolved path must match the requested path.'],
      wtDirOverlap:['工作树存放目录不能等于或位于主工作树或已登记的工作树内。','The worktree directory cannot be the same as or inside the main tree or another registered worktree.'],
      wtDirUnavailable:['工作树存放目录不可用：必须是普通目录且不能是符号链接。','The worktree directory is unavailable: it must be a regular directory and not a symbolic link.'],
      wtDirCreateFailed:['无法创建工作树存放目录，请检查父目录是否存在及写入权限。','Could not create the worktree directory. Check that its parent exists and is writable.'],
      wtNameRule:['分支名需以小写字母开头，仅含小写字母、数字和短横线，最长 48 个字符。','Start with a lowercase letter; use only lowercase letters, digits and hyphens, up to 48 characters.'],
      wtNameInvalid:['分支名格式不正确：需以小写字母开头，仅含小写字母、数字和短横线，且不超过 48 个字符。','Invalid branch name: start with a lowercase letter, use only lowercase letters, digits and hyphens, and keep it within 48 characters.'],
      wtCreatePath:['将创建到 ','Will be created at '],
      wtCreateHint:['基于当前 HEAD 创建新分支和新工作树，不会切换当前工作树或分支。','Creates a new branch and worktree from the current HEAD without switching the current worktree or branch.'],
      wtCreate:['创建工作树','Create worktree'],wtCreateDone:['工作树已创建','Worktree created'],
      wtPromptTitle:['工作树已创建','Worktree created'],wtPromptSwitch:['已创建 {branch}，现在切换过去吗？','Created {branch}. Switch to it now?'],wtPromptAction:['切换到该工作树','Switch to that worktree'],wtPromptDismiss:['暂不需要','Not now'],
      wtSizeOver:['达到空间预警阈值','At size warning threshold'],wtSizeSummary:['{count} 个工作树达到空间预警阈值','{count} worktree(s) at size warning threshold'],
      wtSwitch:['切换到此工作树','Switch to this worktree'],wtSwitchDone:['已切换工作树','Switched worktree'],
      wtSwitchHint:['切换后当前会话的目录会改为目标工作树的根目录（即使此前是从父工作区中选中的子仓库），并回到状态页重新加载仓库信息。仅在本会话空闲时可用；已有进程不会被终止。','After switching, this session’s directory becomes the target worktree root (even if a sub-repository was previously selected from a parent workspace), and the workbench reloads on Status. Available only while this session is idle; running processes are left untouched.'],
      wtSwitchIdle:['当前会话正在处理中或等待交互，请完成后再切换工作树。','This session is busy or waiting for an interaction. Finish it before switching worktrees.'],
      wtNoSwitchReason:['已处于当前仓库，或此工作树当前不可切换。','Already on this repository, or this worktree cannot be switched to right now.'],
      wtTransfer:['移交到主树','Transfer to main tree'],wtTransferDone:['已快进移交到主树','Transferred to the main tree (fast-forward)'],
      wtTransferHint:['仅当两边都干净且可以快进时，才将主工作树的当前分支更新到来源提交。不推送、不移除来源工作树。','Fast-forward the main worktree branch to the source commit only if both trees are clean. No push or removal.'],
      wtRemove:['移除工作树','Remove worktree'],wtRemoveDone:['工作树已移除，分支已保留','Worktree removed; branch kept'],
      wtRemoveHint:['移除工作树目录和登记信息，但保留分支。检测到未提交、未跟踪或被忽略的文件时会拒绝移除。绑定计数只包含本机已加载的会话；请自行核实已关闭会话和终端。','Removes the checkout and its registration but keeps the branch. Changes, untracked or ignored files block removal. Only loaded sessions are counted; check closed sessions and terminals first.'],
      wtRemoveKeeps:['保留分支，不删除提交历史。','The branch is kept; its commit history is not deleted.'],
      wtBlocked:['当前不可用：','Unavailable: '],wtFullRequired:['当前权限只能查看工作树列表，无法执行此操作。','The current permission only allows viewing worktrees.'],
      aiReview:['AI 代码审查','AI code review'],aiReviewStart:['开始审查','Start review'],aiReviewRerun:['重新审查','Review again'],aiReviewNone:['没有可审查的已跟踪改动。','No tracked changes to review.'],
      aiReviewScope:['审查范围','Review scope'],aiReviewStaged:['暂存区差异','Staged changes'],aiReviewWorktree:['工作区差异','Working-tree changes'],
      aiReviewStagedHint:['已暂存内容优先作为审查来源；不会自动暂存或修改文件。','Staged changes are used first as the review source; nothing is staged or edited automatically.'],
      aiReviewWorktreeHint:['当前没有暂存内容，将审查已跟踪文件的工作区差异。','There are no staged changes; tracked working-tree changes are reviewed instead.'],
      aiReviewLanguage:['输出语言','Output language'],aiReviewRules:['自定义审查规则','Custom review rules'],aiReviewNoRules:['未设置额外规则','No extra rules configured'],aiReviewExclude:['额外排除的敏感文件','Additional sensitive exclusions'],
      aiReviewPrivacy:['将把当前仓库的 Git 差异（按下方范围）发送给当前会话模型进行审查，并附带输出语言、敏感文件排除规则与自定义审查规则；过滤可能遗漏敏感信息。不会修改文件、暂存或提交。','The current repository Git diff (limited to the scope below) will be sent to this session’s model with the output language, sensitive-file exclusions and custom review rules; filtering may miss secrets. No files are changed, staged or committed.'],
      aiReviewDone:['审查完成','Code review complete'],aiReviewSummary:['审查摘要','Review summary'],aiReviewFindings:['发现','Findings'],aiReviewNoFindings:['未发现问题。','No findings.'],
      aiReviewStale:['审查已过期','Review is stale'],aiReviewStaleHint:['仓库快照已变化，行内标记与发现导航已停用；请重新审查。','The repository snapshot changed. Inline markers and finding navigation are disabled until you review again.'],
      locateFinding:['定位','Locate'],requestFix:['请求修复','Request fix'],fixRequestTitle:['请求当前会话修复','Ask this session to fix'],fixLineMissing:['当前差异中找不到该发现对应的原始行，请重新审查后再试。','The finding’s original line is not in the current diff. Review again and retry.'],
      fixSourceMismatch:['该发现对应的暂存/工作区来源已变化，请重新审查。','The staged or working-tree source for this finding changed. Review again.'],fixUnsupported:['只能请求修复当前已跟踪文件的暂存或工作区差异。','Fixes are only available for tracked staged or working-tree changes.'],
      reviewFileMissing:['当前状态中找不到该文件，请刷新后重新审查。','The file is no longer in the current status. Refresh and review again.'],
      reviewSend:['发送到当前会话','Send to current session'],reviewSendSelection:['发送选段','Send selection'],reviewSendFix:['请求修复','Request fix'],reviewSendConflict:['请求协助','Ask session'],
      reviewMode:['请求类型','Request type'],reviewTarget:['目标','Target'],reviewSnapshot:['快照','Snapshot'],reviewImpact:['影响','Impact'],reviewPreview:['发送内容','Content to send'],
      reviewSendPrivacy:['确认后会向当前会话发送消息；如果当前会话正在执行，宿主可能拒绝本次发送。不会自动修改文件、暂存或提交。','After confirmation, a message is sent to this session; the host may reject it while the session is busy. Files are not edited, staged or committed automatically.'],
      reviewSent:['已发送到当前会话','Sent to the current session'],reviewSendFailed:['发送未完成，请检查当前会话状态。','The send did not complete; check the session state.'],
      selectCode:['选择代码行','Select lines'],selectionTitle:['发送代码选段','Send code selection'],selectionSide:['选择侧','Side'],sideOld:['原始行','Old lines'],sideNew:['修改后行','New lines'],
      selectionStart:['起始行','Start line'],selectionEnd:['结束行','End line'],sendSelection:['发送选段','Send selection'],selectionPreview:['将发送的精确文本','Exact text to send'],
      selectionHint:['输入起止行，或直接在差异行上拖选；发送前会再次确认精确文本与范围。','Enter start and end lines or drag across diff lines; the exact text and range are confirmed before sending.'],
      selectionEmpty:['所选范围没有可发送的文本。','The selected range contains no text to send.'],selectionInvalid:['请输入有效的起始行和结束行。','Enter a valid start and end line.'],
      selectionLimit:['选段最多 30 行、6000 字符。','A selection is limited to 30 lines and 6,000 characters.'],selectionMissing:['所选范围包含当前差异未显示的行，无法作为连续选段发送。','The selected range includes lines not shown in this diff, so it cannot be sent as a contiguous selection.'],selectionCount:['共 {count} 行','{count} line(s)'],selectionSource:['差异来源','Diff source'],
      selectionUnsupported:['只有已跟踪文件的正常暂存或工作区差异支持发送选段；请关闭忽略空白，或在状态页打开对应文件。','Sending selections is only available for normal tracked staged or working-tree diffs. Turn off whitespace filtering or open the file from Status.'],
      addComment:['添加评论','Add comment'],commentText:['评论内容','Comment'],commentPlaceholder:['写下行内评论（仅保存在本地会话，不会发送）','Write an inline comment (stored locally in this session, not sent)'],
      saveComment:['保存评论','Save comment'],deleteComment:['删除评论','Delete comment'],commentsLocal:['本地评论','Local comments'],commentsStaleTag:['快照已过期','Stale snapshot'],noComments:['还没有本地评论。','No local comments yet.'],
      commentUnsupported:['此差异不支持添加行内评论。','Inline comments are unavailable for this diff.'],commentsStale:['快照已变化，旧评论不再显示在行内。','The snapshot changed; older comments are no longer shown inline.'],
      conflictAi:['AI 冲突建议','AI conflict suggestion'],conflictAiTitle:['获取冲突处理建议','Get conflict resolution suggestion'],
      conflictAiPrivacy:['此独立 AI 建议只会使用该冲突文件经过筛选且长度受限的差异上下文，并将其发送给当前会话模型；不会自动修改文件、暂存或提交。','This standalone AI suggestion uses only filtered, bounded diff context for the conflict file and sends it to this session’s model; no files are changed, staged or committed automatically.'],
      conflictSuggestion:['AI 建议','AI suggestion'],conflictSummary:['摘要','Summary'],conflictAsk:['请求当前会话协助','Ask this session for help'],conflictAskTitle:['请求当前会话协助处理冲突','Ask this session to help with the conflict'],
      conflictAskPrivacy:['插件仅向当前会话发送该冲突文件路径与请求协助的指令，不附带冲突文件全文；但当前会话仍可能按它原有的权限自行读取冲突原文件。此请求不会自动修改文件、暂存或提交，当前会话正在运行时也可能被拒绝。','The plugin sends only the conflict file path and a request for help to this session, not the full conflict text; however, the session may still read the original conflicted file under its existing permissions. This request does not edit, stage or commit automatically and may be rejected while the session is busy.'],
      conflictStaleHint:['快照已变化，此建议已过期；请重新获取。','The snapshot changed; this suggestion is stale. Request it again.'],conflictNone:['尚未获取该冲突文件的 AI 建议。','No AI suggestion has been requested for this conflict file yet.'],
      severityInfo:['提示','Info'],severityWarning:['警告','Warning'],severityError:['错误','Error']
    }
    const wtMessages=new Map(Object.keys(labels).filter(key=>key.startsWith('wtReason')).map(key=>[labels[key][0],key]))
    const wtDirectoryMessages=new Map([
      ['工作树存放目录必须是绝对路径。','wtDirInvalid'],['工作树存放目录不能是根目录。','wtDirInvalid'],['工作树存放目录无效。','wtDirInvalid'],
      ['工作树存放目录的父目录必须存在且为普通目录。','wtDirMissingParent'],['工作树存放目录的父目录不能是符号链接，且实际路径必须与请求路径一致。','wtDirSymlink'],
      ['工作树存放目录不能等于或位于主工作树或已登记的工作树内。','wtDirOverlap'],
      ['工作树专属目录不可用。','wtDirUnavailable'],['工作树专属目录不可用：必须是普通目录且不能是符号链接。','wtDirUnavailable'],['工作树专属目录不可用：实际路径必须与请求路径一致。','wtDirUnavailable'],
      ['无法创建工作树专属目录。','wtDirCreateFailed'],
    ])
    // Match the owning scrollport, not the slot wrappers or the number of docks.
    const gitViewCss = `
      [data-conversation-scroll]:has([data-branchlight-git-view]) > [data-composer-seat]:not(:has([data-approval-key],[data-plan-review-key],[data-question-key],[data-cua-first-use])){display:none!important}
    `
    // Match DSH's built-in Session-header icon buttons (28px round target,
    // tertiary icon, theme hover surface) and keep the native title tooltip.
    const reviewTriggerCss = `
      .branchlight-review-trigger{display:inline-flex;flex:none;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:28px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;box-sizing:border-box}
      .branchlight-review-trigger svg{flex:none}
      .branchlight-review-trigger:focus-visible{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-interactive-bg-hover)}
      @media (hover:hover){.branchlight-review-trigger:hover{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-interactive-bg-hover)}}
    `
    const css = `
      .acgit{--line:var(--dsw-alias-border-l1);--soft:var(--dsw-alias-bg-layer-2);--accent:var(--dsw-alias-brand-text);--bad:var(--dsw-alias-state-error-primary);--ok:var(--dsw-alias-state-success-primary);width:100%;height:100%;min-width:0;min-height:0;overflow:auto;scrollbar-gutter:stable;container:gitpage / inline-size;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.6;user-select:text}
      .acgit *{box-sizing:border-box}.acgit .content{padding:28px clamp(24px,4vw,48px) 48px;margin:auto;max-width:1080px;overflow-wrap:anywhere}.acgit .content.wide{max-width:1520px}
      .acgit .row,.acgit nav{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.acgit .grow{flex:1;min-width:0}.acgit .clip{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .acgit h1{font-size:20px;font-weight:500;line-height:28px;margin:0;flex:1 0 auto}.acgit header{margin-bottom:20px}.acgit header .sub{margin-top:9px}.acgit nav{border-bottom:1px solid var(--line);margin-bottom:16px;gap:16px}
      .acgit nav button{padding:8px 2px;background:none;border:none;border-bottom:2px solid transparent;border-radius:0;color:var(--dsw-alias-label-secondary)}.acgit nav button[aria-current]{color:var(--dsw-alias-label-primary);border-color:var(--accent);font-weight:600}
      .acgit .split{display:grid;grid-template-columns:clamp(265px,30%,390px) minmax(0,1fr);margin:14px 0;border:1px solid var(--line);border-radius:12px;overflow:hidden;height:clamp(310px,52dvh,840px)}
      .acgit .files,.acgit .patch{min-width:0;min-height:0;overflow:auto;padding:12px;overscroll-behavior:contain}.acgit .files{border-right:1px solid var(--line)}.acgit .files details{margin:5px 0}.acgit .files details.nested{margin-inline-start:12px;padding-inline-start:8px;border-inline-start:1px solid var(--line)}.acgit .files summary{padding:5px 2px;color:var(--dsw-alias-label-secondary);font-size:13px}.acgit .files .list{gap:4px;border:0;border-radius:7px;padding:2px 4px}.acgit .files button{padding:4px 6px;font-size:13px}.acgit .files .selected{background:var(--dsw-alias-interactive-bg-active)}
      .acgit .viewer{display:flex;flex-direction:column;min-height:0;min-width:0}.acgit .viewer>.row{padding:10px 14px;border-bottom:1px solid var(--line)}.acgit .viewer .patch{flex:1;background:var(--dsw-alias-bg-layer-1)}.acgit .placeholder{display:grid;place-items:center;text-align:center;color:var(--dsw-alias-label-secondary);padding:20px;align-content:center;gap:10px}
      .acgit .patch pre{margin:0;min-width:max-content}.acgit .patch .ok{background:color-mix(in srgb,var(--ok) 8%,transparent)}.acgit .patch .bad{background:color-mix(in srgb,var(--bad) 8%,transparent)}.acgit .composer{margin-top:16px}.acgit .composer textarea{display:block;min-height:66px}.acgit .composer .submit{margin-left:auto;color:var(--dsw-alias-label-primary-inverted);background:var(--dsw-alias-label-primary)}
      .acgit button,.acgit input,.acgit textarea{font:inherit;color:inherit;padding:6px 10px;background:var(--soft);border:1px solid var(--line);border-radius:9px;max-width:100%}.acgit textarea,.acgit input{width:100%;resize:vertical}.acgit button{cursor:pointer;overflow-wrap:anywhere}.acgit button:hover{background:var(--dsw-alias-interactive-bg-hover)}.acgit button:disabled{opacity:.48;cursor:default}.acgit button.active{color:var(--accent);border-color:currentColor;font-weight:600}.acgit .item{background:transparent;border:none;text-align:left;white-space:pre-wrap}.acgit .list{border-bottom:1px solid var(--line);padding:4px 0;flex-wrap:nowrap}.acgit summary{font-weight:600;cursor:pointer}.acgit details,.acgit section{margin:14px 0}.acgit small,.acgit .sub{color:var(--dsw-alias-label-secondary);font-size:12px}.acgit .bad{color:var(--bad)}.acgit .ok{color:var(--ok)}.acgit .accent{color:var(--accent)}.acgit pre{font:13px/1.65 monospace;tab-size:4;white-space:pre;user-select:text}.acgit .notice{padding:7px 18px;white-space:pre-wrap;max-height:18vh;overflow:auto;overflow-wrap:anywhere;background:var(--soft)}.acgit progress{width:100%;height:4px;accent-color:var(--accent)}
      .acgit input[type=checkbox]{width:auto;accent-color:var(--accent)}.acgit label{display:flex;align-items:center;gap:6px;margin:8px 0}.acgit section{padding:12px;border:1px solid var(--line);border-radius:12px}.acgit section>:not(:first-child){margin-top:9px}.acgit .mono{font:13px/1.65 monospace;white-space:pre-wrap;user-select:text}.acgit .nested{padding-left:14px;border-left:2px solid var(--line)}.acgit .wrap{overflow-wrap:anywhere;white-space:pre-wrap}.acgit .row.list .grow{overflow-wrap:anywhere}.acgit .row.list button{flex-shrink:0}.acgit .row.list button.grow{flex-shrink:1}.acgit code{user-select:text}.acgit .box{background:var(--soft);padding:10px;border-radius:9px}.acgit button:focus-visible{outline:2px solid var(--accent)}
      .acgit .list code{max-width:40%;overflow:auto}.acgit .sub,.acgit .mono{overflow-wrap:anywhere}.acgit .notice{border-radius:8px;margin:10px 0}.acgit .toolbar{margin:10px 0}.acgit .standalone>.viewer{height:65dvh}
      .acgit .diffTools{gap:5px;padding-bottom:4px}.acgit .diffTools .count{margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:12px}
      .acgit .statusPage{display:grid;gap:16px}.acgit .statusPage>*{margin:0!important}.acgit .statusOverview{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px;align-items:center;padding:16px;border:1px solid var(--line);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}.acgit .statusOverview>:not(:first-child),.acgit .statusEmpty>:not(:first-child){margin-top:0}
      .acgit .statusOverview h2{font-size:16px;font-weight:600;margin:0}.acgit .statusOverview p{margin:4px 0 0;color:var(--dsw-alias-label-secondary);font-size:13px}.acgit .syncStats{display:flex;gap:8px;flex-wrap:wrap;align-items:center;color:var(--dsw-alias-label-secondary);font-size:12px}.acgit .syncStats span{padding:3px 8px;border:1px solid var(--line);border-radius:999px;background:var(--soft)}
      .acgit .statusActions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.acgit .statusActions .push{margin-left:auto;color:var(--dsw-alias-label-primary-inverted);background:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-label-primary)}.acgit .statusActions .push:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}.acgit .changeSummary{display:flex;gap:8px;flex-wrap:wrap}.acgit .changeSummary span{padding:5px 9px;border:1px solid var(--line);border-radius:8px;color:var(--dsw-alias-label-secondary);font-size:12px}.acgit .changeSummary button{padding:5px 9px;font-size:12px}.acgit .changeSummary button[aria-pressed=true]{border-color:var(--accent);color:var(--accent);font-weight:600}.acgit .changeSummary strong{color:var(--dsw-alias-label-primary);margin-right:4px}.acgit .statusSection{margin:0!important}.acgit .statusSection>summary{padding:4px 2px}.acgit .statusSection .row.list{padding:5px 4px}.acgit .statusEmpty{display:grid;gap:8px;justify-items:start;padding:20px!important}.acgit .statusEmpty strong{font-size:16px}.acgit .statusEmpty p{margin:0;color:var(--dsw-alias-label-secondary)}
      .acgit .statusPage{--accent:var(--dsw-alias-brand-primary);grid-template-columns:minmax(0,1fr);gap:12px}
      .acgit .statusPage .toolbar{justify-content:space-between;font-size:13px}.acgit .statusPage .toolbar button{padding:4px 8px}
      .acgit .statusPage .files .selected{box-shadow:inset 3px 0 var(--accent);font-weight:600}.acgit .statusPage .files .list code{min-width:22px;text-align:center;background:var(--soft);border-radius:5px}
      .acgit .composer{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--dsw-alias-bg-layer-1)}.acgit .composer>summary{padding:12px 14px;background:var(--soft)}.acgit .composer>section{border:0;border-radius:0;border-top:1px solid var(--line);margin:0!important;padding:14px}.acgit .commitPanel{display:grid;grid-template-columns:minmax(190px,.8fr) minmax(280px,1.2fr);gap:14px;align-items:start}.acgit .commitTargets{min-width:0;padding:10px;border:1px solid var(--line);border-radius:9px;background:var(--soft)}.acgit .commitTargets h3{font-size:13px;margin:0 0 7px}.acgit .commitTargetList{max-height:160px;overflow:auto}.acgit .commitTarget{display:flex;align-items:flex-start;gap:7px;padding:4px 0;border-top:1px solid var(--line);font:12px/1.5 monospace;overflow-wrap:anywhere}.acgit .commitTarget code{color:var(--accent);flex:none}.acgit .commitTargetEmpty{font-size:12px;color:var(--dsw-alias-label-secondary);margin:0}.acgit .commitDraft{min-width:0}.acgit .commitDraft textarea{min-height:84px}.acgit .commitHint{display:block;color:var(--dsw-alias-label-secondary);font-size:12px}.acgit .commitHint.bad{color:var(--bad)}.acgit .commitFooter{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:12px}.acgit .commitFooter .submit{margin-left:auto}.acgit .commitFooter .submit{color:var(--dsw-alias-label-primary-inverted);background:var(--dsw-alias-label-primary)}.acgit .commitFooter .active{border-color:var(--accent);color:var(--accent)}
      .acgit .statusPage .fileTools{position:sticky;top:-12px;background:var(--dsw-alias-bg-layer-1);padding:6px 0;z-index:1}
      .acgit .statusPage .statusEmpty{grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:16px}.acgit .statusEmpty p{font-size:13px}
      @container gitpage (max-width:760px){.acgit .statusOverview,.acgit .statusPage .statusEmpty{grid-template-columns:1fr;gap:8px}.acgit .statusActions .push{margin-left:0}}
      .acgit .composerBody{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}.acgit .composerBody>:not(:first-child){margin-top:0}
      .acgit .commitDraft label{display:grid;gap:6px;font-size:13px;font-weight:600;margin:0 0 8px}.acgit .commitDraft textarea{font-weight:400}
      .acgit .commitDraft button{font-size:12px;padding:3px 8px}.acgit .commitDraft .active{margin-left:auto}.acgit .commitDraft small{margin-top:6px}
      .acgit .commitHistoryActions{padding-top:8px;border-top:1px solid var(--line);font-size:13px}.acgit .commitHistoryActions button{margin-left:auto;background:transparent;border:none}
      @container gitpage (max-width:760px){.acgit .commitPanel{grid-template-columns:minmax(0,1fr)}.acgit .commitFooter .submit{margin-left:0}}
      @container gitpage (max-width:520px){.acgit .commitFooter button{width:100%}}
      .acgit .diffHeader{margin:0 0 8px;color:var(--dsw-alias-label-secondary);white-space:pre;min-width:max-content}
      .acgit .hunk{border:1px solid var(--line);border-radius:7px;overflow:hidden;margin:9px 0;min-width:max-content;background:var(--dsw-alias-bg-layer-1)}
      .acgit .hunkHead{display:flex;align-items:center;gap:8px;padding:4px 8px;background:var(--soft)}.acgit .hunkHead code{flex:1;white-space:pre;font-size:12px}.acgit .hunkHead button{min-height:24px;padding:2px 7px;font-size:12px}
      .acgit .diffLine{display:flex;align-items:baseline;font:13px/1.65 monospace;min-height:21px}.acgit .diffLine .lineText{flex:1;white-space:pre;padding:0 8px;user-select:text}
      .acgit .copyLine{flex:none;border:0;border-radius:0;background:transparent;color:var(--dsw-alias-label-secondary);padding:0 7px;opacity:.55;font:12px monospace;min-height:0}.acgit .diffLine:hover .copyLine,.acgit .numberedLine:hover .copyLine,.acgit .copyLine:focus-visible{opacity:1}
      .acgit .diffLine.add{background:color-mix(in srgb,var(--ok) 10%,transparent);color:var(--ok)}.acgit .diffLine.del{background:color-mix(in srgb,var(--bad) 10%,transparent);color:var(--bad)}.acgit .diffLine.meta{color:var(--dsw-alias-label-secondary);font-style:italic}
      .acgit .treePath{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}.acgit .fileLabel{display:flex;align-items:flex-start;gap:6px;min-width:0;flex:1}.acgit .fileName{min-width:0;overflow-wrap:anywhere;text-align:left}.acgit .fileCode{flex:none;min-width:1.5em}
      .acgit .hunk.compare{min-width:0}.acgit .diffCompare{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);min-height:0;min-width:0}.acgit .diffPane{min-width:0;overflow-x:auto;overflow-y:hidden}.acgit .diffPane+.diffPane{border-left:1px solid var(--line)}
      .acgit .diffPaneTitle{position:sticky;top:0;z-index:1;padding:5px 10px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:12px}
      .acgit .numberedLine{display:grid;grid-template-columns:auto 1fr auto;min-width:max-content;font:12px/1.65 var(--ds-font-family-code,monospace)}.acgit .lineNumber{padding:0 7px;text-align:right;color:var(--dsw-alias-label-tertiary);background:var(--dsw-alias-bg-layer-2);user-select:none}.acgit .lineContent{padding:0 8px;white-space:pre;user-select:text}.acgit .numberedLine.add .lineContent{background:color-mix(in srgb,var(--ok) 10%,transparent)}.acgit .numberedLine.del .lineContent{background:color-mix(in srgb,var(--bad) 10%,transparent)}
      .acgit .fileDrawer{margin:8px 0;padding:10px;border:1px solid var(--line);border-radius:9px;background:var(--dsw-alias-bg-layer-1);max-height:220px;overflow:auto;flex:none}.acgit .fileDrawer .row{display:flex;flex-wrap:wrap;align-items:center;gap:7px}.acgit .fileDrawer small{color:var(--dsw-alias-label-secondary)}.acgit .autoRefresh{display:inline-flex;align-items:center;gap:5px;color:var(--dsw-alias-label-secondary);font-size:12px}.acgit .autoRefresh input{width:auto}.acgit .pathCommit{display:flex;gap:6px 9px;align-items:baseline;flex-wrap:wrap;width:100%;padding:6px 0;border:0;border-bottom:1px solid var(--line);border-radius:0;text-align:left;background:transparent}.acgit .pathCommit:hover{background:var(--dsw-alias-interactive-bg-hover)}.acgit .pathCommit code{color:var(--accent)}.acgit .fileTools{gap:4px;margin-bottom:6px}.acgit .fileTools input{flex:1 1 130px;min-width:80px}
      .acgit select{font:inherit;color:inherit;padding:6px 10px;background:var(--soft);border:1px solid var(--line);border-radius:9px;max-width:100%}.acgit .remoteItem{padding:10px 0;border-bottom:1px solid var(--line)}.acgit .remoteItem:last-of-type{border-bottom:0}
      .acgit .compareBar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--dsw-alias-bg-layer-1);margin:0 0 10px}.acgit .compareBar label{display:flex;align-items:center;gap:8px;margin:0;font-size:13px;font-weight:600;min-width:0}.acgit .compareBar select{min-width:0}.acgit .compareBar .syncStats{margin-left:auto}.acgit .compareBar+.sub{margin:0 2px 8px}.acgit .compareEmpty{margin:0}
      .acgit .aiSummary{display:grid;gap:8px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--dsw-alias-bg-layer-1);margin-bottom:10px}.acgit .aiSummary p{margin:0}.acgit .aiSnippet{margin:8px 0;border:1px solid var(--line);border-radius:8px;overflow:auto;background:var(--dsw-alias-bg-layer-1)}.acgit .aiSnippet h4{margin:0;padding:5px 9px;border-bottom:1px solid var(--line);background:var(--soft);font-size:12px}.acgit .aiSnippet pre{padding:8px 10px;margin:0}.acgit .aiHunk{border:1px solid var(--line);border-radius:7px;overflow:auto;margin:8px 0;background:var(--dsw-alias-bg-layer-1)}.acgit .aiHunkHead{padding:4px 8px;background:var(--soft);font:12px monospace}.acgit .aiLine{display:block;min-width:max-content;padding:0 8px;font-family:var(--ds-font-family-code,monospace);font-size:var(--diff-size,12px);line-height:1.65;white-space:pre}.acgit .aiLine.add{color:var(--ok);background:color-mix(in srgb,var(--ok) 10%,transparent)}.acgit .aiLine.del{color:var(--bad);background:color-mix(in srgb,var(--bad) 10%,transparent)}
      .acgit .prPage{display:grid;gap:12px}.acgit .prToolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}.acgit .prToolbar label{display:flex;align-items:center;gap:6px;margin:0;font-size:12px;color:var(--dsw-alias-label-secondary)}.acgit .prToolbar select{max-width:180px}.acgit .prToolbar .sub{margin-left:auto}.acgit .prCard{display:grid;gap:8px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--dsw-alias-bg-layer-1);margin:0!important}.acgit .prCard>*{margin-top:0}.acgit .prTitleRow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.acgit .prTitleRow strong{overflow-wrap:anywhere}.acgit .prBadge{display:inline-flex;align-items:center;padding:2px 7px;border:1px solid var(--line);border-radius:999px;font-size:11px;color:var(--dsw-alias-label-secondary);white-space:nowrap}.acgit .prBadge.success{border-color:color-mix(in srgb,var(--ok) 45%,var(--line));background:color-mix(in srgb,var(--ok) 10%,transparent);color:var(--ok)}.acgit .prBadge.failure{border-color:color-mix(in srgb,var(--bad) 45%,var(--line));background:color-mix(in srgb,var(--bad) 10%,transparent);color:var(--bad)}.acgit .prBadge.pending{border-color:color-mix(in srgb,var(--accent) 45%,var(--line));background:color-mix(in srgb,var(--accent) 10%,transparent);color:var(--accent)}.acgit .prForm label{display:grid;gap:5px;margin:0;font-size:12px;color:var(--dsw-alias-label-secondary)}.acgit .prForm .prInline{display:flex;align-items:center;gap:6px;margin:0}.acgit .prFormRow{display:grid;grid-template-columns:minmax(150px,.55fr) minmax(0,1.45fr);gap:10px}.acgit .prForm input[type=checkbox]{width:auto}.acgit .prForm textarea{min-height:110px;font-size:13px}.acgit .prChecks{display:grid;gap:4px;margin-top:6px}.acgit .prChecks .row.list{padding:3px 0;align-items:center}.acgit .prChecks a{color:var(--accent);overflow-wrap:anywhere}.acgit .prAnalysis{padding:10px 12px;border:1px solid var(--line);border-radius:9px;background:var(--soft)}.acgit .prAnalysis pre{margin:8px 0 4px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;line-height:1.65}.acgit .prCard a{color:var(--accent);overflow-wrap:anywhere}@container gitpage (max-width:680px){.acgit .prFormRow{grid-template-columns:minmax(0,1fr)}.acgit .prToolbar .sub{margin-left:0}}
      .acgit .numberedLine,.acgit .diffLine{font-size:var(--diff-size,13px)}
      .acgit[data-wrap] :is(.numberedLine,.hunk,.lineContent,.lineText,.hunkHead code,.aiLine,.aiSnippet pre){min-width:0;white-space:pre-wrap;overflow-wrap:anywhere}
      @container gitpage (max-width:760px){.acgit .content{padding:20px}.acgit button{padding:5px 7px}.acgit .row{gap:5px}.acgit .split{display:flex;flex-direction:column;height:auto}.acgit .files{max-height:34dvh;border:0;border-bottom:1px solid var(--line)}.acgit .viewer{height:42dvh}.acgit nav{gap:10px}.acgit .patch pre{min-width:0;white-space:pre-wrap;overflow-wrap:anywhere}}
      .acgit.breview{font-size:13px}.acgit.breview .content{padding:14px 16px 32px;max-width:none}.acgit.breview header{margin-bottom:12px}.acgit.breview h2{font-size:16px;line-height:1.4;font-weight:600;margin:0;min-width:0}.acgit.breview .reviewLayout{display:grid;gap:12px}.acgit.breview .reviewFiles{max-height:32dvh;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--dsw-alias-bg-layer-1)}.acgit.breview .reviewFiles h3{margin:8px 0 4px;font-size:12px;color:var(--dsw-alias-label-secondary)}.acgit.breview .reviewFiles .list{padding:2px 0}.acgit.breview .reviewFiles button{padding:4px 5px;font-size:12px}.acgit.breview .reviewFiles .selected{background:var(--dsw-alias-interactive-bg-active)}.acgit.breview .reviewDiff{border:1px solid var(--line);border-radius:10px;overflow:auto;background:var(--dsw-alias-bg-layer-1);min-height:160px}.acgit.breview .reviewDiffHead{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 10px;border-bottom:1px solid var(--line)}.acgit.breview .reviewPatch{padding:10px}.acgit.breview .reviewPatch pre{white-space:pre-wrap;overflow-wrap:anywhere}.acgit.breview .reviewStats{display:flex;gap:8px;flex-wrap:wrap;color:var(--dsw-alias-label-secondary);font-size:12px}.acgit.breview .reviewStats span{padding:2px 8px;border:1px solid var(--line);border-radius:999px;background:var(--soft)}
      .acgit .wtPage{display:grid;gap:12px}.acgit .wtPage>*{margin-top:0}.acgit .wtToolbar{margin:10px 0 6px}.acgit .wtCard{display:grid;gap:8px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--dsw-alias-bg-layer-1);margin:0!important}.acgit .wtCard.current{border-color:color-mix(in srgb,var(--accent) 45%,var(--line))}.acgit .wtCard>*{margin-top:0}.acgit .wtTitleRow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.acgit .wtTitleRow strong{font-size:15px}.acgit .wtBadge{display:inline-flex;align-items:center;padding:2px 7px;border:1px solid var(--line);border-radius:999px;font-size:11px;white-space:nowrap}.acgit .wtMeta{gap:10px;font-size:12px}.acgit .wtReason{font-size:12px}.acgit .wtActions{margin-top:4px}.acgit .wtCreate{display:grid;gap:8px}.acgit .wtCreate>*{margin-top:0}.acgit .wtCreate label{display:grid;gap:6px;margin:0;font-size:13px;font-weight:600}.acgit .wtCreate input{font-weight:400}
      .acgit .aiReviewPanel{display:grid;gap:8px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--dsw-alias-bg-layer-1);margin:0 0 12px!important}.acgit .aiReviewPanel>*{margin-top:0}.acgit .findingList{display:grid;gap:6px}.acgit .findingRow{display:grid;gap:4px;padding:9px 10px;border:1px solid var(--line);border-radius:9px;background:var(--soft)}.acgit .findingRow.active{border-color:var(--accent);box-shadow:inset 3px 0 var(--accent)}.acgit .findingHead{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.acgit .findingHead strong{overflow-wrap:anywhere}.acgit .findingBody{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}.acgit .findingAction{margin-left:auto}.acgit .sevBadge{display:inline-flex;align-items:center;padding:1px 7px;border-radius:999px;border:1px solid var(--line);font-size:11px;white-space:nowrap}.acgit .sevBadge.info{color:var(--accent);border-color:color-mix(in srgb,var(--accent) 45%,var(--line))}.acgit .sevBadge.warning{color:var(--dsw-alias-state-warning-primary,var(--accent));border-color:color-mix(in srgb,var(--dsw-alias-state-warning-primary,var(--accent)) 45%,var(--line))}.acgit .sevBadge.error{color:var(--bad);border-color:color-mix(in srgb,var(--bad) 45%,var(--line));background:color-mix(in srgb,var(--bad) 8%,transparent)}
      .acgit .findingMarkers{display:grid;gap:3px;padding:2px 8px 4px 26px;background:color-mix(in srgb,var(--dsw-alias-state-warning-primary,var(--accent)) 6%,transparent)}.acgit .findingMarker{display:flex;align-items:center;gap:6px;width:100%;padding:3px 7px;border:1px solid var(--line);border-radius:7px;background:var(--dsw-alias-bg-layer-1);font:12px/1.5 inherit;text-align:left;overflow-wrap:anywhere}.acgit .findingMarker.sev-error{border-color:color-mix(in srgb,var(--bad) 45%,var(--line))}.acgit .findingMarker.sev-warning{border-color:color-mix(in srgb,var(--dsw-alias-state-warning-primary,var(--accent)) 45%,var(--line))}.acgit .findingMarker.active{border-color:var(--accent);box-shadow:inset 3px 0 var(--accent)}.acgit .findingSev{flex:none;padding:1px 6px;border-radius:999px;background:var(--soft);font-size:11px}.acgit .inlineComment{display:flex;align-items:flex-start;gap:6px;margin:2px 8px 2px 26px;padding:5px 8px;border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:7px;background:var(--dsw-alias-bg-layer-1);font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere}.acgit .inlineComment .grow{white-space:pre-wrap}.acgit .commentDelete,.acgit .commentAction{flex:none;border:0;background:transparent;padding:0 5px;min-height:0;color:var(--dsw-alias-label-secondary)}.acgit .commentDraft{display:grid;gap:6px;margin:3px 8px 6px 26px;padding:7px;border:1px solid var(--line);border-radius:8px;background:var(--soft);min-width:220px;max-width:min(100%,560px)}.acgit .commentDraft textarea{min-height:48px;font-size:12px}.acgit .commentDraft .row{justify-content:flex-end}.acgit .commentDraft button{padding:3px 8px;font-size:12px}
      .acgit .commentList{display:grid;gap:4px;margin:4px 0 8px;padding:8px 10px;border:1px solid var(--line);border-radius:9px;background:var(--soft);font-size:12px}.acgit .commentItem{display:flex;align-items:flex-start;gap:6px}.acgit .commentItem .grow{overflow-wrap:anywhere;white-space:pre-wrap}.acgit .selectionPanel{display:grid;gap:7px;margin:6px 0 8px;padding:9px 10px;border:1px solid var(--line);border-radius:10px;background:var(--soft)}.acgit .selectionPanel label{display:flex;align-items:center;gap:6px;margin:0;font-size:12px}.acgit .selectionPanel input{width:74px;padding:4px 7px}.acgit .selectionPanel select{padding:4px 7px}.acgit .selectionPreview pre{margin:4px 0 0;padding:7px 9px;max-height:180px;overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--line);border-radius:7px;white-space:pre}.acgit .conflictAiPanel{display:grid;gap:7px;margin:6px 0 9px;padding:9px 10px;border:1px solid var(--line);border-radius:10px;background:var(--soft)}.acgit .conflictAiPanel pre{margin:4px 0 0;padding:7px 9px;max-height:220px;overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--line);border-radius:7px;white-space:pre-wrap;overflow-wrap:anywhere}.acgit .reviewPreview pre{margin:4px 0 0;padding:8px 10px;max-height:180px;overflow:auto;background:var(--soft);border:1px solid var(--line);border-radius:7px;white-space:pre}.acgit .diffLine.selectedRange,.acgit .numberedLine.selectedRange{outline:1px solid var(--accent);outline-offset:-1px}.acgit .diffLine{position:relative}
    `
    const logCss=`
      .acgit .logTools{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:20px 0 18px}
      .acgit .logTools input{flex:1 1 210px;min-width:0;padding:9px 12px;background:transparent}
      .acgit .viewSwitch{display:flex;gap:2px;background:var(--soft);border-radius:10px;padding:3px}
      .acgit .viewSwitch button{background:transparent;border:0;padding:5px 12px;color:var(--dsw-alias-label-secondary)}
      .acgit .viewSwitch button[aria-pressed=true]{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:0 1px 3px var(--line)}
      .acgit .logHead{display:flex;align-items:center;gap:12px;color:var(--dsw-alias-label-secondary);font-size:13px;margin:12px 0}
      .acgit .logHead:after{content:'';height:1px;flex:1;background:var(--line)}
      .acgit .logRow{display:flex;align-items:stretch;position:relative;width:100%;padding:0;border:0;background:transparent;text-align:left;border-radius:8px}
      .acgit .logRow:disabled{opacity:1}.acgit .logRow:hover{background:var(--dsw-alias-interactive-bg-hover)}
      .acgit .lane{position:relative;flex:none;min-width:24px;margin:0 12px 0 2px}
      .acgit .lane svg{display:block;position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
      .acgit .lane .node{inset:50% auto auto;transform:translate(-50%,-50%);width:var(--node);height:var(--node)}
      .acgit .logGrid{overflow-x:auto;overscroll-behavior-x:contain}.acgit .logGrid .logRow{min-width:var(--row-min)}
      .acgit .historyWorkspace{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(320px,.9fr);gap:16px;align-items:start}.acgit .historyWorkspace>.logGrid{min-width:0;max-height:68dvh;overflow:auto;overscroll-behavior:contain}.acgit .historyWorkspace .commitDetailPane{position:sticky;top:8px;min-width:0;max-height:68dvh;overflow:auto;overscroll-behavior:contain;padding:14px;border:1px solid var(--line);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}.acgit .historyWorkspace .commitDetailPane>.placeholder{min-height:180px}.acgit .historyWorkspace .logRow.selected{background:var(--dsw-alias-interactive-bg-active);box-shadow:inset 3px 0 var(--accent)}.acgit .commitDetailHead{display:grid;gap:8px}.acgit .commitDetailHead .row{justify-content:space-between}.acgit .commitDetailSubject{font-size:16px;font-weight:600;overflow-wrap:anywhere}.acgit .commitDetailMeta{color:var(--dsw-alias-label-secondary);font-size:12px;display:flex;gap:8px;flex-wrap:wrap}.acgit .historyFilterHint{display:block;padding:7px 9px;border-radius:7px;background:var(--soft);color:var(--dsw-alias-label-secondary);font-size:12px;margin-bottom:8px}
      @container gitpage (max-width:900px){.acgit .historyWorkspace{grid-template-columns:minmax(0,1fr)}.acgit .historyWorkspace>.logGrid{max-height:42dvh}.acgit .historyWorkspace .commitDetailPane{position:static;max-height:none}.acgit .historyWorkspace .commitDetailPane:has(.placeholder){min-height:0;padding:8px 12px}.acgit .historyWorkspace .commitDetailPane:has(.placeholder) .placeholder{min-height:0;display:flex;flex-direction:row;justify-content:flex-start;gap:8px;padding:0;text-align:left}}
      .acgit .historyMobileLink{display:none}@container gitpage (max-width:900px){.acgit .historyMobileLink{display:inline-flex;align-items:center;gap:6px;padding:7px 10px;margin:6px 0;border-radius:8px;background:var(--soft);color:var(--accent)}}
      .acgit .entry{flex:1;min-width:0;display:grid;grid-template-columns:14px minmax(0,1fr);column-gap:8px;row-gap:6px;padding:15px 10px 15px 0;border-bottom:1px solid var(--line)}
      .acgit .entry>*{grid-column:2;min-width:0}.acgit .entry .chev{grid-column:1;color:var(--dsw-alias-label-secondary);line-height:22px;font-size:20px;text-align:center}
      .acgit .subject{font-weight:550;font-size:15px;line-height:22px;overflow-wrap:anywhere}.acgit .meta,.acgit .refs{display:flex;gap:6px 12px;align-items:center;flex-wrap:wrap}
      .acgit .meta{color:var(--dsw-alias-label-secondary);font-size:12px}.acgit .meta time{margin-left:auto}.acgit .refs{gap:6px}
      .acgit .meta code,.acgit .ref{padding:1px 8px;border-radius:6px;background:color-mix(in srgb,var(--ink) 13%,transparent);color:color-mix(in srgb,var(--ink) 70%,var(--dsw-alias-label-primary));font-size:12px}
      .acgit .ref{display:inline-flex;align-items:center;gap:5px;font-weight:500;max-width:100%;overflow-wrap:anywhere}.acgit .ref svg{flex:none}.acgit .ref.current{background:color-mix(in srgb,var(--ink) 23%,transparent);color:var(--dsw-alias-label-primary)}
      .acgit .logFoot{text-align:center;margin:20px 0;color:var(--dsw-alias-label-secondary);font-size:13px}.acgit .plain .entry{padding:9px 10px}
      .acgit .wtPrefixBadge{display:inline-flex;align-items:center;padding:2px 8px;border:1px solid var(--line);border-radius:999px;background:var(--soft);font:12px/1.6 monospace;overflow-wrap:anywhere}.acgit .wtSizeOver{background:color-mix(in srgb,var(--bad) 16%,transparent);color:var(--bad);border-color:color-mix(in srgb,var(--bad) 55%,var(--line));font-weight:600}.acgit .wtSizeAlert{display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border:1px solid color-mix(in srgb,var(--bad) 55%,var(--line));border-radius:999px;background:color-mix(in srgb,var(--bad) 12%,transparent);color:var(--bad);font-size:12px;font-weight:600}.acgit .wtPrompt{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0}.acgit .wtPrompt .grow{flex:1;min-width:160px}
      @container gitpage (max-width:520px){.acgit .lane{margin-right:4px}.acgit .subject{font-size:14px}.acgit .entry{column-gap:3px;padding-right:4px}.acgit .meta{gap:4px 7px}.acgit .logTools{gap:6px}}
    `
    // Each occupied lane identifies the next ancestor expected in that column.
    function layoutGraph(rows){
      const lanes=[]
      let width=1
      const allocate=hash=>{
        let i=lanes.indexOf(null)
        if(i<0)i=lanes.length
        lanes[i]=hash; width=Math.max(width,i+1);return i
      }
      const graph=rows.map(record=>{
        const above=lanes.slice(),incoming=lanes.indexOf(record.hash)
        const column=incoming<0?allocate(record.hash):incoming
        const links=[...new Set(record.parents)].map((hash,i)=>{
          const target=lanes.indexOf(hash)
          if(target>=0)return target
          if(i===0){lanes[column]=hash;return column}
          return allocate(hash)
        })
        if(lanes[column]===record.hash)lanes[column]=null
        while(lanes.length&&lanes.at(-1)===null)lanes.pop()
        return {record,column,above,links}
      })
      return {width,graph}
    }
    function mergeHistory(existing,incoming){
      if(!existing.length)return {rows:incoming,changed:false}
      if(!incoming.length||!existing.some(row=>incoming.some(next=>next.hash===row.hash)))return {rows:existing,changed:true}
      const seen=new Set(incoming.map(row=>row.hash))
      return {rows:[...incoming,...existing.filter(row=>!seen.has(row.hash))],changed:false}
    }
    function compareBranches(refs,current,upstream,base="auto"){
      const items=refs.filter(ref=>ref.startsWith('refs/heads/')||ref.startsWith('refs/remotes/')).filter(ref=>!ref.endsWith('/HEAD'))
        .filter(ref=>ref!==`refs/heads/${current}`&&ref!==`refs/remotes/${current}`)
        .map(ref=>({ref,label:ref.startsWith('refs/heads/')?ref.slice(11):ref.slice(13),local:ref.startsWith('refs/heads/')}))
      const preferred=[`refs/remotes/${upstream}`,`refs/heads/main`,`refs/remotes/origin/main`,`refs/heads/master`,`refs/remotes/origin/master`]
      if(base!=='auto')preferred.unshift('refs/heads/'+base,'refs/remotes/origin/'+base,...items.filter(i=>!i.local&&i.label.endsWith('/'+base)).map(i=>i.ref))
      return items.sort((a,b)=>{
        const ai=preferred.indexOf(a.ref),bi=preferred.indexOf(b.ref)
        return (ai<0?999:ai)-(bi<0?999:bi)||Number(b.local)-Number(a.local)||a.label.localeCompare(b.label)
      })
    }
    function prRemoteFor(data,preferred){
      const remotes=data?.remotes||[]
      if(preferred&&remotes.includes(preferred))return preferred
      if(data?.upstream){
        const match=[...remotes].sort((a,b)=>b.length-a.length).find(name=>data.upstream.startsWith(name+'/'))
        if(match)return match
      }
      if(remotes.includes('origin'))return 'origin'
      return remotes[0]||''
    }
    function prPreferredRemote(data,pref){
      const remotes=data?.remotes||[]
      if(pref==='origin'&&remotes.includes('origin'))return 'origin'
      if(pref==='upstream'&&data?.upstream){
        const match=[...remotes].sort((a,b)=>b.length-a.length).find(name=>data.upstream.startsWith(name+'/'))
        if(match)return match
      }
      return ''
    }
    function prDefaultRemote(data,prefs){
      return prPreferredRemote(data,prefs?.prRemote)||prRemoteFor(data,'')
    }
    function prBaseOptions(overview,current,preferred,custom){
      const bases=[...new Set([...(overview?.baseBranches||[]),overview?.defaultBranch].filter(Boolean))].filter(name=>name!==current)
      const customName=typeof custom==='string'?custom.trim():''
      const base=customName&&bases.includes(customName)?customName:preferred&&preferred!=='auto'&&bases.includes(preferred)?preferred:(overview?.defaultBranch&&bases.includes(overview.defaultBranch)?overview.defaultBranch:bases[0]||'')
      return {bases,base}
    }
    const ink=lane=>['#5278df','#39a572','#be79dd','#da8741','#199fae','#d45c85'][lane%6]
    function Lane({item,width,filtered}){
      const step=width>8?14:20
      const x=i=>12+i*step, units=x(width-1)+12
      const {above,column,links}=item
      const line=(key,d,lane)=>h('path',{key,d,stroke:ink(lane),strokeWidth:2.5,fill:'none',vectorEffect:'non-scaling-stroke',strokeLinecap:'round'})
      return h('span',{className:'lane','aria-hidden':true,style:{width:units,'--node':step+'px'}},
        !filtered&&h('svg',{viewBox:`0 0 ${units} 100`,preserveAspectRatio:'none'},
          above.map((hash,i)=>hash&&line('in'+i,`M${x(i)} 0 V${i===column?50:100}`,i)),
          links.map(i=>line('out'+i,i===column?`M${x(i)} 50 V100`:`M${x(column)} 50 C${x(column)} 76 ${x(i)} 64 ${x(i)} 94 V100`,above[i]?column:i))),
        h('svg',{className:'node',viewBox:'0 0 20 20',style:{left:x(column)+'px'}},
          h('circle',{cx:10,cy:10,r:5,fill:ink(column)}),
          item.record.parents.length>1&&h('circle',{cx:10,cy:10,r:8.5,fill:'none',stroke:ink(column),strokeWidth:2})))
    }
    function relativeTime(at,locale){
      const seconds=(at-Date.now())/1000
      const [scale,unit]=[[31536000,'year'],[2592000,'month'],[86400,'day'],[3600,'hour'],[60,'minute'],[1,'second']].find(([n])=>Math.abs(seconds)>=n)||[1,'second']
      return new Intl.RelativeTimeFormat(locale,{numeric:'auto'}).format(Math.trunc(seconds/scale),unit)
    }
    const rememberedRepos=new Map()
    const repoKey=sessionId=>'branchlight-git:repository:'+sessionId
    let displayedTabCount,activeCountSession
    let refreshGitTabLabel=()=>{}
    function changedCount(data){
      if(!data||data.empty)return 0
      return new Set(['staged','modified','conflict','untracked'].flatMap(key=>(data[key]||[]).map(file=>file.path))).size
    }
    function reportChangedCount(data,sessionId){
      if(!preferences.get().showCount)return
      if(sessionId!==undefined&&activeCountSession!==undefined&&sessionId!==activeCountSession)return
      const count=changedCount(data)
      if(displayedTabCount===count)return
      displayedTabCount=count
      refreshGitTabLabel()
    }
    function resetChangedCount(sessionId){
      if(sessionId!==undefined)activeCountSession=sessionId
      if(displayedTabCount===undefined)return
      displayedTabCount=undefined
      refreshGitTabLabel()
    }
    function readRepo(sessionId,workspace,repos){
      let saved=rememberedRepos.get(sessionId)
      try{const raw=localStorage.getItem(repoKey(sessionId));if(raw)saved=JSON.parse(raw)}catch{}
      return saved&&saved.workspace===workspace&&typeof saved.repo==='string'&&(saved.repo==='.'||repos.includes(saved.repo))?saved.repo:'.'
    }
    function writeRepo(sessionId,workspace,repo){
      rememberedRepos.set(sessionId,{workspace,repo})
      try{localStorage.setItem(repoKey(sessionId),JSON.stringify({workspace,repo}))}catch{}
    }
    function parsePatch(text){
      const normalized=(text||'').replace(/\r\n/g,'\n').replace(/\n$/,'')
      const lines=normalized?normalized.split('\n'):[],header=[],hunks=[]
      if(normalized.length>2097152||lines.length>30000)return {header:'',hunks:[],tooLarge:true}
      let current=null
      for(const line of lines){
        if(line.startsWith('@@')){
          const m=/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line)
          if(!m)continue
          current={header:line,rows:[]};hunks.push(current);continue
        }
        if(!current){header.push(line);continue}
        if(line.startsWith('+'))current.rows.push({kind:'add',content:line.slice(1),code:line.slice(1)})
        else if(line.startsWith('-'))current.rows.push({kind:'del',content:line.slice(1),code:line.slice(1)})
        else if(line.startsWith(' '))current.rows.push({kind:'ctx',content:line.slice(1),code:line.slice(1)})
        else current.rows.push({kind:'meta',content:line})
      }
      for(const hunk of hunks){
        const match=/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(hunk.header)
        let old=Number(match?.[1]||1),next=Number(match?.[3]||1)
        for(const row of hunk.rows){
          if(row.kind==='ctx')row.oldLine=old++,row.newLine=next++
          else if(row.kind==='del')row.oldLine=old++
          else if(row.kind==='add')row.newLine=next++
        }
        const left=[],right=[]
        for(let i=0;i<hunk.rows.length;){
          if(hunk.rows[i].kind==='ctx'){
            const row=hunk.rows[i++];left.push(row);right.push(row);continue
          }
          const removed=[],added=[]
          while(i<hunk.rows.length&&hunk.rows[i].kind!=='ctx'){
            const row=hunk.rows[i++]
            if(row.kind==='del')removed.push(row);else if(row.kind==='add')added.push(row)
          }
          const n=Math.max(removed.length,added.length)
          for(let j=0;j<n;j++){
            left.push(removed[j]||{kind:'blank',content:''})
            right.push(added[j]||{kind:'blank',content:''})
          }
        }
        hunk.left=left;hunk.right=right
      }
      return {header:header.join('\n'),hunks}
    }
    function selectLines(parsed,side,start,end){
      const byLine=new Map()
      for(const hunk of parsed?.hunks||[])for(const row of hunk.rows||[]){
        if(!['ctx','add','del'].includes(row.kind))continue
        const lineNumber=side==='old'?row.oldLine:row.newLine
        if(lineNumber===undefined||lineNumber<start||lineNumber>end)continue
        if(side==='old'&&row.kind==='add')continue
        if(side==='new'&&row.kind==='del')continue
        if(!byLine.has(lineNumber))byLine.set(lineNumber,row.content??'')
      }
      const out=[]
      for(let line=start;line<=end;line++){
        if(!byLine.has(line))return null
        out.push(byLine.get(line))
      }
      return out
    }
    function buildFileTree(files,visibleLimit=Infinity){
      const root={dirs:new Map(),files:[]}
      const ordered=[...files].sort((a,b)=>a.path.localeCompare(b.path))
      for(const file of ordered){
        const parts=file.path.split('/')
        let node=root
        for(const name of parts.slice(0,-1)){
          if(!node.dirs.has(name))node.dirs.set(name,{dirs:new Map(),files:[]})
          node=node.dirs.get(name)
        }
        node.files.push({...file,name:parts.at(-1)})
      }
      const count=node=>{node.count=node.files.length;for(const child of node.dirs.values())node.count+=count(child);return node.count}
      count(root)
      let remaining=visibleLimit
      const trim=node=>{
        node.files=node.files.slice(0,remaining);remaining-=node.files.length
        for(const [name,child] of node.dirs){
          if(remaining<=0){trimEmpty(child);continue}
          trim(child)
        }
        node.visibleCount=node.files.length
        for(const child of node.dirs.values())node.visibleCount+=child.visibleCount
      }
      const trimEmpty=node=>{node.files=[];node.visibleCount=0;for(const child of node.dirs.values())trimEmpty(child)}
      if(Number.isFinite(visibleLimit))trim(root)
      return root
    }
    const workspaceListeners=new Set()
    function ReviewPanel({sessionId,ctx,GitIcon,useTabInfo}){
      const prefs=preferences.useValues()
      const [workspaceRevision,resetWorkspace]=R.useReducer(n=>n+1,0)
      R.useEffect(()=>{
        const changed=id=>{if(id===sessionId)resetWorkspace()}
        workspaceListeners.add(changed)
        return ()=>workspaceListeners.delete(changed)
      },[sessionId])
      const t=ctx.locale.bind('branchlightGit')
      const lock=R.useRef(false),lifetime=R.useRef(null)
      const detailRequest=R.useRef(0),epoch=R.useRef(0),polling=R.useRef(false)
      const [s,set]=R.useReducer((a,b)=>({...a,...b}),{data:null,workspace:'',repos:[],repo:'.',busy:false,error:'',notice:'',selected:null,detail:null,loadingFile:false})
      const stateRef=R.useRef(s);stateRef.current=s
      const tabInfo=useTabInfo?.()
      async function call(request,repo=s.repo,workspace=s.workspace){
        const r=await ctx.connection.rpc.call('/api','branchlight-git/operate',{sessionId,request:{repo,workspace,...request}},lifetime.current?.signal)
        if(!r.ok)throw Error(r.error.message)
        return r.value
      }
      async function task(fn,token=epoch.current){
        if(lock.current)return
        lock.current=true;lifetime.current?.abort();lifetime.current=new AbortController()
        set({busy:true,error:'',notice:''})
        try{await fn()}catch(e){if(token===epoch.current&&!lifetime.current?.signal.aborted)set({error:e.message||String(e),notice:''})}
        finally{if(token===epoch.current){lock.current=false;set({busy:false})}}
      }
      const open=(token=epoch.current)=>task(async()=>{
        detailRequest.current++
        const info=await call({action:'repositories'})
        if(token!==epoch.current)return
        const repo=readRepo(sessionId,info.workspace,info.repos)
        const data=await call({action:'status'},repo,info.workspace)
        if(token!==epoch.current)return
        set({workspace:info.workspace,repos:info.repos,repo,data,selected:null,detail:null,loadingFile:false})
        reportChangedCount(data,sessionId)
      },token)
      async function fetchDiff(sel,repo,workspace){
        const text=await call({action:'diff',path:sel.path,staged:sel.group==='staged',ignoreWhitespace:prefs.ignoreWhitespace},repo,workspace)
        return {path:sel.path,group:sel.group,...parsePatch(text),text}
      }
      async function selectFile(group,file){
        if(s.busy)return
        const sel={key:group+'\0'+file.path,path:file.path,group}
        const requestId=++detailRequest.current
        set({selected:sel,detail:null,loadingFile:true,error:'',notice:''})
        try{
          const detail=await fetchDiff(sel,s.repo,s.workspace)
          if(detailRequest.current===requestId&&stateRef.current.selected?.key===sel.key)set({detail,loadingFile:false})
        }catch(e){
          if(detailRequest.current===requestId&&stateRef.current.selected?.key===sel.key)set({detail:{path:file.path,group,error:e.message||String(e)},loadingFile:false})
        }
      }
      const toggleStage=()=>task(async()=>{
        const sel=s.selected
        if(!sel||sel.group==='conflict'||!s.data)return
        const action=sel.group==='staged'?'unstage':'stage'
        await call({action,path:sel.path,snapshot:s.data.snapshot},s.repo,s.workspace)
        const data=await call({action:'status'},s.repo,s.workspace)
        detailRequest.current++
        set({data,selected:null,detail:null,notice:t(action)+' · '+t('done')})
        reportChangedCount(data,sessionId)
      })
      R.useEffect(()=>{
        let stopped=false
        const token=++epoch.current
        lock.current=false;polling.current=false
        lifetime.current?.abort();lifetime.current=new AbortController()
        detailRequest.current++
        set({data:null,workspace:'',repos:[],repo:'.',busy:false,error:'',notice:'',selected:null,detail:null,loadingFile:false})
        open(token)
        return ()=>{stopped=true;if(token===epoch.current)lifetime.current?.abort()}
      },[sessionId,workspaceRevision])
      R.useEffect(()=>{
        if(!prefs.reviewRefresh)return
        let stopped=false
        const token=epoch.current
        const poll=async()=>{
          const cur=stateRef.current
          if(stopped||token!==epoch.current||lock.current||polling.current||!cur.workspace||document.visibilityState!=='visible')return
          polling.current=true
          try{
            const data=await call({action:'status'},cur.repo,cur.workspace)
            if(stopped||token!==epoch.current||lock.current)return
            set({data})
        reportChangedCount(data,sessionId)
            if(cur.selected){
              const exists=!data.empty&&(data[cur.selected.group]||[]).some(file=>file.path===cur.selected.path)
              if(!exists){detailRequest.current++;set({selected:null,detail:null,loadingFile:false})}
              else if(cur.data?.snapshot!==data.snapshot&&!cur.loadingFile){
                const requestId=++detailRequest.current
                try{
                  const detail=await fetchDiff(cur.selected,cur.repo,cur.workspace)
                  if(!stopped&&token===epoch.current&&!lock.current&&detailRequest.current===requestId&&stateRef.current.selected?.key===cur.selected.key)set({detail})
                }catch{}
              }
            }
          }catch{}
          finally{if(token===epoch.current)polling.current=false}
        }
        const timer=setInterval(()=>{void poll()},prefs.reviewSeconds*1000)
        const visibility=()=>{if(document.visibilityState==='visible')void poll()}
        document.addEventListener('visibilitychange',visibility)
        return ()=>{stopped=true;clearInterval(timer);document.removeEventListener('visibilitychange',visibility)}
      },[sessionId,workspaceRevision,prefs.reviewRefresh,prefs.reviewSeconds])
      const ignoreRef=R.useRef(prefs.ignoreWhitespace)
      R.useEffect(()=>{
        if(ignoreRef.current===prefs.ignoreWhitespace)return
        ignoreRef.current=prefs.ignoreWhitespace
        const cur=stateRef.current
        if(!cur.selected)return
        const requestId=++detailRequest.current
        set({loadingFile:true})
        fetchDiff(cur.selected,cur.repo,cur.workspace).then(detail=>{
          if(detailRequest.current===requestId&&stateRef.current.selected?.key===cur.selected.key)set({detail,loadingFile:false})
        }).catch(e=>{
          if(detailRequest.current===requestId&&stateRef.current.selected?.key===cur.selected.key)set({detail:{path:cur.selected.path,group:cur.selected.group,error:e.message||String(e)},loadingFile:false})
        })
      },[prefs.ignoreWhitespace])
      const data=s.data
      const groups=['conflict','staged','modified','untracked']
      const files=data&&!data.empty?groups.flatMap(group=>(data[group]||[]).map(file=>({group,file}))):[]
      const btn=(text,onClick,disabled=false,cls='')=>h('button',{type:'button',disabled:s.busy||disabled,onClick,className:cls},text)
      const head=()=>h('header',null,
        h('div',{className:'row'},h('h2',{className:'grow'},t('reviewTitle')),
          btn(t('refresh'),open,!s.workspace||s.busy),
          typeof tabInfo?.tab?.actions?.close==='function'&&btn(t('close'),tabInfo.tab.actions.close)),
        h('p',{className:'sub'},t('reviewHint')+(s.workspace||'')))
      const diffView=()=>{
        const det=s.detail
        if(s.loadingFile)return h('div',{className:'placeholder'},t('busy'))
        if(!det)return h('div',{className:'placeholder'},h('strong',null,t('preview')),h('span',null,t('reviewFilesHint')))
        if(det.error)return h('div',{className:'placeholder bad',role:'alert'},det.error)
        const hunks=det.hunks||[]
        return h(R.Fragment,null,
          h('div',{className:'reviewDiffHead'},h('strong',{className:'grow clip'},det.path),
            det.group!=='conflict'&&btn(t(det.group==='staged'?'unstage':'stage'),toggleStage,!data||data.merging||data.conflict.length>0)),
          det.tooLarge?h('div',{className:'placeholder'},t('diffTooLarge')):
          !det.text?h('div',{className:'placeholder'},t('nodiff')):
          h('div',{className:'reviewPatch'},
            det.header?.trim()&&h('pre',null,det.header),
            hunks.length?hunks.map((hunk,i)=>h('div',{key:i,className:'aiHunk'},h('div',{className:'aiHunkHead'},hunk.header),
              hunk.rows.map((row,j)=>h('span',{key:j,className:'aiLine '+(row.kind==='add'?'add':row.kind==='del'?'del':'')},
                (row.kind==='add'?'+':row.kind==='del'?'-':' ')+row.content)))):h('pre',null,det.text)))
      }
      return h('div',{className:'acgit breview',style:{'--diff-size':prefs.diffFont+'px'},'data-wrap':prefs.wrap?'yes':undefined,role:'region','data-branchlight-review':'','aria-label':t('reviewTitle')},
        h('style',null,css),h('style',null,logCss),h('div',{className:'content'},head(),
          s.error&&h('div',{className:'notice bad',role:'alert'},s.error),s.notice&&h('div',{className:'notice ok',role:'status'},s.notice),
          !data&&h('div',{className:'placeholder'},s.busy?t('busy'):btn(t('reload'),open)),
          data&&h(R.Fragment,null,
            h('div',{className:'reviewStats'},h('span',null,data.empty?t('empty'):data.branch),!data.empty&&h('span',null,t('changes')+' · '+changedCount(data)),
              !data.empty&&data.upstream&&h('span',null,data.upstream+' ↑ '+data.ahead+' ↓ '+data.behind)),
            data.empty?h('div',{className:'placeholder'},h('strong',null,t('empty')),h('span',null,t('reviewEmptyHelp'))):h('div',{className:'reviewLayout'},
              h('div',{className:'reviewFiles'},
                files.length===0&&h('p',{className:'sub'},data.empty?t('empty'):t('reviewNoChanges')),
                groups.map(group=>{
                  const list=data[group]||[]
                  if(!list.length)return null
                  return h(R.Fragment,{key:group},h('h3',null,t(group==='conflict'?'conflictShort':group)+' · '+list.length),
                    list.map(file=>{
                      const selected=s.selected&&s.selected.group===group&&s.selected.path===file.path
                      return h('div',{key:file.path,className:'row list'},h('code',{title:file.code},file.code),
                        h('button',{type:'button',className:'item grow'+(selected?' selected':''),'aria-current':selected?'true':undefined,disabled:s.busy,onClick:()=>selectFile(group,file)},file.path))
                    }))
                })),
              h('div',{className:'reviewDiff'},diffView())))))
    }
    function SessionWorkbench({ctx,sessionId,GitIcon,pendingInteraction}) {
      const t = ctx.locale.bind('branchlightGit')
      const lock=R.useRef(false), pane=R.useRef(null), hunkRefs=R.useRef([]),historyList=R.useRef(null),historyDetail=R.useRef(null),commitRequest=R.useRef(0),markerRefs=R.useRef({}),dragRef=R.useRef(null),commentSeq=R.useRef(0)
      const positions=R.useRef({})
      const prefs=preferences.useValues()
      const tabKey='branchlight-git:last-tab:'+sessionId
      const startupTab=()=>{
        if(prefs.rememberTab)try{
          const tab=localStorage.getItem(tabKey)
          if(prefs.tabLayout.includes(tab)&&!tab.startsWith('-'))return tab
        }catch{}
        return prefs.tabLayout.includes(prefs.startTab)?prefs.startTab:'status'
      }
      const initial={tab:'status',rows:[],msg:'',name:'',query:'',limit:100,offset:0,repo:'.',repos:[],note:'',include:prefs.includeUntracked,amending:false,detail:null,changeIndex:0,menu:null,ask:null,commit:null,page:null,typed:'',url:'',dest:'',relative:'',author:'',email:'',notice:'',error:'',fileHistory:null,remoteList:[],profiles:[],activeProfile:'',remoteAccounts:{},newRemoteName:'',newRemoteUrl:'',base:'',compare:null,ai:null,aiDetail:null,pr:null,prRemote:'',prMode:'branch',prBase:'',prTitleText:'',prBody:'',prDraft:false,prModeManual:null,prRemoteManual:null,prBaseManual:null,prDraftManual:null,prResult:null,prAnalysis:null,wt:null,wtScanned:false,wtName:'',wtPrompt:null,review:null,comments:[],commentDraft:null,selection:{side:'new',start:'',end:'',open:false},findingFocus:null,conflictHelp:null}
      const [s,set]=R.useReducer((a,b)=>{
        const next={...a,...b}
        if(b.data && (b.data.root!==a.data?.root||!b.data[next.group]?.length))next.group=''
        return next
      },{...initial,filter:'',group:''})
      const stateRef=R.useRef(s);stateRef.current=s
      const rowsRef=R.useRef(s.rows);rowsRef.current=s.rows
      const depth=s.ask||s.page||s.menu||(s.commit&&s.detail)||(s.commit&&s.tab!=='history')
      R.useLayoutEffect(()=>{pane.current.scrollTop=depth?0:positions.current[s.tab]||0},[depth,s.tab,s.data])
      R.useEffect(()=>{if(s.detail)hunkRefs.current[s.changeIndex]?.scrollIntoView({block:'nearest',inline:'nearest'})},[s.changeIndex,s.detail])
      R.useEffect(()=>{
        const focus=s.findingFocus
        if(!focus||!s.detail||s.detail.path!==focus.path)return
        for(const [key,el] of Object.entries(markerRefs.current)){
          if(key.endsWith('|'+focus.index)&&typeof el?.scrollIntoView==='function'){el.scrollIntoView({block:'center'});break}
        }
      },[s.findingFocus,s.detail,s.review,s.tab])
      R.useEffect(()=>{
        if(s.tab!=='history'||!s.commit?.hash)return
        if(typeof historyDetail.current?.scrollTo==='function')historyDetail.current.scrollTo({top:0})
        const target=historyList.current?.querySelector?.(`[data-hash="${s.commit.hash}"]`)
        const list=historyList.current
        if(target&&list){
          const top=target.offsetTop-list.offsetTop,bottom=top+target.offsetHeight
          if(top<list.scrollTop)list.scrollTop=top
          else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight
        }
      },[s.tab,s.commit?.hash])
      const data=s.data, busy=s.busy
      const changed=data && !data.empty && ['modified','staged','conflict','untracked'].some(k=>data[k].length)
      // PR defaults come from preferences; manual choices are remembered per
      // preference value so changing a preference resets the choice to the new default.
      const prBasePrefKey=prefs.prBase+'\u0000'+prefs.prBaseCustom
      const prModeNow=s.prModeManual&&s.prModeManual.pref===prefs.prScope?s.prModeManual.value:prefs.prScope
      const prDraftNow=s.prDraftManual&&s.prDraftManual.pref===prefs.prCreationMode?s.prDraftManual.value:prefs.prCreationMode==='draft'
      const prRemoteNow=target=>s.prRemoteManual&&s.prRemoteManual.pref===prefs.prRemote&&(target?.remotes||[]).includes(s.prRemoteManual.name)?s.prRemoteManual.name:prDefaultRemote(target,prefs)
      const prBaseNow=(overview,current)=>{
        const options=prBaseOptions(overview,current,prefs.prBase,prefs.prBaseCustom)
        return s.prBaseManual&&s.prBaseManual.pref===prBasePrefKey&&options.bases.includes(s.prBaseManual.value)?s.prBaseManual.value:options.base
      }
      const wtDirRaw=typeof prefs.wtDefaultDir==='string'?prefs.wtDefaultDir.trim():''
      const wtDirValid=!wtDirRaw||(/^(?:[A-Za-z]:[\\/]|\\\\|\/)/.test(wtDirRaw)&&!/^(?:[A-Za-z]:[\\/]?|\/|\\\\[^\\/]+\\[^\\/]+[\\/]?)$/.test(wtDirRaw))
      const wtDirectory=()=>wtDirValid&&wtDirRaw?{directory:wtDirRaw}:{}
      const wtNamePrefix=typeof prefs.wtNamePrefix==='string'?prefs.wtNamePrefix.trim():''
      const wtThresholdMb=Number(prefs.wtSizeWarningMb)||0
      const draftSource=()=>data&&!data.empty?(data.staged.length?{kind:'staged',files:data.staged}:prefs.draftSource!=='staged'&&data.modified.length?{kind:'unstaged',files:data.modified}:{kind:'none',files:[]}):{kind:'none',files:[]}
      const availableDraft=()=>draftSource().files.length>0
      const composer=R.useRef(null)
      const lifetime=R.useRef(null)
      const [showGraph,setShowGraph]=R.useState(prefs.historyView==='graph')
      const [treeMode,setTreeMode]=R.useState(prefs.fileView==='tree')
      const [autoRefresh,setAutoRefresh]=R.useState(prefs.workbenchRefresh)
      const [sideBySide,setSideBySide]=R.useState(prefs.diffView==='split')
      R.useEffect(()=>setShowGraph(prefs.historyView==='graph'),[prefs.historyView])
      R.useEffect(()=>setTreeMode(prefs.fileView==='tree'),[prefs.fileView])
      R.useEffect(()=>setSideBySide(prefs.diffView==='split'),[prefs.diffView])
      R.useEffect(()=>setAutoRefresh(prefs.workbenchRefresh),[prefs.workbenchRefresh])
      R.useEffect(()=>{if(prefs.rememberTab&&data&&!data.empty)try{localStorage.setItem(tabKey,s.tab)}catch{}},[tabKey,prefs.rememberTab,s.tab,data?.root])
      const prPrefsSnapshot=[prefs.prScope,prefs.prCreationMode,prefs.prBase,prefs.prBaseCustom,prefs.prRemote].join('\u0000')
      const prPrefsSeen=R.useRef({scope:prefs.prScope,creationMode:prefs.prCreationMode,base:prefs.prBase,baseCustom:prefs.prBaseCustom,remote:prefs.prRemote})
      R.useEffect(()=>{
        const seen=prPrefsSeen.current
        const current={scope:prefs.prScope,creationMode:prefs.prCreationMode,base:prefs.prBase,baseCustom:prefs.prBaseCustom,remote:prefs.prRemote}
        const changed=Object.keys(current).some(key=>seen[key]!==current[key])
        if(!changed)return
        const needsReload=s.tab==='pr'&&(seen.scope!==current.scope||seen.remote!==current.remote)
        if(needsReload&&(!data?.root||s.ask||lock.current||s.busy))return
        prPrefsSeen.current=current
        const patch={}
        if(seen.scope!==current.scope)patch.prModeManual=null
        if(seen.remote!==current.remote)patch.prRemoteManual=null
        if(seen.base!==current.base||seen.baseCustom!==current.baseCustom)patch.prBaseManual=null
        if(seen.creationMode!==current.creationMode)patch.prDraftManual=null
        if(Object.keys(patch).length)set(patch)
        if(s.tab!=='pr'||!data?.root)return
        const reset={}
        if(seen.scope!==current.scope)reset.mode=true
        if(seen.remote!==current.remote)reset.remote=true
        if(reset.remote){
          const oldManual=s.prRemoteManual&&s.prRemoteManual.pref===seen.remote&&(data.remotes||[]).includes(s.prRemoteManual.name)?s.prRemoteManual.name:''
          const oldEffective=oldManual||prDefaultRemote(data,{...prefs,prRemote:seen.remote})
          if(prDefaultRemote(data,prefs)!==oldEffective)reset.form=true
        }
        if(reset.mode||reset.remote)openPr({reset})
      },[prPrefsSnapshot,s.tab,data?.root,s.ask,s.busy])
      const wtListedDir=R.useRef('')
      const wtDirNow=wtDirectory().directory||''
      R.useEffect(()=>{
        if(s.tab!=='worktrees'||!data||!s.wt||s.ask||lock.current||s.busy)return
        if(wtListedDir.current===wtDirNow)return
        // Mark the attempt before awaiting: a rejected directory must not
        // retrigger on every busy false -> effect cycle.
        wtListedDir.current=wtDirNow
        task(async()=>{
          const listed=await call({action:'wtList',...wtDirectory()})
          set({wt:listed,wtScanned:false,wtPrompt:null})
        })
      },[prefs.wtDefaultDir,s.tab,s.ask,s.busy,s.wt,data?.root])
      const refreshLock=R.useRef(false)
      const layout=R.useMemo(()=>layoutGraph(s.tab==='history'?s.rows:[]),[s.tab,s.rows])
      const autoPaused=!!(s.ask||s.page||s.menu||s.commit||s.detail||s.aiDetail)
      R.useEffect(()=>{
        let alive=true
        queueMicrotask(()=>{if(alive&&sessionId)open()})
        return ()=>{alive=false;lifetime.current?.abort()}
      },[sessionId])
      R.useEffect(()=>{
        if(!autoRefresh||!sessionId||!data||data.empty)return
        let timer
        let active=false
        let generation=0
        const run=async()=>{
          if(!active||autoPaused||lock.current||refreshLock.current||document.visibilityState!=='visible')return
          const focused=document.activeElement
          const typing=focused&&(focused.tagName==='TEXTAREA'||focused.tagName==='SELECT'||focused.isContentEditable||(focused.tagName==='INPUT'&&!['checkbox','radio','button','submit'].includes(focused.type)))
          if(typing&&pane.current?.contains(focused))return
          refreshLock.current=true
          const requestGeneration=++generation,requestTab=s.tab,requestRepo=s.repo,requestRoot=data.root,requestBase=s.base
          try{
            const latest=await call({action:'status'},requestRepo,s.workspace)
            if(active&&!lock.current&&generation===requestGeneration&&s.tab===requestTab&&s.repo===requestRepo&&latest.root===requestRoot){
              set({data:latest})
              reportChangedCount(latest,sessionId)
              if(requestTab==='branches'||requestTab==='history'){
                const listing=await call({action:requestTab,...(requestTab==='history'?{mode:'graph',limit:prefs.historyLimit}:{})},requestRepo,s.workspace)
                if(active&&!lock.current&&generation===requestGeneration&&s.tab===requestTab&&s.repo===requestRepo){
                  if(requestTab==='history'){
                    const merged=mergeHistory(rowsRef.current,listing.rows)
                    set({rows:merged.rows,more:listing.more||merged.rows.length>listing.rows.length,...(merged.changed?{notice:t('historyRefreshNotice')}:{})})
                  }
                  else set({rows:listing})
                }
              }
              if(requestTab==='compare'&&requestBase){
                const refs=await call({action:'branches'},requestRepo,s.workspace)
                const summary=await call({action:'branchDiff',value:requestBase},requestRepo,s.workspace)
                if(active&&!lock.current&&generation===requestGeneration&&s.tab===requestTab&&s.repo===requestRepo&&s.base===requestBase&&summary.base===s.base)set({rows:refs,compare:summary})
              }
              if(requestTab==='ai'){
                const summary=await call({action:'lastTurnChanges'},requestRepo,s.workspace)
                if(active&&!lock.current&&generation===requestGeneration&&s.tab===requestTab&&s.repo===requestRepo)set({ai:summary})
              }
            }
          }catch{}finally{refreshLock.current=false}
        }
        const start=()=>{clearInterval(timer);active=true;timer=setInterval(run,prefs.workbenchSeconds*1000)}
        const stop=()=>{active=false;clearInterval(timer)}
        const visibility=()=>{if(document.visibilityState==='visible'){void run();start()}else stop()}
        start();document.addEventListener('visibilitychange',visibility)
        return ()=>{stop();document.removeEventListener('visibilitychange',visibility)}
      },[autoRefresh,prefs.workbenchSeconds,prefs.historyLimit,sessionId,s.repo,s.workspace,data?.root,autoPaused,s.tab,s.base])
      async function call(request,repo=s.repo,workspace=s.workspace) {
        const r=await ctx.connection.rpc.call('/api','branchlight-git/operate',{sessionId,request:{repo,workspace,...request}},lifetime.current?.signal)
        if (!r.ok) throw Error(request.action.startsWith('wt')?wtMessage(r.error.message):r.error.message)
        return r.value
      }
      function wtMessage(text){
        const key=wtMessages.get(text)||wtDirectoryMessages.get(text)
        return key?t(key):text
      }
      async function selectHistoryCommit(hash){
        const requestId=++commitRequest.current
        set({commit:{hash,text:'',files:[]},commitLoading:true,commitError:'',detail:null,fileHistory:null})
        try{
          if(s.tab!=='history'||!s.rows.length){
            const page=await call({action:'history',mode:'graph',limit:prefs.historyLimit})
            if(commitRequest.current!==requestId)return
            set({tab:'history',rows:page.rows,more:page.more})
          }
          const text=await call({action:'commitInfo',value:hash})
          const files=await call({action:'commitFiles',value:hash})
          if(commitRequest.current===requestId)set({commit:{hash,text,files},commitLoading:false,commitError:''})
        }catch(error){if(commitRequest.current===requestId)set({commitLoading:false,commitError:error.message||String(error)})}
      }
      function remember(){if(!depth)positions.current[s.tab]=pane.current.scrollTop}
      async function task(fn) {
        if(lock.current) return
        remember();lock.current=true;lifetime.current=new AbortController()
        set({busy:true,error:'',notice:''})
        try {await fn()} catch(e) {set({error:e.message,ask:null})}
        finally {lock.current=false;set({busy:false})}
      }
      const closed={ask:null,menu:null,detail:null,aiDetail:null,commit:null,page:null,typed:'',fileHistory:null}
      async function refresh(tab=s.tab,repo=s.repo,workspace=s.workspace){
        commitRequest.current++
        const next=await call({action:'status'},repo,workspace)
        if(next.empty) tab='status'
        const workspaceChanged=repo!==s.repo||workspace!==s.workspace||next.root!==data?.root
        if(workspaceChanged){positions.current={};set({...initial,filter:'',repos:s.repos})}
        if(data?.head!==next.head||data?.branch!==next.branch||next.merging&&s.amending)set({amending:false,msg:''})
        set({...closed,repo,workspace,data:next,tab,rows:[],more:false,wt:null,wtScanned:false})
        reportChangedCount(next,sessionId)
        writeRepo(sessionId,workspace,repo)
        if(tab==='branches')set({rows:await call({action:tab},repo,workspace)})
        let listedWt=null
        if(tab==='worktrees'){
          listedWt=await call({action:'wtList',...wtDirectory()},repo,workspace)
          wtListedDir.current=wtDirectory().directory||''
          set({wt:listedWt,wtPrompt:null})
        }
        if(tab==='history'){
          const page=await call({action:tab,mode:'graph',limit:prefs.historyLimit},repo,workspace)
          set({rows:page.rows,more:page.more})
        }
        if(tab==='compare'){
          const refs=await call({action:'branches'},repo,workspace)
          const choices=compareBranches(refs,next.branch,next.upstream,prefs.compareBase)
          const base=next.branch!=='(detached)'&&choices.some(item=>item.ref===s.base)?s.base:next.branch!=='(detached)'?choices[0]?.ref||'':''
          set({rows:refs,base,compare:null})
          if(base)set({compare:await call({action:'branchDiff',value:base},repo,workspace)})
        }
        if(tab==='ai'){
          set({ai:null})
          const summary=await call({action:'lastTurnChanges'},repo,workspace)
          set({ai:summary})
        }
        if(tab==='pr'){
          set({pr:null})
          const entering=s.tab!=='pr'||workspaceChanged
          if(entering)set({prModeManual:null,prRemoteManual:null,prBaseManual:null,prDraftManual:null})
          const mode=entering?prefs.prScope:prModeNow
          const remote=entering?prDefaultRemote(next,prefs):prRemoteNow(next)
          if(!remote){set({prRemote:'',prMode:mode});return listedWt}
          const accounts=next.root?reloadLocalAccounts(next.root):null
          const username=accountForRemote(remote,accounts)?.username
          const overview=await call({action:'prOverview',remote,mode,...(username?{username}:{})},repo,workspace)
          set({pr:{...overview,remote,username:username||''},prRemote:remote,prMode:mode})
        }
        return listedWt
      }
      const open=()=>task(async()=>{
        const {workspace,repos}=await call({action:'repositories'})
        const repo=readRepo(sessionId,workspace,repos)
        set({...closed,workspace,repos,data:null})
        try{await refresh(startupTab(),repo,workspace);set({repos})}
        catch(e){if(!data)set({page:'repositories',repo:'.'});throw e}
      })
      function openPr(next={}){
        return task(async()=>{
          if(!data?.root)return
          const reset=next.reset||{},resetMode=reset.mode===true,resetRemote=reset.remote===true,resetBase=reset.base===true,resetDraft=reset.draft===true
          const currentRemote=prRemoteNow(data)
          const mode=resetMode?prefs.prScope:next.mode??prModeNow
          const remote=resetRemote?prDefaultRemote(data,prefs):next.remote??currentRemote
          const remoteChanged=resetRemote?remote!==currentRemote:!!next.remote&&next.remote!==currentRemote
          const modeManual=resetMode?null:next.mode?{value:next.mode,pref:prefs.prScope}:s.prModeManual
          const remoteManual=resetRemote?null:next.remote?{name:next.remote,pref:prefs.prRemote}:s.prRemoteManual
          const resetForm=remoteChanged||resetBase||resetDraft||reset.form===true
          const clearForm=remoteChanged||reset.form===true||next.clearForm===true
          set({pr:null,prRemote:remote,prMode:mode,prModeManual:modeManual,prRemoteManual:remoteManual,prResult:null,prAnalysis:null,...(resetForm?{prBaseManual:null,prDraftManual:null}:{}),...(clearForm?{prTitleText:'',prBody:''}:{})})
          if(!remote)return
          const accounts=reloadLocalAccounts(data.root)
          const username=accountForRemote(remote,accounts)?.username
          const overview=await call({action:'prOverview',remote,mode,...(username?{username}:{})})
          set({pr:{...overview,remote,username:username||''},prRemote:remote,prMode:mode})
        })
      }
      function reloadLocalAccounts(root){
        const accounts=readLocalAccounts(root)
        set(accounts)
        return accounts
      }
      function accountForRemote(remoteName,accounts){
        const bound=accounts?.remoteAccounts?.[remoteName]
        return accounts?.profiles?.find(profile=>profile.id===bound)||null
      }
      function applyProfile(profile){return task(async()=>{
        if(data&&!data.empty)await call({action:'identitySave',name:profile.username,email:profile.email,snapshot:data.snapshot})
        set({author:profile.username,email:profile.email,activeProfile:profile.id,notice:t('profileApplied')})
        if(data?.root)writeJSON(activeKey(data.root),profile.id)
      })}
      function bindProfile(remoteName,id){
        const remoteAccounts={...s.remoteAccounts}
        if(id)remoteAccounts[remoteName]=id;else delete remoteAccounts[remoteName]
        set({remoteAccounts})
        if(data?.root)writeJSON(remoteAccountsKey(data.root),remoteAccounts)
      }
      async function credentials(preserveAddress=false){
        const pending=preserveAddress&&s.remote&&s.remoteUrl!==s.remote.address
        set({...closed,page:'identity',...(pending?{}:{remote:null,remoteUrl:''})})
        const user=data&&!data.empty?await call({action:'identity'}):{}
        set({author:user.name||'',email:user.email||''})
        if(data&&!data.empty)set({remoteList:await call({action:'remoteList'})})
        if(data?.root){
          const accounts=reloadLocalAccounts(data.root)
          const active=accounts.profiles.find(profile=>profile.username===user.localName&&profile.email===user.localEmail)
          set({activeProfile:active?.id||''})
        }
      }
      function preferredRemote(list){
        if(prefs.remote==='origin')return list.find(i=>i.name==='origin')
        if(prefs.remote==='upstream')return [...list].sort((a,b)=>b.name.length-a.name.length).find(i=>data.upstream?.startsWith(i.name+'/'))
      }
      async function pushRemote(chosen){
        const list=await call({action:'remoteList'})
        set({remoteList:list})
        if(!list.length){
          await credentials()
          set({error:t('noRemoteConfigured')});return null
        }
        if(data?.root)reloadLocalAccounts(data.root)
        const current=await call({action:'remoteInfo'})
        const info=(chosen?list.find(i=>i.name===chosen):preferredRemote(list))||list.find(item=>item.name===current.remote)||list.find(item=>item.address||item.pushAddress)||list[0]
        const target={remote:info.name,ref:'refs/heads/'+data.branch,address:info.pushAddress||info.address||''}
        set({remote:target})
        return target
      }
      async function pushReview(){
        const retry=s.rejectedPush
        const chosen=retry&&retry.root===data.root&&retry.branch===data.branch?retry.remote:undefined
        const target=await pushRemote(chosen)
        if(target)set({ask:{action:'push',remote:target.remote},rejectedPush:null,typed:'',notice:'',error:''})
      }
      async function commitPushReview(){
        const target=await pushRemote()
        if(target)set({ask:{action:'commitPush',value:s.msg,remote:target.remote},typed:'',notice:'',error:''})
      }
      async function submitWorktree(request){
        const {action,value}=request
        if(!s.wt?.full)throw Error(t('wtFullRequired'))
        const snapshot=request.snapshot
        if(!snapshot)throw Error(t('retry'))
        if(action==='wtSwitch'&&pendingInteraction)throw Error(t('wtSwitchIdle'))
        const directory=typeof request.directory==='string'?request.directory.trim():''
        const payload=action==='wtCreate'?{action,name:value,snapshot,...(directory?{directory}:{})}:{action,value,snapshot}
        let result
        try {result=await call(payload)} catch(error){
          positions.current.worktrees=0
          try {
            const listed=await call({action:'wtList',...wtDirectory()})
            wtListedDir.current=wtDirectory().directory||''
            set({wt:listed,wtScanned:false})
          } catch {set({wt:null})}
          throw error
        }
        if(action==='wtSwitch'){
          const target=request.branch||''
          writeRepo(sessionId,result.workspace,'.')
          for(const notify of workspaceListeners)notify(sessionId)
          set({...closed,wt:null,data:null,repo:'.',workspace:result.workspace,notice:t('wtSwitchDone')})
          const info=await call({action:'repositories'})
          const workspace=result?.workspace||info.workspace||s.workspace
          const repos=Array.isArray(info.repos)&&info.repos.length?info.repos:['.']
          positions.current={}
          set({...initial,filter:'',group:'',workspace,repos,repo:'.',data:null,busy:true})
          await refresh('status','.',workspace)
          set({repos,notice:t('wtSwitchDone')+(target?' · '+target:'')})
          return
        }
        if(action==='wtCreate')set({wtName:''})
        positions.current.worktrees=0
        set({notice:t(action==='wtCreate'?'wtCreateDone':action==='wtRemove'?'wtRemoveDone':'wtTransferDone')+' · '+(request.branch||value)})
        set(closed)
        const listedWt=await refresh('worktrees',s.repo,s.workspace)
        if(action==='wtCreate'&&prefs.wtPromptSwitch&&listedWt){
          const created=listedWt.trees?.find(item=>item.branch===value)
          if(created)set({wtPrompt:{branch:value,treeId:created.id}})
        }
      }
      function reviewLanguage(){return prefs.language==='auto'?ctx.locale.getLocale().active:prefs.language}
      function reviewRules(){return typeof prefs.reviewRules==='string'?prefs.reviewRules:''}
      function reviewExclude(){const value=typeof prefs.excludePatterns==='string'?prefs.excludePatterns:'';return value?{excludePatterns:value}:{}}
      function reviewGroupFor(path,stagedFirst){
        const current=stateRef.current.data
        if(!current)return ''
        const order=stagedFirst?['staged','modified','conflict','untracked']:['modified','conflict','staged','untracked']
        return order.find(group=>(current[group]||[]).some(file=>file.path===path))||''
      }
      function selectionAllowed(detail,current){
        if(!detail||!current||detail.action!=='diff'||detail.ignoreWhitespace)return false
        return detail.staged?(current.staged||[]).some(file=>file.path===detail.path):(current.modified||[]).some(file=>file.path===detail.path)
      }
      function openCodeReview(){
        const current=stateRef.current, currentData=current.data
        if(!currentData||currentData.empty||current.busy||(!currentData.staged?.length&&!currentData.modified?.length))return
        remember()
        set({ask:{action:'codeReview',reviewRequest:{action:'codeReview',snapshot:currentData.snapshot,language:reviewLanguage(),rules:reviewRules(),...reviewExclude()}},typed:'',notice:'',error:''})
      }
      function openConflictHelp(path){
        const current=stateRef.current, currentData=current.data
        if(!currentData||!path||current.busy)return
        remember()
        set({ask:{action:'conflictHelp',reviewRequest:{action:'conflictHelp',snapshot:currentData.snapshot,path,language:reviewLanguage(),...reviewExclude()}},typed:'',notice:'',error:''})
      }
      function openConflictAsk(path){
        const current=stateRef.current, currentData=current.data
        if(!currentData||!path||current.busy)return
        remember()
        set({ask:{action:'reviewSend',reviewMeta:{mode:'conflict'},reviewRequest:{action:'reviewSend',snapshot:currentData.snapshot,path,mode:'conflict',...reviewExclude()}},typed:'',notice:'',error:''})
      }
      function openSelectionConfirm(){
        const current=stateRef.current, detail=current.detail, currentData=current.data, selection=current.selection||{}
        const side=selection.side==='old'?'old':'new'
        const start=Number(selection.start),end=Number(selection.end)
        if(!Number.isInteger(start)||!Number.isInteger(end)||start<1||end<1){set({error:t('selectionInvalid'),notice:''});return}
        if(!detail||!currentData||!selectionAllowed(detail,currentData)){set({error:t('selectionUnsupported'),notice:''});return}
        if(detail.snapshot!==currentData.snapshot){set({error:t('aiReviewStaleHint'),notice:''});return}
        const line=Math.min(start,end),endLine=Math.max(start,end)
        const parsed=detail.hunks||parsePatch(detail.text||'')
        const lines=selectLines(parsed,side,line,endLine)
        if(!lines){set({error:t('selectionMissing'),notice:''});return}
        if(!lines.length){set({error:t('selectionEmpty'),notice:''});return}
        const value=lines.join('\n')
        if(lines.length>30||value.length>6000){set({error:t('selectionLimit'),notice:''});return}
        remember()
        set({ask:{action:'reviewSend',reviewMeta:{mode:'selection',value,side,line,endLine,staged:!!detail.staged,path:detail.path},reviewRequest:{action:'reviewSend',snapshot:detail.snapshot,path:detail.path,side,line,endLine,staged:!!detail.staged,mode:'selection',value,...reviewExclude()}},typed:'',notice:'',error:''})
      }
      function openFixConfirm(finding,index){
        return task(async()=>{
          const current=stateRef.current, review=current.review, currentData=current.data
          if(!review||!currentData||review.snapshot!==currentData.snapshot)throw Error(t('aiReviewStaleHint'))
          const group=review.staged?'staged':'modified'
          if(!(currentData[group]||[]).some(file=>file.path===finding.path))throw Error(t('fixSourceMismatch'))
          if(current.detail?.ignoreWhitespace&&current.detail.path===finding.path)throw Error(t('selectionUnsupported'))
          const staged=group==='staged'
          let text, parsed
          const detail=current.detail
          if(detail&&detail.action==='diff'&&detail.path===finding.path&&!!detail.staged===staged&&!detail.ignoreWhitespace&&detail.snapshot===review.snapshot){
            text=detail.text
            parsed=detail.hunks||parsePatch(text)
          }else{
            text=await call({action:'diff',path:finding.path,staged})
            parsed=parsePatch(text)
          }
          if(parsed.tooLarge)throw Error(t('diffTooLarge'))
          const lines=selectLines(parsed,finding.side,finding.line,finding.line)
          if(!lines||!lines.length)throw Error(t('fixLineMissing'))
          const value=lines[0]
          if(value.length>6000)throw Error(t('selectionLimit'))
          remember()
          set({ask:{action:'reviewSend',reviewMeta:{mode:'fix',finding,index,value},reviewRequest:{action:'reviewSend',snapshot:review.snapshot,path:finding.path,side:finding.side,line:finding.line,endLine:finding.line,staged,mode:'fix',body:finding.body,name:finding.title,value,...reviewExclude()}},typed:'',notice:'',error:''})
        })
      }
      async function submitReview(request){
        const req=request.reviewRequest
        if(!req||typeof req!=='object')throw Error(t('aiChanged'))
        if(req.action==='codeReview'){
          const result=await call(req)
          const findings=Array.isArray(result?.findings)?result.findings.map(finding=>{
            if(!finding||typeof finding.path!=='string'||!finding.path)return null
            const line=Number(finding.line)
            if(!Number.isInteger(line)||line<1||(finding.side!=='old'&&finding.side!=='new'))return null
            const severity=['info','warning','error'].includes(finding.severity)?finding.severity:'info'
            return {path:finding.path,line,side:finding.side,severity,title:String(finding.title??''),body:String(finding.body??'')}
          }).filter(Boolean):[]
          const staged=typeof result?.staged==='boolean'?result.staged:(stateRef.current.data?.staged?.length>0)
          set({review:{snapshot:req.snapshot,staged,summary:String(result?.summary??''),findings},findingFocus:null,ask:null,notice:t('aiReviewDone'),error:''})
          return
        }
        if(req.action==='reviewSend'){
          const result=await call(req)
          if(result?.sent!==true)throw Error(t('reviewSendFailed'))
          const patch={ask:null,notice:t('reviewSent'),error:''}
          if(req.mode==='selection')patch.selection={side:'new',start:'',end:'',open:false}
          set(patch)
          return
        }
        if(req.action==='conflictHelp'){
          const result=await call(req)
          set({conflictHelp:{snapshot:req.snapshot,path:req.path,summary:String(result?.summary??''),suggestion:String(result?.suggestion??'')},ask:null,notice:'',error:''})
          return
        }
      }
      function locateFinding(finding,index){
        const current=stateRef.current, review=current.review, currentData=current.data
        if(!review||!currentData||review.snapshot!==currentData.snapshot)return
        const group=reviewGroupFor(finding.path,!!review.staged)
        if(!group)return
        set({findingFocus:{index,path:finding.path,side:finding.side,line:finding.line}})
        load('status',{action:'diff',path:finding.path,staged:group==='staged'})
      }
      function load(tab=s.tab,request){return task(async()=>{
        if(!request)return refresh(tab)
        if(['wtCreate','wtSwitch','wtRemove','wtTransfer'].includes(request.action))return submitWorktree(request)
        if(['codeReview','reviewSend','conflictHelp'].includes(request.action))return submitReview(request)
        const {header:ignoredPreviewHeader,rows:ignoredPreviewRows,...wireRequest}=request
        const {action,value,path}=request
        if(action==='diff'||action==='show'||action==='branchDiff'){
          if(request.ignoreWhitespace===undefined&&prefs.ignoreWhitespace)request={...request,ignoreWhitespace:true}
          const files=action==='show'?s.commit.files:action==='branchDiff'?(s.compare?.files||[]):request.staged?data.staged:data.modified
          const entry=action==='diff'?(request.staged?data.staged:data.modified).find(f=>f.path===path):action==='branchDiff'?files.find(f=>f.path===path):null
          const text=await call(request)
          const parsed=parsePatch(text)
          hunkRefs.current=[]
          set({detail:null})
          return set({changeIndex:0,fileHistory:null,commentDraft:null,selection:{side:'new',start:'',end:'',open:false},detail:{title:path||value,text,path,value:action==='branchDiff'?request.value:value,staged:!!request.staged,canEdit:action!=='branchDiff'&&path&&!files.some(f=>f.path===path&&f.code==='D'),action,ignoreWhitespace:request.ignoreWhitespace===true,code:entry?.code||null,patchable:action==='diff'&&entry?.code==='M'&&!request.ignoreWhitespace&&!parsed.tooLarge,snapshot:data?.snapshot,hunks:parsed}})
        }
        if(action==='commitInfo')return selectHistoryCommit(value)
        if(action==='lastTurnDiff'){
          set({aiDetail:null})
          const result=await call(request)
          return set({aiDetail:{...result,path:request.path,offset:request.offset}})
        }
        const currentPrefs=preferences.get(), options=aiOptions(action,currentPrefs)
        if(options&&(!currentPrefs[action]||['language','prompt','template','excludePatterns','conventional','stagedOnly','staged'].some(k=>options[k]!==request[k])))throw Error(t('aiChanged'))
        if(action!=='checkDivergence')set({ask:null})
        let result
        let targetRemote=request.remote
        if(!targetRemote&&data&&action==='fetch'&&data.remotes.length===1)targetRemote=data.remotes[0]
        if(!targetRemote&&data&&action==='pull'&&data.upstream)targetRemote=[...data.remotes].sort((a,b)=>b.length-a.length).find(name=>data.upstream.startsWith(name+'/'))
        let accountUsername
        if(['push','commitPush','pushTag','fetch','pull','checkDivergence','rebasePush'].includes(action)&&targetRemote&&data?.root){
          const accounts=reloadLocalAccounts(data.root)
          accountUsername=accountForRemote(targetRemote,accounts)?.username
        }
        const payload=accountUsername?{...wireRequest,username:accountUsername}:wireRequest
        try{result=await call({...payload,snapshot:data?.snapshot})}catch(e){
          if(data&&!data.empty&&!s.page&&!['draft','prCreate','prDraft','ciAnalyze'].includes(action)){
            try{await refresh('status')}catch{set({...closed,data:null})}
          }
          if(action==='commitPush'&&e.message.includes('本地提交已成功'))set({msg:'',amending:false})
          if(['push','commitPush'].includes(action)&&targetRemote&&/non-fast-forward|fetch first/i.test(e.message)){
            set({rejectedPush:{root:data.root,branch:data.branch,remote:targetRemote}})
            throw Error(targetRemote+'/'+data.branch+' · '+t('rejectedHint')+'\n'+e.message)
          }
          throw e
        }
        if(action==='checkDivergence'){
          return set({ask:{action:'rebasePush',remote:targetRemote,hash:result.hash},divergence:result,typed:''})
        }
        if(action==='prDraft'){
          set({prTitleText:result.title,prBody:result.body,ask:null,notice:t('prDraftGenerated'),error:''})
          return
        }
        if(action==='ciAnalyze'){
          set({prAnalysis:result,ask:null,notice:'',error:''})
          return
        }
        if(action==='prCreate'){
          set({prResult:result,prTitleText:'',prBody:'',prBaseManual:null,prDraftManual:null,ask:null,notice:t('prCreated'),error:''})
          await refresh(tab)
          return
        }
        set({notice:t(action==='stageHunk'&&request.staged?'unstageHunk':action)+' · '+t('done')})
        if(action==='remoteSave'){
          set({remote:null,remoteUrl:'',newRemoteName:'',newRemoteUrl:'',notice:t('savedRemote')})
          const next=await call({action:'status'})
          set({data:next})
          reportChangedCount(next,sessionId)
          set({remoteList:await call({action:'remoteList'})})
          return
        }
        if(action==='remoteRemove'){
          const next=await call({action:'status'})
          const remoteAccounts={...s.remoteAccounts};delete remoteAccounts[value]
          if(data?.root)writeJSON(remoteAccountsKey(data.root),remoteAccounts)
          set({data:next,remote:null,remoteUrl:'',remoteAccounts,notice:t('remoteRemoved')})
          reportChangedCount(next,sessionId)
          set({remoteList:await call({action:'remoteList'})})
          return
        }
        if(action==='init'){
          const profile=defaultProfile()
          const current=await call({action:'status'})
          if(profile&&!current.empty)await call({action:'identitySave',name:profile.username,email:profile.email,snapshot:current.snapshot})
        }
        if(action==='draft')return set({msg:result})
        if(action==='edit')return
        if(action==='identitySave')return credentials(true)
        if(action==='clone'){
          const info=await call({action:'repositories'})
          await refresh('status',result,info.workspace);set({...info,notice:t('clone')+' · '+t('done')});return
        }
        if(['commit','amend','undoCommit','commitPush'].includes(action))set({msg:'',amending:false})
        if(['create','tag','rename'].includes(action))set({name:''})
        if(action==='stash')set({note:'',include:prefs.includeUntracked})
        set(closed)
        await refresh(tab)
      })}
      const openFileHistory=path=>task(async()=>{
        if(s.fileHistory?.path===path){set({fileHistory:null});return}
        set({fileHistory:{path,rows:null,error:''}})
        try{const rows=await call({action:'fileHistory',path});set({fileHistory:{path,rows,error:''}})}
        catch(e){set({fileHistory:{path,rows:[],error:e.message}})}
      })
      const btn=(text,onClick,disabled=false,cls='',title=text)=>h('button',{type:'button',title,disabled:busy||disabled,onClick,className:cls},text)
      const row=(...children)=>h('div',{className:'row'},...children)
      const grow=text=>h('strong',{className:'grow clip',title:text},text)
      const input=(field,label)=>h('input',{value:s[field],placeholder:t(label),'aria-label':t(label),disabled:busy,onChange:e=>{
        const value=e.target.value
        const hide=field==='filter'&&s.detail?.path&&!s.detail.path.toLowerCase().includes(value.toLowerCase())
        set({[field]:value,...(hide?{detail:null}:{})})
      }})
      function aiOptions(action,p){
        if(!['draft','prDraft','ciAnalyze'].includes(action))return null
        const language=p.language==='auto'?ctx.locale.getLocale().active:p.language
        const prompt=p[action+'Prompt']
        const template=action==='draft'?p.commitTemplate:action==='prDraft'?p.prTemplate:''
        return {language,...(prompt?{prompt}:{}),...(template?{template}:{}),
          ...(action!=='ciAnalyze'&&p.excludePatterns?{excludePatterns:p.excludePatterns}:{}),
          ...(action==='draft'?{conventional:p.conventional,stagedOnly:p.draftSource==='staged',staged:!!data.staged.length}:{})}
      }
      function ask(action,value,extra={}) {
        remember()
        set({ask:{action,value,...extra,...aiOptions(action,prefs)},typed:'',notice:'',error:''})
      }
      function menu(item){remember();set({menu:item,error:'',notice:'',name:''})}
      const copyValue=(text,label='copy')=>task(async()=>{await navigator.clipboard.writeText(text);set({notice:t(label)+' ✓'})})
      const copy=(text,label='copy')=>btn(t(label),()=>copyValue(text,label))
      const check=(key,fn,checked)=>h('label',null,h('input',{type:'checkbox',checked,disabled:busy,onChange:e=>fn(e.target.checked)}),t(key))
      function picker(){
        return h(R.Fragment,null,h('strong',null,t('repositories')),h('p',{className:'mono'},s.workspace),
          ...Array.from(new Set(['.',...s.repos])).map(repo=>h('div',{className:'row list',key:repo},btn((s.repo===repo?'✓ ':'')+(repo==='.'?t('root'):repo),()=>task(()=>refresh('status',repo)),false,'item grow'))),
          h('section',null,input('relative','relative'),btn(t('open'),()=>task(()=>refresh('status',s.relative.trim())),!s.relative.trim())),
          h('section',null,h('strong',null,t('clone')),h('p',{className:'sub'},t('invalidURL')),input('url','url'),input('dest','dest'),btn(t('clone'),()=>{
            const url=s.url.trim()
            if(!/^https:\/\/[^/@?#\s]+(?:\/[^?#\s]*)?$/i.test(url))return set({error:t('invalidURL')})
            ask('clone',url,{name:s.dest.trim()})
          },!s.url.trim(),'active')))
      }
      function remoteEditor(){
        const info=s.remote
        if(!info)return null
        const address=s.remoteUrl.trim()
        function reviewAddress(){
          if(!/^(?:(?:https:\/\/|ssh:\/\/(?:git@)?)[a-z0-9.-]+(?::\d+)?\/|git@[a-z0-9.-]+:)[\p{L}\p{N}._~\/-]+$/iu.test(address)){
            set({error:t('remoteHelp'),notice:''});return
          }
          ask('remoteSave',address,{name:info.remote,mode:info.pushOnly?'pushOnly':'both'})
        }
        return h('section',null,row(h('strong',null,t('remoteAddress')),h('code',{className:'box'},info.remote)),
          info.multiple?h('p',{className:'bad'},t('remoteMany')):h(R.Fragment,null,
            h('p',{className:'sub'},t(info.pushOnly?'remoteOnly':'remoteBoth')),
            info.exists&&!info.address&&h('p',{className:'sub'},t('remoteHidden')),
            h('input',{type:'text',value:s.remoteUrl,disabled:busy,autoComplete:'off',spellCheck:false,'aria-label':t('remoteAddress'),placeholder:'https://github.com/owner/repo.git',onChange:e=>set({remoteUrl:e.target.value,error:'',notice:''})}),
            h('div',{className:'sub'},t('remoteHelp')),
            btn(t('remoteSave'),reviewAddress,!address||address===info.address||info.multiple,'active')))
      }
      function editRemote(item){
        set({remote:{remote:item.name,ref:data.upstream||item.name+'/'+data.branch,exists:true,address:item.address,pushOnly:item.pushOnly,multiple:item.multiple},remoteUrl:item.address,error:'',notice:''})
      }
      function addRemoteReview(){
        const name=s.newRemoteName.trim(),address=s.newRemoteUrl.trim()
        if(!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(name)){set({error:t('remoteNameInvalid'),notice:''});return}
        if(s.remoteList.some(item=>item.name===name)){set({error:t('remoteExists'),notice:''});return}
        if(!/^(?:(?:https:\/\/|ssh:\/\/(?:git@)?)[a-z0-9.-]+(?::\d+)?\/|git@[a-z0-9.-]+:)[\p{L}\p{N}._~\/-]+$/iu.test(address)){set({error:t('remoteHelp'),notice:''});return}
        set({remote:{remote:name,ref:'refs/heads/'+data.branch,exists:false,address:'',pushOnly:false,multiple:false},remoteUrl:address})
        ask('remoteSave',address,{name,mode:'add'})
      }
      function remoteManager(){
        if(!data||data.empty)return null
        return h('section',null,h('strong',null,t('remoteManage')),
          remoteEditor(),
          !s.remoteList.length&&h('p',{className:'sub'},t('remoteListEmpty')),
          s.remoteList.map(item=>h('div',{key:item.name,className:'remoteItem'},
            h('div',{className:'row'},h('strong',null,item.name),h('span',{className:'sub'},t(item.provider||'custom')),btn(t('editRemote'),()=>editRemote(item)),btn(t('removeRemote'),()=>ask('remoteRemove',item.name),false,'bad')),
            h('div',{className:'mono'},item.address||t('remoteHidden')),
            item.pushOnly&&h('div',{className:'mono sub'},'push → '+(item.pushAddress||t('remoteHidden'))),
            h('div',{className:'row'},h('small',null,t('bindAccount')),h('select',{value:s.remoteAccounts[item.name]||'',disabled:busy,'aria-label':t('bindAccount')+' · '+item.name,onChange:e=>bindProfile(item.name,e.target.value)},h('option',{value:''},t('noBoundAccount')),...s.profiles.map(profile=>h('option',{key:profile.id,value:profile.id},profile.username+' · '+t(profile.provider)))))
          )),
          h('strong',null,t('addRemote')),
          h('div',{className:'row'},input('newRemoteName','remoteName'),input('newRemoteUrl','newRemoteUrl')),
          btn(t('addRemote'),addRemoteReview,!s.newRemoteName.trim()||!s.newRemoteUrl.trim(),'active'))
      }
      function profile(){return h(R.Fragment,null,h('strong',null,t('remoteManage')),remoteManager())}
      function changes(k,files){
        const staged=k==='staged',action=staged?'unstage':'stage'
        const render=(f,label=f.path)=>h('div',{key:f.path,className:'row list'+(s.detail?.path===f.path&&s.detail.staged===staged?' selected':'')},h('code',{className:staged?'ok':k==='conflict'||f.code==='D'?'bad':'accent'},f.code),
          btn(label,()=>load(s.tab,{action:'diff',path:f.path,staged}),false,'grow item',f.path),
          btn('···',()=>menu({k,...f}),false,'',t('actions')+' · '+f.path),
          btn(staged?'−':'＋',()=>k==='conflict'?ask(action,undefined,{path:f.path}):load(s.tab,{action,path:f.path}),false,'',t(action)+' · '+f.path))
        if(treeMode){
          const tree=buildFileTree(files,s.limit)
          const dirRows=(node,base='')=>{
            const output=[]
            for(const [name,child] of node.dirs){
              const dirPath=base?base+'/'+name:name,disabled=!!s.filter||!!s.group||!!data.conflict.length||k==='conflict'||child.count>500
              output.push(
                h('details',{key:dirPath,open:!!s.filter||prefs.treeDepth<0||dirPath.split('/').length<=prefs.treeDepth,className:base?'nested':''},
                  h('summary',null,
                    h('span',{className:'grow'},name+'/',h('small',{className:'sub'},' · '+child.count)),
                    row(
                      child.count>500&&h('small',{className:'sub'},t('treeLimit')),
                      btn(staged?'−':'＋',e=>{
                        e.preventDefault();e.stopPropagation()
                        load(s.tab,{action:staged?'unstage':'stage',path:dirPath})
                      },disabled,'',t(staged?'unstageDir':'stageDir')+' · '+dirPath),
                    ),
                  ),
                  dirRows(child,dirPath),
                ),
              )
            }
            for(const file of node.files)output.push(render(file,file.name))
            return output
          }
          return h('details',{key:k,open:true,className:'statusSection'},h('summary',{className:k==='conflict'?'bad':''},t(k)+' · '+files.length),
            ...dirRows(tree),files.length>s.limit&&btn(t('more'),()=>set({limit:s.limit+100})))
        }
        const groups=new Map()
        for(const f of files){
          const folder=k==='untracked'&&f.path.includes('/')?f.path.split('/')[0]+'/':''
          if(!groups.has(folder))groups.set(folder,[])
          groups.get(folder).push(f)
        }
        return h('details',{key:k,open:true,className:'statusSection'},h('summary',{className:k==='conflict'?'bad':''},t(k)+' · '+files.length),
          ...Array.from(groups,([folder,list])=>{
            const slice=list.slice(0,s.limit).map(f=>render(f))
            if(list.length>s.limit)slice.push(btn(t('more'),()=>set({limit:s.limit+100})))
            return folder?h('details',{className:'nested',key:folder},h('summary',null,folder+' · '+list.length),slice):slice
          }))
      }
      function status() {
        if(data.empty) return h('section',null,h('p',null,t('empty')),row(btn(t('repositories')+' · '+s.repos.length+' / '+t('clone'),()=>set({page:'repositories'}),false,'active'),btn(t('init'),()=>ask('init'))),...s.repos.map(repo=>btn(repo,()=>task(()=>refresh('status',repo)))))
        const blocked=!!data.conflict.length, offline=!data.remotes.length
        const reviewable=!!(data.staged.length||data.modified.length)
        const pathFilter=s.filter.toLowerCase(),filtered=!!(s.filter||s.group)
        const keys=['conflict','staged','modified','untracked'].filter(k=>data[k].length)
        const visibleGroups=keys.filter(k=>!s.group||s.group===k).map(k=>[k,data[k].filter(f=>f.path.toLowerCase().includes(pathFilter))])
        const chip=k=>h('button',{key:k,type:'button',disabled:busy,'aria-pressed':s.group===k,
          onClick:()=>set({group:s.group===k?'':k,detail:null,fileHistory:null,limit:100})},
          k&&h('strong',null,data[k].length),t(!k?'allFiles':k==='conflict'?'conflictShort':k))
        const syncState=data.branch==='(detached)'?t('detachedSync'):!data.upstream?(offline?t('noRemote'):t('noUpstream')):data.ahead&&data.behind?t('syncDiverged',{ahead:data.ahead,behind:data.behind}):data.ahead?t('syncAhead',{count:data.ahead}):data.behind?t('syncBehind',{count:data.behind}):t('syncCurrent')
        const preferPush=prefs.commitAction==='commitPush'&&!offline&&data.branch!=='(detached)'&&!data.merging&&!s.amending
        const sync=h('div',{className:'syncStats'},data.upstream&&h('span',null,data.upstream),syncState)
        return h(R.Fragment,null,
          h('div',{className:'statusPage'},
          h('section',{className:'statusOverview'},row(h(GitIcon,{size:18}),h('h2',null,data.branch),sync),
            h('div',{className:'statusActions'},btn(t('aiReview'),openCodeReview,!reviewable,'active',reviewable?t('aiReview'):t('aiReviewNone')),btn(t('fetch'),()=>ask('fetch'),offline),
              btn(t('pull'),()=>ask('pull'),offline||!data.upstream,data.behind&&!data.ahead&&!offline?'push':''),
              btn(t('push'),()=>task(pushReview),offline||s.amending||data.head==='(initial)'||data.branch==='(detached)',!offline&&data.ahead&&!data.behind?'push':''),offline&&btn(t('configure'),()=>task(credentials),false,'push'))),
          data.merging&&h('section',null,grow(t(blocked?'merging':'pending')),btn(t('abortMerge'),()=>ask('abortMerge'),false,'bad')),
          changed&&h('div',{className:'row toolbar'},h('div',{className:'changeSummary',role:'group','aria-label':t('changes')},chip(''),keys.map(chip)),
            row(btn(t('stageAll'),()=>ask('stage'),blocked||!(data.modified.length+data.untracked.length)||filtered),btn(t('unstageAll'),()=>ask('unstage'),blocked||!data.staged.length||filtered),data.modified.length>0&&btn(t('revertAll'),()=>ask('revertAll'),blocked||filtered,'bad'),
              btn(t('prepareCommit')+' · '+data.staged.length,()=>{const panel=composer.current;panel.open=true;panel.scrollIntoView({block:'nearest'});panel.querySelector?.('textarea')?.focus()},false,'active'))),
          !changed&&!data.merging&&h('section',{className:'statusEmpty'},h('strong',{className:'ok'},'✓ '+t('clean')),h('p',null,t('cleanHint')),btn(t('history'),()=>load('history'))),
          reviewPanel(),
          changed&&h('div',{className:'split'},h('div',{className:'files'},h('div',{className:'row fileTools'},input('filter','filter'),btn(t('tree'),()=>setTreeMode(true),false,treeMode?'active':''),btn(t('flat'),()=>setTreeMode(false),false,!treeMode?'active':'')),filtered&&row(h('small',null,t('filtered')),btn(t('resetFilters'),()=>set({filter:'',group:''}))),
              visibleGroups.map(([k,files])=>files.length?changes(k,files):null),!visibleGroups.some(([,files])=>files.length)&&h('p',null,t('none'))),preview()),
          (changed||data.merging||data.lastMessage||s.msg.trim())&&h('details',{ref:composer,className:'composer',open:!!changed||data.merging||s.amending||!!s.msg.trim()},
            h('summary',null,data.merging?t('mergeCommit'):s.amending?t('amend'):!changed&&!s.msg.trim()?t('lastCommitTools'):t('prepareCommit')+' · '+data.branch),h('section',{className:'composerBody'},
            h('div',{className:'commitPanel'},
              (changed||data.merging||s.amending)&&h('div',{className:'commitTargets'},h('h3',null,t(s.amending||data.merging||blocked||!data.staged.length?'staged':'commitTarget')+' · '+data.staged.length),
                s.amending&&h('p',{className:'commitTargetEmpty'},t(data.staged.length?'amendTargetHint':'amendOnly')),
                data.staged.length?h('div',{className:'commitTargetList',tabIndex:0},data.staged.map(file=>h('div',{key:file.path,className:'commitTarget'},h('code',null,file.code),file.path))):!s.amending&&!data.merging&&!blocked&&h('p',{className:'commitTargetEmpty'},t('commitTargetEmpty'))),
              (changed||data.merging||s.amending)&&h('div',{className:'commitDraft'},h('label',null,t('commitMessageLabel'),h('textarea',{rows:3,disabled:busy,placeholder:t(data.merging?'mergeCommit':s.amending?'amend':'message'),'aria-label':t('commitMessageLabel'),value:s.msg,onChange:e=>set({msg:e.target.value})})),
                row(...['feat','fix','docs','refactor','chore'].map(p=>btn(p,()=>set({msg:p+': '+s.msg.replace(/^(feat|fix|docs|refactor|chore): /,'')}))),prefs.commitTemplate&&!s.amending&&!data.merging&&btn(t('useTemplate'),()=>set({msg:prefs.commitTemplate}),!!s.msg,'',!!s.msg?t('templateNeedsEmpty'):t('useTemplate')),btn(t('draft'),()=>{
                  if(!prefs.draft)return
                  if(!availableDraft())return set({error:t('noDraftDiff'),notice:''})
                  ask('draft')
                },!prefs.draft||blocked||!availableDraft()||s.amending&&!data.staged.length,'active',!prefs.draft?t('aiOff'):t('draft'))),
                prefs.draft&&!blocked&&h('small',{className:'commitHint'},t(!data.staged.length&&prefs.draftSource==='staged'?'onlyStagedHint':s.amending&&!data.staged.length?'amendNoDraft':!availableDraft()?'noDraftDiff':data.staged.length?'draftHint':'unstagedDraftNote')))),
            changed&&blocked&&h('small',{className:'commitHint bad'},t('commitBlockedConflict')),
            data.merging&&!blocked&&h('small',{className:'commitHint'},t('commitBlockedMerge')),
            changed&&!blocked&&!data.staged.length&&!data.merging&&!s.amending&&h('small',{className:'commitHint'},t('commitBlockedStage')),
            filtered&&data.staged.length>0&&h('small',{className:'commitHint'},t('commitBlockedFilter')),
            !s.msg.trim()&&(data.staged.length>0||data.merging||s.amending)&&h('small',{className:'commitHint'},t('commitBlockedMessage')),
            s.amending&&h('small',{className:'commitHint bad'},t('amendMode')),
            !s.amending&&!data.merging&&(offline||data.branch==='(detached)')&&h('small',{className:'commitHint'},t(data.branch==='(detached)'?'detachedSync':'noRemote')),
            (changed||data.merging||s.amending)&&h('div',{className:'commitFooter'},
              btn(t(data.merging?'mergeCommit':s.amending?'amend':'commit')+(data.merging||s.amending?'':' · '+data.staged.length),()=>ask(s.amending?'amend':'commit',s.msg),blocked||!s.msg.trim()||(!data.staged.length&&!s.amending&&!data.merging),preferPush?'':'submit'),
              btn(t('commitPush'),()=>task(commitPushReview),offline||data.branch==='(detached)'||blocked||data.merging||!s.msg.trim()||!data.staged.length||s.amending,preferPush?'submit':'')),
            data.lastMessage&&!data.merging&&h('div',{className:'row commitHistoryActions'},
              check('amend',v=>set({amending:v,msg:v?s.msg||data.lastMessage:s.msg===data.lastMessage?'':s.msg}),s.amending),
              !data.parent&&h('small',null,t('undoRoot')),
              btn(t('undoCommit'),()=>ask('undoCommit'),!data.parent||blocked||s.amending,'bad',data.parent?t('undoCommit'):t('undoRoot')))))))
      }
      function choosePushRemote(name){
        const item=s.remoteList.find(remote=>remote.name===name)
        set({ask:{...s.ask,remote:name},remote:{remote:name,ref:(s.ask.action==='pushTag'?'refs/tags/'+s.ask.value:'refs/heads/'+data.branch),address:item?.pushAddress||item?.address||''}})
      }
      function pushTagReview(tag){return task(async()=>{
        const list=await call({action:'remoteList'})
        set({remoteList:list})
        if(!list.length){set({error:t('noRemoteConfigured')});return}
        const info=preferredRemote(list)||list.find(remote=>remote.name==='origin')||list[0]
        remember()
        set({ask:{action:'pushTag',value:tag,remote:info.name},typed:'',notice:'',error:'',remote:{remote:info.name,ref:'refs/tags/'+tag,address:info.pushAddress||info.address||''}})
      })}
      function actions(){
        const {k,path,code,value}=s.menu||{k:'stashBox'}
        if(k==='stashBox')return h(R.Fragment,null,h('strong',null,t(k)),h('section',null,input('note','stashNote'),check('include',v=>set({include:v}),s.include),
          btn(t('saveStash'),()=>ask('stash',s.note,{includeUntracked:s.include}),data.merging||!!data.conflict.length||!(data.modified.length||data.staged.length||s.include&&data.untracked.length),'active')),
          data.stashes.map(x=>h('section',{key:x},h('div',{className:'mono'},x),row(...['apply','pop','drop'].map(a=>btn(t(a),()=>ask(a,x.split(' ')[0]),false,a==='drop'?'bad':''))))),
          !!data.stashes.length&&btn(t('clear'),()=>ask('clear'),false,'bad'))
        if(path){
          const untracked=k==='untracked'
          return h('section',null,h('strong',null,t(k)),h('div',{className:'mono'},path),row(copy(path),code!=='D'&&btn(t('edit'),()=>load(s.tab,{action:'edit',path}))),
            untracked?row(...['file','extension','directory'].map(mode=>btn(t(mode),()=>ask('ignore',undefined,{path,mode}),mode==='directory'?!path.includes('/'):mode==='extension'?!/\.[^./]+$/.test(path):false)),btn(t('deleteUntracked'),()=>ask('deleteUntracked',undefined,{path}),false,'bad')):
            k==='staged'&&code==='A'?btn(t('keepFile'),()=>ask('unstage',undefined,{path})):
            k!=='conflict'&&btn(t(code==='D'?'restore':'revert'),()=>ask(code==='D'?'restore':'revert',undefined,{path,staged:k==='staged'}),false,'bad'))
        }
        const local=k==='heads',tag=k==='tags',active=local&&value===data.branch,ambiguous=k==='remotes'&&s.rows.includes('refs/heads/'+value)
        const remove=tag?'deleteTag':local?'deleteBranch':'deleteRemote'
        return h('section',null,h('strong',null,t(k)),h('div',{className:'mono'},value),
          !active&&row(btn(t('switch'),()=>ask('switch',value,tag?{mode:'tag'}:{}),ambiguous,'active'),!tag&&['ff-only','normal','no-ff'].map(mode=>btn(t(mode==='ff-only'?'merge':mode),()=>ask('merge',value,{mode}),ambiguous,mode===prefs.mergeMode?'active':''))),
          local&&row(input('name','name'),btn(t('rename'),()=>ask('rename',value,{path:s.name.trim()}),!s.name.trim())),
          tag&&btn(t('pushTag'),()=>pushTagReview(value),!data.remotes.length,'active',!data.remotes.length?t('noRemoteConfigured'):t('pushTag')),
          !active&&btn(t(remove),()=>ask(remove,value),false,'bad'))
      }
      function branches() {
        return h(R.Fragment,null,input('name','name'),h('section',null,row(...['create','stay','tag'].map(k=>btn(t(k),()=>k==='stay'?ask('create',s.name.trim(),{mode:'stay'}):ask(k,s.name.trim()),!s.name.trim())))),
          ...['heads','remotes','tags'].map(k=>{
            const prefix=`refs/${k}/`, names=s.rows.filter(x=>x.startsWith(prefix)&&!x.endsWith('/HEAD')).map(x=>x.slice(prefix.length))
            return h('details',{key:k,open:true},h('summary',null,t(k)+' · '+names.length),names.map(x=>{
              const active=k==='heads'&&x===data.branch
              return h('div',{key:x,className:'row list'},btn((active?'✓ ':'')+x,()=>menu({k,value:x}),false,'grow item'),btn('···',()=>menu({k,value:x}),false,'',t('actions')))
            }))
          }))
      }
      function chooseCompare(base){
        return task(async()=>{
          if(!base){set({base:'',compare:null,detail:null,notice:'',error:''});return}
          const summary=await call({action:'branchDiff',value:base})
          set({base,compare:summary,detail:null,notice:'',error:''})
        })
      }
      function history() {
        const query=s.query.trim().toLowerCase(),locale=ctx.locale.getLocale().active
        const rows=layout.graph.filter(({record:r})=>!query||[r.hash,r.subject,r.author,...r.labels].some(v=>v.toLowerCase().includes(query)))
        const selected=s.commit
        const selectedVisible=!!selected&&rows.some(item=>item.record.hash===selected.hash)
        const more=()=>task(async()=>{
          const page=await call({action:'history',mode:'graph',offset:s.rows.length-1,limit:prefs.historyLimit+1})
          if(page.rows[0]?.hash!==s.rows.at(-1).hash)throw Error(t('historyChanged'))
          set({rows:s.rows.concat(page.rows.slice(1)),more:page.more})
        })
        return h(R.Fragment,null,h('style',null,logCss),
          h('div',{className:'logTools'},input('query','search'),h('div',{className:'viewSwitch'},...['graph','compact'].map((k,i)=>h('button',{key:k,type:'button','aria-pressed':showGraph===(i===0),onClick:()=>setShowGraph(i===0)},t(k))))),
          h('div',{className:'logHead'},t('records')+' ('+rows.length+(s.more?'+':'')+')'),
          selected&&h('button',{type:'button',className:'historyMobileLink',onClick:()=>historyDetail.current?.scrollIntoView?.({block:'start'})},t('viewCommitDetails')+' ↓ · '+t('viewingCommit')+' '+selected.hash.slice(0,7)),
          h('div',{className:'historyWorkspace'},h('div',{className:'logGrid',ref:historyList,style:{'--row-min':showGraph&&layout.width>8?(layout.width*14+230)+'px':'0px'}},rows.map(item=>{
            const r=item.record,merge=r.parents.length>1
            const date=new Date(r.time),valid=Number.isFinite(date.getTime())
            const labels=r.labels.filter(label=>label!=='grafted'&&!label.endsWith('/HEAD')).sort((a,b)=>Number(b===data.branch)-Number(a===data.branch))
            return h('button',{key:r.hash,'data-hash':r.hash,className:'logRow'+(showGraph?'':' plain')+(s.commit?.hash===r.hash?' selected':''),type:'button',disabled:busy,'aria-current':s.commit?.hash===r.hash?'true':undefined,'aria-controls':'branchlight-commit-detail',style:{'--ink':ink(item.column)},onClick:()=>selectHistoryCommit(r.hash)},
              showGraph&&h(Lane,{item,width:layout.width,filtered:!!query}),
              h('span',{className:'entry'},labels.length>0&&h('span',{className:'refs'},labels.map((label,i)=>h('span',{key:i,className:'ref'+(r.hash===data.head&&label===data.branch?' current':'')},h(GitIcon,{size:13}),label))),
                h('span',{className:'chev','aria-hidden':true},'›'),h('span',{className:'subject'},r.subject||t('emptySubject')),
                h('span',{className:'meta'},h('code',null,r.hash.slice(0,7)),h('span',null,r.author),merge&&h('span',{className:'sub'},t('mergeNode')),valid?h('time',{dateTime:date.toISOString(),title:date.toLocaleString(locale)},relativeTime(r.time,locale)):'—')))
          }),!busy&&h('div',{className:'logFoot'},!rows.length&&h('p',null,t('none')),s.more?btn(t('more'),more):rows.length?t('end'):null)),
          h('aside',{ref:historyDetail,id:'branchlight-commit-detail',className:'commitDetailPane','aria-label':t('commitDetails')},
            selected&&query&&!selectedVisible&&layout.graph.some(item=>item.record.hash===selected.hash)&&h('div',{className:'historyFilterHint'},h('span',null,t('selectedHiddenByFilter')),btn(t('clearSearch'),()=>set({query:''}))),
            selected?commitView():h('div',{className:'placeholder'},h('strong',null,t('selectCommit')),h('span',null,t('selectCommitHint'))))))
      }
      function commitView(){
        const {hash,text,files}=s.commit
        const target=layout.graph.find(item=>item.record.hash===hash)
        const query=s.query.trim().toLowerCase(),visible=layout.graph.filter(({record:r})=>!query||[r.hash,r.subject,r.author,...r.labels].some(v=>v.toLowerCase().includes(query)))
        const index=visible.findIndex(item=>item.record.hash===hash),previous=index>=0?visible[index+1]:null,next=index>0?visible[index-1]:null
        const unsupported=target?target.record.parents.length!==1:false
        const blocked=!!s.commitLoading||unsupported||!target||data.staged.length>0||data.modified.length>0||data.merging||data.conflict.length>0
        return h(R.Fragment,null,h('div',{className:'commitDetailHead'},row(h('strong',{className:'grow'},t('commitDetails')),copy(hash,'hash')),
            row(btn('← '+t('olderCommit'),()=>previous&&selectHistoryCommit(previous.record.hash),!previous||!!s.commitLoading),btn(t('newerCommit')+' →',()=>next&&selectHistoryCommit(next.record.hash),!next||!!s.commitLoading),
            btn(t('all'),()=>load(s.tab,{action:'show',value:hash}),!!s.commitLoading),btn(t('revertCommit'),()=>ask('revertCommit',hash),blocked,'active',blocked?t(unsupported?'revertUnsupported':!target?'commitMetadataUnknown':'revertBlocked'):t('revertCommit')))),
          h('div',{className:'commitDetailSubject'},target?.record.subject||text.split(/\r?\n\r?\n/).slice(1).join('\n\n').split(/\r?\n/)[0]||t('emptySubject')),
          h('div',{className:'commitDetailMeta'},target?.record.author||'',target&&relativeTime(target.record.time,ctx.locale.getLocale().active)),
          !target&&h('small',{className:'historyFilterHint'},t('commitMetadataUnknown')),
          s.commitLoading?h('div',{className:'placeholder'},t('busy')):s.commitError?h('div',{className:'placeholder bad',role:'alert'},s.commitError,btn(t('retry'),()=>selectHistoryCommit(hash))):h('div',{className:'mono box'},text),
          !s.commitLoading&&h('details',null,h('summary',null,t('actions')),h('section',null,input('name','name'),row(...['stay','tag'].map(k=>btn(t(k),()=>ask(k==='stay'?'create':'tag',s.name.trim(),{hash}),!s.name.trim()))),h('strong',null,t('reset')),row(...['soft','mixed'].map(mode=>btn(t(mode),()=>ask('reset',undefined,{hash,mode}),data.merging,'bad'))))),
          !s.commitLoading&&h('p',null,t('files')+' · '+files.length),!s.commitLoading&&files.map(f=>h('div',{key:f.path,className:'row list'},h('code',null,f.code),btn(f.path,()=>load(s.tab,{action:'show',value:hash,path:f.path}),false,'item grow'))))
      }
      const back=()=>set({[s.ask?'ask':s.page?'page':s.menu?'menu':s.detail?'detail':'commit']:null,error:'',notice:''})
      function review(){
        if(['codeReview','reviewSend','conflictHelp'].includes(s.ask.action))return reviewActionPanel(s.ask)
        const {action:a,value,path,hash,mode,name,email,includeUntracked,staged,base,title,body,remote}=s.ask
        const ds=draftSource()
        const risky=['deleteRemote','remoteRemove','deleteUntracked','drop','clear','abortMerge','revert','revertAll','deleteTag','discardHunk'].includes(a)
        const wtBranch=(s.ask.branch||'').trim(),wtPath=s.ask.treePath||'',wtLabel=wtBranch||t('wtDetached')
        const wtMain=s.wt?.trees.find(tree=>tree.main),wtCurrent=s.wt?.trees.find(tree=>tree.current)
        const wtRoute=(source,destination)=>h('div',{className:'mono box'},
          (source?.branch||t('wtDetached'))+' → '+(destination?.branch||t('wtDetached'))+'\n'+
          t('wtSource')+' · '+(source?.head||'').slice(0,8)+' · '+source?.path+'\n'+
          t('wtDestination')+' · '+(destination?.head||'').slice(0,8)+' · '+destination?.path)
        const wtRemoveToken=wtBranch||(s.ask.head||'').slice(0,8)||wtPath
        const typed=a==='deleteRemote'||a==='remoteRemove'?value:a==='clear'?'CLEAR':a==='revertAll'?'DISCARD':a==='reset'?hash.slice(0,8):a==='wtRemove'?wtRemoveToken:''
        const target=path||value||hash||(a==='push'?data.upstream||'origin/'+data.branch:a==='stage'?t('stageAll'):a==='unstage'?t('unstageAll'):data?.branch||'main')
        const direction=a==='prCreate'?(remote||'')+' · '+data.branch+' → '+base:a==='prDraft'?data.branch+' → '+base:a==='ciAnalyze'?'#'+value:a==='rename'?value+' → '+path:a==='merge'?target+' → '+data.branch:a==='identitySave'?name+' <'+email+'>':a==='clone'?value+' → '+s.workspace+'/'+(name||'.'):a==='reset'?data.branch+' → '+hash:a==='pushTag'?value+' → '+s.ask.remote:['push','switch','create'].includes(a)?(hash||data.branch)+' → '+target:target
        const label=a==='merge'&&mode!=='ff-only'?mode:a==='create'&&(mode==='stay'||hash)?'stay':a==='stash'&&includeUntracked?'saveStash':a==='prCreate'&&s.pr?.provider==='gitlab'?'mrCreate':a
        const chooseRemote=()=>s.remoteList.length>1&&h('div',{className:'row'},...s.remoteList.map(item=>btn((s.ask.remote===item.name?'✓ ':'')+item.name+' · '+t(item.provider||'custom'),()=>choosePushRemote(item.name),false,s.ask.remote===item.name?'active':'')))
        const selected=s.remoteList.find(item=>item.name===s.ask.remote)
        const unsafeTarget=!selected?.address||selected.multiple||(selected.pushOnly&&selected.pushAddress!==selected.address)
        const checkBlocked=changed||data?.merging||unsafeTarget
        return h('section',null,h('strong',null,t('review')+' · '+t(label)),
          !['draft','remoteSave','push','pushTag','undoCommit','commitPush','revertCommit','rebasePush','prCreate','prDraft','ciAnalyze','wtCreate','wtSwitch','wtTransfer','wtRemove'].includes(a)&&h('div',{className:'mono box'},direction),
          a==='revertCommit'&&h('div',null,h('strong',null,t('revertCommitTitle')),h('div',{className:'mono box'},value),h('p',null,t('revertCommitWarning'))),
          a==='discardHunk'&&h('div',null,h('p',{className:'bad'},t('discardHunkWarning')),h('div',{className:'mono'},path+(s.ask.value?' · '+s.ask.value:'')),
            h('div',{className:'aiHunk'},(s.ask.rows||[]).map((row,j)=>h('span',{key:j,className:'aiLine '+(row.kind==='add'?'add':row.kind==='del'?'del':'')},(row.kind==='add'?'+':row.kind==='del'?'-':' ')+row.content)))),
          a==='prCreate'&&h('div',null,h('strong',null,t(s.pr?.provider==='gitlab'?'mrCreate':'prCreate')),h('div',{className:'mono box'},(remote||'')+' · '+(s.pr?.repoUrl||s.pr?.path||'')+'\n'+data.branch+' → '+base+' · '+(mode==='draft'?t('prDraftBadge'):t('prStateOpen'))),
            h('div',{className:'mono box'},(title||'')+'\n\n'+(body||'')),h('p',{className:'bad'},t('prCreateConfirmHint'))),
          a==='prDraft'&&h('div',null,h('div',{className:'mono box'},(remote||'')+' · '+(s.pr?.repoUrl||s.pr?.path||'')+'\n'+data.branch+' → '+base),h('p',{className:'bad'},t('prAiDraftPrivacy'))),
          a==='ciAnalyze'&&h('div',null,h('div',{className:'mono box'},(remote||'')+' · '+(s.pr?.repoUrl||s.pr?.path||'')+' · #'+value+(name?'\n'+name:'')),h('p',{className:'bad'},t('prCiPrivacy'))),
          a==='wtCreate'&&h('div',null,h('strong',null,t('wtCreateTitle')+' · '+value),h('div',{className:'mono box'},t('wtFinalName')+' · '+value+'\n'+t('wtCreatePath')+(s.ask.createPrefix||'')+value),wtRoute(wtCurrent,{branch:value,path:(s.ask.createPrefix||'')+value,head:wtCurrent?.head}),h('p',{className:'sub'},t('wtCreateHint'))),
          a==='wtSwitch'&&h('div',null,wtRoute({...wtCurrent,path:s.workspace},{...s.ask,path:wtPath}),h('p',{className:'sub'},t('wtSwitchHint'))),
          a==='wtTransfer'&&h('div',null,wtRoute({...s.ask,path:wtPath},wtMain),h('p',{className:'sub'},t('wtTransferHint'))),
          a==='wtRemove'&&h('div',null,h('div',{className:'mono box'},wtLabel+'\n'+wtPath),h('p',{className:'bad'},t('wtRemoveHint')),h('p',{className:'sub'},t('wtRemoveKeeps'))),
          a==='commitPush'&&h('div',null,h('strong',null,t('message')),h('div',{className:'mono box'},value),
            chooseRemote(),
            h('strong',null,t('commitPushTarget')+' · '+s.remote.remote),h('div',{className:'mono box'},data.branch+' → '+s.remote.ref.replace(/^refs\/heads\//,'')+'\n'+(s.remote.address||t('remoteHidden'))),
            h('p',{className:'bad'},t('commitPushWarning')),h('p',{className:'sub'},t('commitPushFailure'))),
          a==='undoCommit'&&h('div',null,h('strong',null,t('undoTarget')),h('div',{className:'mono box'},data.branch+' · '+data.head.slice(0,12)+' → '+data.parent.slice(0,12)+'\n'+data.lastMessage),
            h('p',null,t('undoWarning')),data.staged.length>0&&h('p',{className:'bad'},t('undoDirty')),h('p',{className:'sub'},t('undoRemote'))),
          a==='remoteSave'&&h('div',null,h('strong',null,name),h('div',{className:'mono box'},(s.remote.address||(s.remote.exists?t('remoteHidden'):t('noRemote')))+'\n→ '+value),h('p',null,t(s.remote.pushOnly?'remoteOnly':'remoteBoth'))),
          a==='push'&&h('div',null,chooseRemote(),h('strong',null,t('pushTarget')+' · '+s.remote.remote),h('div',{className:'mono box'},data.branch+' → '+s.ask.remote+'/'+data.branch+'\n'+(s.remote.address||t('remoteHidden')))),
          a==='push'&&h('div',{className:'row'},btn(t(busy?'checkingDivergence':'checkDivergence'),()=>load(s.tab,{action:'checkDivergence',remote:s.ask.remote}),checkBlocked),
            h('small',{className:'grow'},t(unsafeTarget?'checkEndpoint':checkBlocked?'checkDirty':'checkHint'))),
          a==='rebasePush'&&h('div',null,
            h('strong',null,t('pushTarget')+' · '+s.ask.remote),
            h('div',{className:'mono box'},data.branch+' → '+s.ask.remote+'/'+data.branch+'\n'+s.remote.address),
            h('p',null,t('localOnly')+' · '+s.divergence.ahead+' · ',h('code',null,data.head.slice(0,12))),
            h('p',null,t('remoteOnlyCommits')+' · '+s.divergence.behind+' · ',h('code',null,hash.slice(0,12))),
            h('p',{className:'bad'},t('rebaseWarning'))),
          a==='pushTag'&&h('div',null,chooseRemote(),h('strong',null,t('tagRemote')+' · '+s.ask.remote),h('div',{className:'mono box'},'refs/tags/'+value+' → refs/tags/'+value+'\n'+(s.remote?.address||t('remoteHidden'))),h('p',{className:'sub'},t('pushTagHelp'))),
          a==='clear'&&h('div',null,t('stashBox')+' · '+data.stashes.length),
          a==='revertAll'&&h('div',{className:'mono'},data.modified.map(f=>f.path).join('\n')),
          a==='draft'&&h('p',{className:'bad'},t('privacy')),
          a==='draft'&&s.msg.trim()&&h('p',{className:'bad'},t('draftReplaces')),
          (s.ask.prompt||s.ask.template)&&h('div',null,t('aiExtra'),h('div',{className:'mono box'},[s.ask.prompt,s.ask.template].filter(Boolean).join('\n\n'))),
          ['commit','amend','commitPush'].includes(a)&&h('details',{open:true},h('summary',null,t('staged')+' · '+data.staged.length),data.staged.map(f=>h('div',{key:f.path},f.code+'  '+f.path))),
          a==='draft'&&ds.kind==='unstaged'&&h('p',{className:'sub'},t('unstagedDraftNote')),
          a==='draft'&&h('details',{open:true},h('summary',null,t(ds.kind==='unstaged'?'modified':'staged')+' · '+ds.files.length),ds.files.map(f=>h('div',{key:f.path},f.code+'  '+f.path))),
          a==='restore'&&h('p',null,t(staged?'restoreBoth':'restoreWork')),
          ['amend','reset'].includes(a)&&h('code',null,'HEAD · '+data.head.slice(0,10)),
          a==='tag'&&hash&&h('code',null,hash),a==='ignore'&&h('p',null,t(mode)),a==='stash'&&includeUntracked&&h('p',null,t('include')),
          a==='reset'&&h('p',null,t(mode)),['reset','amend'].includes(a)&&h('p',{className:'bad'},t('rewrite')),
          a==='switch'&&mode==='tag'&&h('p',{className:'bad'},t('detach')),
          risky&&h('p',{className:'bad'},t('irreversible'),staged&&t('both')),
          changed&&['pull','switch','merge','pop','apply'].includes(a)&&h('p',{className:'bad'},t('dirty')),
          typed&&h('div',null,t('type'),' · ',h('code',null,typed),input('typed','type')),
          row(btn(t('cancel'),back),btn(t('confirm')+' · '+t(label),()=>load(s.tab,s.ask),!!typed&&s.typed!==typed,risky||a==='wtRemove'?'bad':'active'),
            a==='push'&&!data.upstream&&data.branch==='master'&&s.ask.remote==='origin'&&btn(t('renameMain'),()=>load(s.tab,{action:'push',mode:'renameMain'}))))
      }
      function preview(){
        const d=s.detail
        if(!d)return h('div',{className:'placeholder'},h('strong',null,t('preview')),h('span',null,busy?t('busy'):t('choose')))
        const parsed=d.hunks||parsePatch(d.text||''),hunks=parsed.hunks||[]
        const index=Math.min(s.changeIndex,Math.max(0,hunks.length-1))
        const locale=ctx.locale.getLocale().active
        const move=step=>{if(hunks.length)set({changeIndex:Math.max(0,Math.min(hunks.length-1,index+step))})}
        const toggleWhitespace=()=>load(s.tab,{action:d.action||'diff',value:d.value,path:d.path,staged:d.staged,ignoreWhitespace:!d.ignoreWhitespace})
        const copyLineButton=code=>h('button',{type:'button',className:'copyLine',title:t('copyLine'),'aria-label':t('copyLine'),onClick:()=>copyValue(code,'copyLine')},'⧉')
        const currentRevision=data?.snapshot
        const detailFresh=!!d.snapshot&&d.snapshot===currentRevision
        const detailScope=d.action==='diff'?(d.staged?'staged':'worktree'):d.action==='show'?'show:'+(d.value||''):d.action==='branchDiff'?'compare:'+(d.value||''):String(d.action||'')
        const review=s.review
        const markersAllowed=d.action==='diff'&&!d.ignoreWhitespace&&detailFresh&&!!review&&review.snapshot===currentRevision&&!!review.staged===!!d.staged
        const canComment=detailFresh&&!!d.text&&!parsed.tooLarge&&!d.ignoreWhitespace
        const trackedSelection=selectionAllowed(d,data)
        const canSelectLine=trackedSelection&&detailFresh&&!busy
        const selection=s.selection||{side:'new',start:'',end:'',open:false}
        const updateSelection=patch=>set({selection:{...stateRef.current.selection,...patch}})
        const anchorKey=(side,line)=>d.path+'\u0000'+(d.staged?'s':'w')+'\u0000'+side+'\u0000'+line+'\u0000'+detailScope
        const anchorFor=(side,line)=>({path:d.path,side,line,staged:!!d.staged,snapshot:d.snapshot,scope:detailScope})
        const sameAnchor=(comment,side,line)=>comment.path===d.path&&comment.side===side&&comment.line===line&&comment.snapshot===currentRevision&&comment.snapshot===d.snapshot&&!!comment.staged===!!d.staged&&(comment.scope||(comment.staged?'staged':'worktree'))===detailScope
        const commentFresh=comment=>detailFresh&&comment.snapshot===currentRevision&&comment.snapshot===d.snapshot&&!!comment.staged===!!d.staged&&(comment.scope||(comment.staged?'staged':'worktree'))===detailScope
        const markersFor=(side,line)=>{
          if(!markersAllowed)return []
          return review.findings.map((finding,index)=>({finding,index})).filter(({finding})=>finding.path===d.path&&finding.side===side&&finding.line===line)
        }
        const commentsFor=(side,line)=>{
          if(!detailFresh||!canComment)return []
          return s.comments.filter(comment=>sameAnchor(comment,side,line))
        }
        const openDraft=(side,line,anchor)=>{
          const same=s.commentDraft&&s.commentDraft.anchor===anchor
          set({commentDraft:same?null:{...anchorFor(side,line),anchor,text:''}})
        }
        const saveComment=()=>{
          const current=stateRef.current,draft=current.commentDraft
          if(!draft||!draft.text.trim())return
          const comment={id:++commentSeq.current,path:draft.path,side:draft.side,line:draft.line,snapshot:draft.snapshot,staged:!!draft.staged,scope:draft.scope,text:draft.text.trim()}
          set({comments:[...current.comments,comment],commentDraft:null})
        }
        const deleteComment=id=>{const current=stateRef.current;set({comments:current.comments.filter(comment=>comment.id!==id)})}
        const commentButton=(side,line,anchor)=>h('button',{type:'button',className:'commentAction','data-comment-action':side+':'+line,title:t('addComment')+' · '+side+' '+line,'aria-label':t('addComment')+' · '+side+' '+line,onClick:e=>{e?.stopPropagation?.();openDraft(side,line,anchor)}},'✎')
        const lineExtras=(side,line,anchor)=>{
          const nodes=[]
          for(const {finding,index:fi} of markersFor(side,line)){
            const active=s.findingFocus&&s.findingFocus.index===fi
            nodes.push(h('button',{key:'finding-'+fi,type:'button',className:'findingMarker sev-'+finding.severity+(active?' active':''),'data-review-marker':'','data-finding-index':String(fi),'data-anchor':side+':'+line,title:t('requestFix')+' · '+finding.title,ref:el=>{const key=anchor+'|'+fi;if(el)markerRefs.current[key]=el;else delete markerRefs.current[key]},onClick:()=>openFixConfirm(finding,fi)},
              h('span',{className:'findingSev'},t('severity'+finding.severity[0].toUpperCase()+finding.severity.slice(1))),h('span',null,finding.title)))
          }
          for(const comment of commentsFor(side,line)){
            nodes.push(h('div',{key:'comment-'+comment.id,className:'inlineComment','data-comment-id':String(comment.id),'data-anchor':side+':'+line},
              h('span',{className:'grow'},comment.text),
              h('button',{type:'button',className:'commentDelete',title:t('deleteComment'),'aria-label':t('deleteComment')+' · '+comment.id,onClick:()=>deleteComment(comment.id)},'×')))
          }
          const draft=s.commentDraft&&s.commentDraft.anchor===anchor?s.commentDraft:null
          if(draft){
            nodes.push(h('div',{key:'draft-'+anchor,className:'commentDraft','data-comment-draft':''},
              h('textarea',{rows:2,value:draft.text,placeholder:t('commentPlaceholder'),'aria-label':t('commentText'),onChange:e=>{const current=stateRef.current;if(current.commentDraft&&current.commentDraft.anchor===anchor)set({commentDraft:{...current.commentDraft,text:e.target.value}})}}),
              h('div',{className:'row'},btn(t('saveComment'),saveComment,!draft.text.trim()),btn(t('cancel'),()=>set({commentDraft:null})))))
          }
          return nodes
        }
        const selectionRange=()=>{
          const start=Number(selection.start),end=Number(selection.end)
          if(!Number.isInteger(start)||!Number.isInteger(end)||start<1||end<1)return null
          return {line:Math.min(start,end),endLine:Math.max(start,end)}
        }
        const selRange=selectionRange()
        const selLines=selRange?selectLines(parsed,selection.side==='old'?'old':'new',selRange.line,selRange.endLine):null
        const selMissing=!!selRange&&selLines===null
        const selValue=selLines?selLines.join('\n'):''
        const selTooBig=!!selLines&&(selLines.length>30||selValue.length>6000)
        const selReady=!!selRange&&!!selLines&&selLines.length>0&&!selTooBig
        const inSelection=(side,line)=>{
          if(!canSelectLine||!selection.open||selection.side!==side||!selRange)return false
          return line>=selRange.line&&line<=selRange.endLine
        }
        const startDrag=(side,line,e)=>{
          if(!canSelectLine)return
          if(e?.target?.closest?.('button'))return
          if(e?.button!==undefined&&e.button!==0)return
          dragRef.current={side,line,moved:false}
        }
        const extendDrag=(side,line)=>{
          const start=dragRef.current
          if(!start||start.side!==side)return
          if(start.line!==line)start.moved=true
          if(!start.moved)return
          set({selection:{open:true,side,start:String(Math.min(start.line,line)),end:String(Math.max(start.line,line))}})
        }
        const finishDrag=(side,line)=>{
          const start=dragRef.current
          if(!start)return
          dragRef.current=null
          if(start.side!==side)return
          if(start.line!==line)start.moved=true
          if(!start.moved)return
          set({selection:{open:true,side,start:String(Math.min(start.line,line)),end:String(Math.max(start.line,line))}})
        }
        const dragProps=(side,line)=>canSelectLine?{onMouseDown:e=>startDrag(side,line,e),onMouseEnter:()=>extendDrag(side,line),onMouseUp:()=>finishDrag(side,line)}:{}
        const unifiedRow=(row,j)=>{
          const kind=row.kind==='add'?'add':row.kind==='del'?'del':row.kind==='meta'?'meta':''
          const anchorSide=row.kind==='del'?'old':'new'
          const line=anchorSide==='old'?row.oldLine:row.newLine
          const canAnchor=detailFresh&&line!==undefined&&(row.kind==='add'||row.kind==='del'||row.kind==='ctx')
          const anchor=canAnchor?anchorKey(anchorSide,line):''
          return h(R.Fragment,{key:'u'+j},
            h('div',{key:'row'+j,className:'diffLine '+kind+(canAnchor&&inSelection(anchorSide,line)?' selectedRange':''),'data-side':canAnchor?anchorSide:undefined,'data-line':canAnchor?line:undefined,...(canAnchor?dragProps(anchorSide,line):{})},
              h('span',{className:'lineNumber'},row.oldLine??row.newLine??''),h('span',{className:'lineText'},row.content||' '),
              canAnchor&&canComment&&commentButton(anchorSide,line,anchor),row.code!==undefined&&copyLineButton(row.code)),
            ...(canAnchor?lineExtras(anchorSide,line,anchor):[]))
        }
        const sideRow=(row,side,key)=>{
          const kind=row.kind==='add'?'add':row.kind==='del'?'del':''
          const anchorSide=side==='left'?'old':'new'
          const line=anchorSide==='old'?row.oldLine:row.newLine
          const canAnchor=detailFresh&&line!==undefined&&(row.kind==='add'||row.kind==='del'||row.kind==='ctx')
          const anchor=canAnchor?anchorKey(anchorSide,line):''
          return h(R.Fragment,{key},
            h('div',{key:'row-'+key,className:'numberedLine '+kind+(canAnchor&&inSelection(anchorSide,line)?' selectedRange':''),'data-side':canAnchor?anchorSide:undefined,'data-line':canAnchor?line:undefined,...(canAnchor?dragProps(anchorSide,line):{})},
              h('span',{className:'lineNumber'},(side==='left'?row.oldLine:row.newLine)??''),h('span',{className:'lineContent'},row.content||' '),
              canAnchor&&canComment&&commentButton(anchorSide,line,anchor),row.code!==undefined&&copyLineButton(row.code)),
            ...(canAnchor?lineExtras(anchorSide,line,anchor):[]))
        }
        const hunkView=(hunk,i)=>{
          const meta=hunk.rows.filter(row=>row.kind==='meta')
          return h('div',{key:i,className:'hunk'+(sideBySide?' compare':''),ref:el=>{if(el)hunkRefs.current[i]=el;else delete hunkRefs.current[i]}},
            h('div',{className:'hunkHead'},h('code',null,hunk.header),
              d.patchable&&btn(t(d.staged?'unstageHunk':'stageHunk'),()=>load(s.tab,{action:'stageHunk',path:d.path,staged:!!d.staged,hunk:i}),false,'active'),
              d.patchable&&!d.staged&&btn(t('discardHunk'),()=>ask('discardHunk',hunk.header,{path:d.path,hunk:i,rows:hunk.rows}),false,'bad')),
            sideBySide?h(R.Fragment,null,
              h('div',{className:'diffCompare'},
                h('div',{className:'diffPane','aria-label':t('leftSide')},h('div',{className:'diffPaneTitle'},t('leftSide')),(hunk.left||[]).map((row,j)=>sideRow(row,'left','l'+j))),
                h('div',{className:'diffPane','aria-label':t('rightSide')},h('div',{className:'diffPaneTitle'},t('rightSide')),(hunk.right||[]).map((row,j)=>sideRow(row,'right','r'+j)))),
              meta.map((row,j)=>h('div',{key:'m'+j,className:'diffLine meta'},h('span',{className:'lineText'},row.content))))
              :hunk.rows.map((row,j)=>unifiedRow(row,j)))
        }
        const history=s.fileHistory?.path===d.path?s.fileHistory:null
        const historyPanel=history&&h('div',{className:'fileDrawer'},
          h('div',{className:'row'},h('strong',{className:'grow',title:history.path},t('lineHistory')+' · '+history.path),btn(t('close'),()=>set({fileHistory:null}))),
          history.rows===null?h('p',null,t('busy')):history.error?h('p',{className:'bad'},history.error):history.rows.length===0?h('p',{className:'sub'},t('noFileHistory')):history.rows.map(row=>{
            const date=new Date(row.time),valid=Number.isFinite(date.getTime())
            return h('button',{key:row.hash,type:'button',className:'pathCommit',disabled:busy,onClick:()=>{set({tab:'history'});selectHistoryCommit(row.hash)}},
              h('code',null,row.hash.slice(0,8)),h('span',null,row.subject),h('small',null,'· '+row.author+' · '+(valid?relativeTime(row.time,locale):'')))
          }))
        const content=!d.text?h('pre',null,t('nodiff')):parsed.tooLarge?h('div',{className:'placeholder'},t('diffTooLarge')):hunks.length===0?
          h('pre',null,d.text.split('\n').map((x,i)=>h('div',{key:i,className:x.startsWith('+')?'ok':x.startsWith('-')?'bad':x.startsWith('@@')?'accent':''},x||' '))):
          h(R.Fragment,null,parsed.header.trim()?h('pre',{className:'diffHeader'},parsed.header):null,hunks.map(hunkView))
        const conflictFile=d.action==='diff'&&(data?.conflict||[]).some(file=>file.path===d.path)
        const help=s.conflictHelp&&s.conflictHelp.path===d.path?s.conflictHelp:null
        const helpFresh=!!help&&help.snapshot===currentRevision&&detailFresh
        const conflictPanel=conflictFile&&h('div',{className:'conflictAiPanel'},
          h('div',{className:'row'},h('strong',{className:'grow'},t('conflictSuggestion')),
            btn(t('conflictAi'),()=>openConflictHelp(d.path),!detailFresh,'active'),
            btn(t('conflictAsk'),()=>openConflictAsk(d.path),!detailFresh)),
          help?(!helpFresh?h('p',{className:'bad'},t('conflictStaleHint')):h(R.Fragment,null,
            h('p',null,h('strong',null,t('conflictSummary')+' · '),help.summary),
            h('pre',{'data-conflict-suggestion':'','aria-label':t('conflictSuggestion')},help.suggestion))):h('p',{className:'sub'},t('conflictNone')))
        const fileComments=s.comments.filter(comment=>comment.path===d.path)
        const staleComments=fileComments.filter(comment=>!commentFresh(comment))
        const commentsSummary=fileComments.length>0&&h('details',{className:'commentList'},
          h('summary',null,t('commentsLocal')+' · '+fileComments.length+(staleComments.length?' · '+t('commentsStaleTag')+' '+staleComments.length:'')),
          fileComments.map(comment=>{
            const fresh=commentFresh(comment)
            return h('div',{key:comment.id,className:'commentItem','data-comment-item':String(comment.id)},
              h('span',{className:'grow'},(fresh?'':'['+t('commentsStaleTag')+'] ')+t(comment.side==='old'?'sideOld':'sideNew')+' · '+comment.line+' · '+comment.text),
              h('button',{type:'button',className:'commentDelete',title:t('deleteComment'),'aria-label':t('deleteComment')+' · list '+comment.id,onClick:()=>deleteComment(comment.id)},'×'))
          }))
        const selectionPanel=trackedSelection&&detailFresh&&selection.open&&h('div',{className:'selectionPanel',role:'group','aria-label':t('selectionTitle')},
          h('div',{className:'row'},
            h('label',null,t('selectionSide'),h('select',{value:selection.side==='old'?'old':'new',disabled:busy,'aria-label':t('selectionSide'),onChange:e=>updateSelection({side:e.target.value})},h('option',{key:'new',value:'new'},t('sideNew')),h('option',{key:'old',value:'old'},t('sideOld')))),
            h('label',null,t('selectionStart'),h('input',{type:'number',min:1,value:selection.start,disabled:busy,'aria-label':t('selectionStart'),placeholder:t('selectionStart'),onChange:e=>updateSelection({start:e.target.value})})),
            h('label',null,t('selectionEnd'),h('input',{type:'number',min:1,value:selection.end,disabled:busy,'aria-label':t('selectionEnd'),placeholder:t('selectionEnd'),onChange:e=>updateSelection({end:e.target.value})}))),
          h('p',{className:'sub'},t('selectionHint')),
          !selRange?h('p',{className:'sub'},t('selectionInvalid')):selMissing?h('p',{className:'sub'},t('selectionMissing')):selLines.length===0?h('p',{className:'sub'},t('selectionEmpty')):selTooBig?h('p',{className:'bad'},t('selectionLimit')):
            h('div',{className:'selectionPreview'},h('strong',null,t('selectionPreview')+' · '+t('selectionCount',{count:selLines.length})),
              h('pre',{'data-selection-preview':'','aria-label':t('selectionPreview')},selValue)),
          h('div',{className:'row'},btn(t('sendSelection'),openSelectionConfirm,!selReady)))
        const staleDiff=d.action==='diff'&&!detailFresh
        const reviewable=!!(data?.staged?.length||data?.modified?.length)
        return h('div',{className:'viewer'},row(grow(d.title),d.path&&copy(d.path),d.path&&btn(t('lineHistory'),()=>openFileHistory(d.path),false,s.fileHistory?.path===d.path?'active':''),d.canEdit&&btn(t('currentFile'),()=>load(s.tab,{action:'edit',path:d.path}))),
          h('div',{className:'diffTools row'},
            btn('↑ '+t('prevChange'),()=>move(-1),!hunks.length||index<=0),
            btn('↓ '+t('nextChange'),()=>move(1),!hunks.length||index>=hunks.length-1),
            hunks.length>0&&h('small',{className:'count'},(index+1)+' / '+hunks.length),
            btn(t('sideBySide'),()=>setSideBySide(true),false,sideBySide?'active':''),
            btn(t('unified'),()=>setSideBySide(false),false,!sideBySide?'active':''),
            btn(t('ignoreWhitespace'),toggleWhitespace,false,d.ignoreWhitespace?'active':''),
            s.tab==='status'&&d.action==='diff'&&btn(t('aiReview'),openCodeReview,!reviewable,'active',reviewable?t('aiReview'):t('aiReviewNone')),
            trackedSelection&&detailFresh&&btn(t('selectCode'),()=>updateSelection({open:!stateRef.current.selection.open}),false,selection.open?'active':'')),
          d.ignoreWhitespace&&d.code==='M'&&h('small',null,t('whitespaceNote')),
          staleDiff&&h('p',{className:'notice bad',role:'status'},t('aiReviewStaleHint')),
          selectionPanel,conflictPanel,commentsSummary,
          historyPanel,
          h('div',{className:'patch',key:d.title+String(d.staged),tabIndex:0,'aria-label':t('preview')},content))
      }
      function compareView(){
        const choices=compareBranches(s.rows,data.branch,data.upstream,prefs.compareBase)
        const selected=s.compare&&s.compare.base===s.base?s.compare:null
        const files=selected?.files||[]
        const selector=h('div',{className:'compareBar'},
          h('label',null,t('compareBase'),
            h('select',{value:s.base,disabled:busy||!choices.length,'aria-label':t('compareBase'),onChange:e=>chooseCompare(e.target.value)},
              choices.map(item=>h('option',{key:item.ref,value:item.ref},item.label+(item.local?'':' · '+t('remotes')))))),
          selected&&h('div',{className:'syncStats'},
            h('span',null,t('compareAhead',{count:selected.ahead})),
            h('span',null,t('compareBehind',{count:selected.behind})),
            h('span',null,t('compareMergeBase')+' '+selected.mergeBase.slice(0,8))))
        if(data.branch==='(detached)')return h('div',{className:'comparePage'},h('div',{className:'placeholder compareEmpty'},t('compareDetached')))
        if(!choices.length)return h('div',{className:'comparePage'},selector,h('div',{className:'placeholder'},busy?t('busy'):t(data.branch==='(detached)'?'compareDetached':'noCompareRefs')))
        if(!selected)return h('div',{className:'comparePage'},selector,h('div',{className:'placeholder'},busy?t('busy'):t('compareEmpty')))
        return h('div',{className:'comparePage'},selector,h('p',{className:'sub'},t('compareHint')),
          files.length===0?h('div',{className:'placeholder compareEmpty'},t('compareEmpty')):
            h('div',{className:'split'},h('div',{className:'files'},
              files.map(f=>h('div',{key:f.path,className:'row list'},h('code',null,f.code),
                h('button',{type:'button',disabled:busy,className:'item grow'+(s.detail?.path===f.path?' selected':''),'aria-current':s.detail?.path===f.path?'true':undefined,onClick:()=>load('compare',{action:'branchDiff',value:s.base,path:f.path})},f.path)))),
              s.detail?preview():h('div',{className:'placeholder'},h('strong',null,t('preview')),h('span',null,t('choose')))))
      }
      function aiDiffView(){
        const det=s.aiDetail
        if(!det)return h('div',{className:'placeholder'},busy?t('busy'):h(R.Fragment,null,h('strong',null,t('preview')),h('span',null,t('reviewFilesHint'))))
        if(det.source==='tools'){
          return h(R.Fragment,null,h('div',{className:'row'},grow(det.path)),
            h('div',{className:'patch',tabIndex:0},det.truncated&&h('p',{className:'sub'},t('aiTruncated')),(det.diffs||[]).map((diff,i)=>h('div',{key:i,className:'aiSnippet'},
              h('h4',null,(diff.tool||'AI')+(diff.oldTruncated||diff.newTruncated?' · '+t('aiTruncated'):'')),
              diff.oldText!==null&&diff.oldText!==undefined&&h(R.Fragment,null,h('h4',null,t('aiBefore')),h('pre',null,diff.oldText)),
              diff.newText!==null&&diff.newText!==undefined&&h(R.Fragment,null,h('h4',null,t('aiAfter')),h('pre',null,diff.newText))))))
        }
        const diff=det.diff
        if(diff?.kind==='binary')return h('div',{className:'placeholder'},t('aiBinary'))
        if(diff?.kind==='oversized')return h('div',{className:'placeholder'},t('aiOversized'))
        if(diff?.kind!=='text')return h('div',{className:'placeholder'},t('nodiff'))
        const hunks=diff.hunks||[]
        return h(R.Fragment,null,h('div',{className:'row'},grow(det.path||diff.display)),
          h('div',{className:'patch',tabIndex:0},
            diff.coarse&&h('p',{className:'sub'},t('aiCoarse')),
            hunks.length?hunks.map((hunk,i)=>h('div',{key:i,className:'aiHunk'},
              h('div',{className:'aiHunkHead'},`@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@`),
              hunk.lines.map((line,j)=>h('span',{key:j,className:'aiLine '+(line.startsWith('+')?'add':line.startsWith('-')?'del':'')},line)))):h('p',{className:'sub'},t('nodiff'))))
      }
      function aiView(){
        const a=s.ai
        if(!a)return h('div',{className:'placeholder'},busy?t('busy'):btn(t('reload'),()=>load('ai')))
        if(!a.available)return h('div',{className:'placeholder compareEmpty'},t('aiSnapshotLost'))
        if(a.state==='no-turn')return h('div',{className:'placeholder compareEmpty'},t('aiNoTurn'),btn(t('refresh'),()=>load('ai'),busy))
        const statusKeys={completed:'aiStatusCompleted',running:'aiStatusRunning',error:'aiStatusError',aborted:'aiStatusAborted','max-tokens':'aiStatusMaxTokens',interrupted:'aiStatusInterrupted',blocked:'aiStatusBlocked',forked:'aiStatusForked'}
        const status=t(statusKeys[a.status]||'aiStatusUnknown')
        const when=a.endedAt?relativeTime(a.endedAt,ctx.locale.getLocale().active):null
        const files=a.files||[]
        return h(R.Fragment,null,
          h('div',{className:'aiSummary'},
            h('div',{className:'row'},h('strong',{className:'grow'},t('aiTurnLabel')+(a.turn!==null?' · '+a.turn:'')+' · '+status),when&&h('span',{className:'sub'},when),btn(t('refresh'),()=>load('ai'),busy)),
            a.source!=='none'&&h('p',{className:'sub'},t(a.source==='workspace'?'aiWorkspaceSource':'aiToolsSource')),
            a.status==='running'&&h('p',{className:'bad'},t('aiRunning')),
            a.source==='workspace'&&h('div',{className:'syncStats'},h('span',null,t('changes')+' · '+(a.total??files.length)),
              a.added!==null&&a.added!==undefined&&h('span',null,'+'+a.added+' −'+(a.deleted??0)),
              a.capped&&h('span',null,t('aiShowing',{shown:files.length,total:a.total??files.length})))),
          files.length===0?h('div',{className:'placeholder compareEmpty'},t(a.state==='unavailable'?'aiSnapshotLost':'aiNoEdits'),btn(t('refresh'),()=>load('ai'),busy)):
            h('div',{className:'split'},h('div',{className:'files'},files.map((file,index)=>{
              const selected=s.aiDetail&&s.aiDetail.turn===a.turn&&s.aiDetail.path===file.path&&s.aiDetail.offset===index
              return h('div',{key:file.path,className:'row list'},h('code',null,file.binary?'B':file.oversized?'!':'·'),
                h('button',{type:'button',className:'item grow'+(selected?' selected':''),'aria-current':selected?'true':undefined,disabled:busy,onClick:()=>load('ai',{action:'lastTurnDiff',offset:index,path:file.path,turn:a.turn})},
                  h('span',{className:'fileLabel'},h('span',{className:'fileName'},file.display||file.path),
                    file.added!==null&&file.added!==undefined&&h('small',null,'+'+file.added+' −'+(file.deleted??0)))))
            })),h('div',{className:'viewer'},aiDiffView())))
      }
      function prView(){
        const o=s.pr,remotes=data?.remotes||[],selectedRemote=prRemoteNow(data),mode=prModeNow
        const toolbar=h('div',{className:'prToolbar'},
          h('label',null,t('prRemote'),h('select',{value:selectedRemote,disabled:busy,'aria-label':t('prRemote'),onChange:e=>openPr({remote:e.target.value})},
            ...(remotes.length?remotes.map(name=>h('option',{key:name,value:name},name)):[h('option',{key:'',value:''},t('noRemote'))]))),
          h('div',{className:'row'},
            h('button',{type:'button',disabled:busy,'aria-pressed':mode!=='all',className:mode!=='all'?'active':'',onClick:()=>openPr({mode:'branch'})},t('prThisBranch')),
            h('button',{type:'button',disabled:busy,'aria-pressed':mode==='all',className:mode==='all'?'active':'',onClick:()=>openPr({mode:'all'})},t('prAllOpen'))),
          o&&h('span',{className:'sub'},o.platform+' · '+(o.repoUrl||o.path)),
          o&&h('span',{className:'sub'},t('prCurrent')+' · '+o.branch))
        const resultBanner=s.prResult&&h('div',{className:'notice ok'},t('prCreated')+' · '+s.prResult.platform+' #'+s.prResult.number+' · ',s.prResult.url?h('a',{href:s.prResult.url,target:'_blank',rel:'noopener noreferrer'},s.prResult.title||s.prResult.url):s.prResult.title)
        if(!o)return h('div',{className:'prPage'},toolbar,resultBanner,
          remotes.length===0?h('div',{className:'placeholder compareEmpty'},h('span',null,t('prNoRemote')),btn(t('remoteManage'),()=>task(credentials)))
            :h('div',{className:'placeholder'},busy?t('busy'):btn(t('reload'),()=>load('pr'))))
        const options=prBaseOptions(o,data.branch,prefs.prBase,prefs.prBaseCustom)
        const base=prBaseNow(o,data.branch)
        const gitlab=o.provider==='gitlab'
        const createLabel=t(gitlab?'mrCreate':'prCreate')
        const titleLabel=t(gitlab?'mrTitleField':'prTitleField')
        const bodyLabel=t(gitlab?'mrBodyField':'prBodyField')
        const stateLabel=pr=>t(pr.draft&&pr.state==='open'?'prDraftBadge':pr.state==='merged'?'prStateMerged':pr.state==='closed'?'prStateClosed':'prStateOpen')
        const checkStateLabel=state=>t({success:'prCheckSuccess',failure:'prCheckFailure',pending:'prCheckPending',cancelled:'prCheckCancelled',skipped:'prCheckSkipped',neutral:'prCheckNeutral'}[state]||'prCheckUnknown')
        const checksText=pr=>{
          if(!pr.checksSupported)return t('prChecksUnsupported')
          const checks=pr.checks||[]
          if(pr.checksState==='success')return t('prChecksSuccess')+(checks.length?' · '+checks.length:'')
          if(pr.checksState==='failure')return t('prChecksFailure')+' · '+checks.filter(c=>c.state==='failure').length+'/'+checks.length
          if(pr.checksState==='pending')return t('prChecksPending')
          if(pr.checksState==='none')return t('prChecksNone')
          return t('prChecksUnknown')
        }
        const createForm=h('div',{className:'prCard prForm'},
          h('strong',null,createLabel),h('p',{className:'sub'},t('prCreateHint')),
          h('div',{className:'prFormRow'},
            h('label',null,t('prTarget'),h('select',{value:base,disabled:busy||!options.bases.length,'aria-label':t('prTarget'),onChange:e=>set({prBaseManual:{value:e.target.value,pref:prBasePrefKey}})},
              ...(options.bases.length?options.bases.map(name=>h('option',{key:name,value:name},name)):[h('option',{key:'',value:''},t('prNoBase'))]))),
            h('label',null,titleLabel,h('input',{type:'text',value:s.prTitleText,disabled:busy,placeholder:t('prTitlePlaceholder'),'aria-label':titleLabel,maxLength:256,onChange:e=>set({prTitleText:e.target.value,error:''})}))),
          h('label',null,bodyLabel,h('textarea',{rows:5,value:s.prBody,disabled:busy,placeholder:t('prBodyPlaceholder'),'aria-label':bodyLabel,maxLength:30000,onChange:e=>set({prBody:e.target.value})})),
          h('div',{className:'row'},
            h('label',{className:'prInline'},h('input',{type:'checkbox',checked:prDraftNow,disabled:busy,onChange:e=>set({prDraftManual:{value:e.target.checked,pref:prefs.prCreationMode}})}),t('prDraftMode')),
            prefs.prTemplate&&btn(t('useTemplate'),()=>set({prBody:prefs.prTemplate}),!!s.prBody,'',!!s.prBody?t('templateNeedsEmpty'):t('useTemplate')),
            btn(t(gitlab?'mrAiDraft':'prAiDraft'),()=>{
              if(!prefs.prDraft)return
              if(!base)return set({error:t('prNoBase'),notice:''})
              ask('prDraft',undefined,{base,remote:o.remote,username:o.username||undefined})
            },!prefs.prDraft||!base||busy||data.branch==='(detached)'||data.head==='(initial)','active',!prefs.prDraft?t('aiOff'):t(gitlab?'mrAiDraft':'prAiDraft')),
            btn(createLabel,()=>{
              if(!base)return set({error:t('prNoBase'),notice:''})
              if(!s.prTitleText.trim())return set({error:t('prNeedTitle'),notice:''})
              ask('prCreate',o.repoUrl,{base,remote:o.remote,username:o.username||undefined,title:s.prTitleText,body:s.prBody,mode:prDraftNow?'draft':'ready',hash:data.head,branch:data.branch})
            },!base||!s.prTitleText.trim()||busy||data.branch==='(detached)'||data.head==='(initial)')))
        const list=o.prs.length===0?h('div',{className:'placeholder compareEmpty'},t('prNoPrs')):
          o.prs.map(pr=>{
            const failed=(pr.checks||[]).filter(c=>c.state==='failure')
            return h('div',{key:pr.number,className:'prCard'},
              h('div',{className:'prTitleRow'},h('strong',null,'#'+pr.number+' '+pr.title),h('span',{className:'prBadge '+pr.state},stateLabel(pr))),
              h('div',{className:'sub'},(pr.head?.ref||'?')+' → '+(pr.base?.ref||'?')+(pr.author?' · '+pr.author:'')+(pr.mergeStatus?' · '+t('prMergeStatus')+' '+pr.mergeStatus:'')),
              h('div',{className:'row'},
                pr.url&&h('a',{href:pr.url,target:'_blank',rel:'noopener noreferrer'},t('prOpenLink')),
                h('span',{className:'prBadge '+(pr.checksSupported?pr.checksState:'unknown')},checksText(pr)),
                pr.checksSupported&&failed.length>0&&btn(t('prAiAnalyze'),()=>{if(prefs.ciAnalyze)ask('ciAnalyze',String(pr.number),{remote:o.remote,username:o.username||undefined,name:failed.map(c=>c.name).join(', ')})},!prefs.ciAnalyze||busy,'active',!prefs.ciAnalyze?t('aiOff'):t('prAiAnalyze'))),
              pr.checksError&&h('small',{className:'bad'},t('prChecksError')+pr.checksError),
              (pr.checks||[]).length>0&&h('details',{key:pr.number+':'+pr.checksState+':'+prefs.prExpandFailures,open:pr.checksState==='failure'&&!!prefs.prExpandFailures},h('summary',null,t('prChecksCount',{count:pr.checks.length})+' · '+t('prChecksList')),
                h('div',{className:'prChecks'},pr.checks.map((check,i)=>h('div',{key:check.id||i,className:'row list'},
                  h('span',{className:'prBadge '+check.state},checkStateLabel(check.state)),
                  check.url?h('a',{href:check.url,target:'_blank',rel:'noopener noreferrer'},check.name):h('span',null,check.name),
                  check.allowFailure&&h('small',{className:'sub'},t('prAllowFailure')),
                  check.description&&h('small',{className:'sub'},check.description))))),
              s.prAnalysis&&s.prAnalysis.prNumber===pr.number&&h('div',{className:'prAnalysis'},
                h('div',{className:'row'},h('strong',{className:'grow'},t('prAnalysisFor')+' #'+pr.number),btn(t('prCopyAnalysis'),()=>copyValue(s.prAnalysis.analysis,'prCopyAnalysis'))),
                h('pre',{'aria-label':t('prAnalysisFor')},s.prAnalysis.analysis),
                h('small',{className:'sub'},s.prAnalysis.platform+' · '+t('prChecksCount',{count:s.prAnalysis.checks.length})+' · '+t('prChars',{count:s.prAnalysis.excerptChars}))))
          })
        return h('div',{className:'prPage'},toolbar,resultBanner,createForm,
          h('div',{className:'row',style:{justifyContent:'space-between'}},h('strong',null,t('prHeadline')),btn(t('refresh'),()=>load('pr'),busy)),list,
          o.prsLimited&&h('p',{className:'sub'},t('prMoreNote')))
      }
      function worktrees(){
        const wt=s.wt,full=!!wt?.full,trees=wt?.trees||[],prefix=wt?.createPrefix||''
        const size=bytes=>{
          const unit=Math.min(4,Math.floor(Math.log2(Math.max(1,bytes))/10))
          return (bytes/1024**unit).toLocaleString(undefined,{maximumFractionDigits:2})+' '+['B','KiB','MiB','GiB','TiB'][unit]
        }
        const prefixValid=!wtNamePrefix||/^[a-z][a-z0-9-]*$/.test(wtNamePrefix),wtDirInvalid=!!wtDirRaw&&!wtDirValid
        const suffix=s.wtName.trim(),finalName=wtNamePrefix+suffix,nameValid=prefixValid&&!!suffix&&/^[a-z][a-z0-9-]{0,47}$/.test(finalName)
        const maxSuffix=Math.max(1,48-wtNamePrefix.length)
        const scan=()=>task(async()=>{set({wt:await call({action:'wtScan',...wtDirectory()}),wtScanned:true,wtPrompt:null})})
        const reloadWt=()=>load('worktrees')
        const openAsk=(action,tree)=>{
          if(!wt?.full){set({error:t('wtFullRequired'),notice:''});return}
          if(action==='wtSwitch'&&pendingInteraction){set({error:t('wtSwitchIdle'),notice:''});return}
          ask(action,tree.id,{snapshot:wt.snapshot,branch:tree.branch,treePath:tree.path,head:tree.head})
        }
        const actionButton=(label,action,tree,disabled,cls,title)=>{
          const text=t(label),name=text+' · '+(tree.branch||t('wtDetached'))
          return h('button',{type:'button',title,disabled:busy||disabled,className:cls,'aria-label':name,onClick:()=>openAsk(action,tree)},text)
        }
        const limitBytes=wtThresholdMb>0?wtThresholdMb*1024*1024:0
        const overLimit=tree=>s.wtScanned&&limitBytes>0&&!tree.missing&&typeof tree.bytes==='number'&&tree.bytes>=limitBytes
        const overCount=trees.filter(overLimit).length
        const promptTree=s.wtPrompt&&prefs.wtPromptSwitch?(
          trees.find(tree=>tree.id===s.wtPrompt.treeId)||trees.find(tree=>tree.branch===s.wtPrompt.branch)||null
        ):null
        const promptSwitchDisabled=!promptTree||!full||!wt?.snapshot||!promptTree.canSwitch||busy||!!pendingInteraction
        const promptSwitchTitle=pendingInteraction?t('wtSwitchIdle'):!full?t('wtListOnly'):!promptTree?.canSwitch?t('wtNoSwitchReason'):t('wtPromptAction')
        return h(R.Fragment,null,
          h('div',{className:'row wtToolbar'},h('strong',{className:'grow'},t('wtTitle')),
            btn(t('wtScan'),scan,busy||!wt||!full,'active',!full?t('wtListOnly'):t('wtScan')),
            btn('↻ '+t('wtReload'),reloadWt,busy||!wt)),
          h('p',{className:'sub'},t('wtHint')),
          h('p',{className:'sub'},t('wtScanNote')),
          promptTree&&h('div',{className:'notice ok wtPrompt',role:'status','data-wt-prompt':s.wtPrompt.branch},
            h('span',{className:'grow'},t('wtPromptTitle')+' · '+t('wtPromptSwitch',{branch:s.wtPrompt.branch})),
            btn(t('wtPromptAction'),()=>{if(promptTree)openAsk('wtSwitch',promptTree)},promptSwitchDisabled,'active',promptSwitchTitle),
            btn(t('wtPromptDismiss'),()=>set({wtPrompt:null}))),
          h('div',{className:'wtPage'},
            wt&&!full&&h('div',{className:'notice bad',role:'note','data-wt-list-only':''},t('wtListOnly')),
            wtDirInvalid&&h('div',{className:'notice bad',role:'alert','data-wt-dir-invalid':''},t('wtDirInvalid')),
            pendingInteraction&&h('div',{className:'notice bad',role:'note'},t('wtSwitchIdle')),
            !wt?h('div',{className:'placeholder'},busy?t('busy'):btn(t('wtReload'),reloadWt)):h(R.Fragment,null,
              h('section',{className:'wtCreate'},h('strong',null,t('wtCreateTitle')),
                h('div',{className:'row'},
                  h('label',{className:'grow'},t('wtName'),
                    h('input',{type:'text',value:s.wtName,placeholder:t('wtNamePlaceholder'),'aria-label':t('wtName'),disabled:busy||!full,autoComplete:'off',spellCheck:false,maxLength:maxSuffix,onChange:e=>set({wtName:e.target.value,error:'',notice:''})})),
                  h('span',{className:'wtPrefixBadge','data-wt-prefix':wtNamePrefix,title:t('wtPrefix')},t('wtPrefix')+' · '+(wtNamePrefix||'—'))),
                h('p',{className:'sub'},t('wtNameRule')),
                !prefixValid&&h('p',{className:'bad',role:'alert'},t('wtPrefixInvalid')),
                prefixValid&&suffix&&!nameValid&&h('p',{className:'bad',role:'alert'},t('wtNameInvalid')),
                suffix&&nameValid&&h('div',{className:'mono box'},t('wtFinalName')+' · '+finalName+'\n'+t('wtCreatePath')+prefix+finalName),
                h('p',{className:'sub'},t('wtCreateHint')),
                btn(t('wtCreate'),()=>{
                  if(!wt.full){set({error:t('wtFullRequired'),notice:''});return}
                  if(!prefixValid){set({error:t('wtPrefixInvalid'),notice:''});return}
                  if(!wtDirValid){set({error:t('wtDirInvalid'),notice:''});return}
                  if(!nameValid){set({error:t('wtNameInvalid'),notice:''});return}
                  ask('wtCreate',finalName,{snapshot:wt.snapshot,createPrefix:prefix,directory:wtDirectory().directory})
                },!full||!prefixValid||!nameValid||!wt.snapshot||!wtDirValid,'active')),
              h('div',{className:'row'},h('strong',{className:'grow'},t('wtTitle')+' · '+trees.length),
                overCount>0&&h('span',{className:'wtSizeAlert',role:'status'},t('wtSizeSummary',{count:overCount})),
                s.wtScanned&&h('span',{className:'sub'},t('wtSize')+' · '+size(trees.reduce((n,item)=>n+(item.bytes||0),0))+(trees.some(item=>item.partial||item.missing)?' · '+t('wtPartial'):''))),
              trees.length===0?h('div',{className:'placeholder'},t('wtNone')):trees.map(tree=>{
                const shown=tree.branch||t('wtDetached')
                const switchTitle=pendingInteraction?t('wtSwitchIdle'):!full?t('wtListOnly'):!tree.canSwitch?t('wtNoSwitchReason'):t('wtSwitch')
                const transferTitle=!full?t('wtListOnly'):wtMessage(tree.transferReason)||t('wtTransfer')
                const removeTitle=!full?t('wtListOnly'):wtMessage(tree.removeReason)||t('wtRemove')
                const switchDisabled=!full||!wt.snapshot||!tree.canSwitch||busy||!!pendingInteraction
                const transferDisabled=!full||!wt.snapshot||!tree.canTransfer||busy
                const removeDisabled=!full||!wt.snapshot||!tree.canRemove||busy
                return h('section',{key:tree.id,className:'wtCard'+(tree.current?' current':''),'data-wt-id':tree.id},
                  h('div',{className:'row wtTitleRow'},
                    h('strong',{className:'grow clip',title:shown},shown),
                    tree.main&&h('span',{className:'wtBadge'},t('wtMain')),
                    tree.current&&h('span',{className:'accent wtBadge'},t('wtCurrent')),
                    tree.bound>0&&h('span',{className:'ok wtBadge'},t('wtBound',{count:tree.bound})),
                    tree.locked&&h('span',{className:'bad wtBadge'},t('wtLocked')),
                    tree.missing&&h('span',{className:'bad wtBadge'},t('wtMissing')),
                    tree.dirty&&h('span',{className:'bad wtBadge'},t('wtDirty')),
                    overLimit(tree)&&h('span',{className:'wtSizeOver wtBadge',role:'note','data-wt-size-over':''},t('wtSizeOver')),
                    s.wtScanned&&tree.partial&&h('span',{className:'sub wtBadge'},t('wtPartial'))),
                  h('div',{className:'mono box'},tree.path),
                  h('div',{className:'row sub wtMeta'},
                    tree.head&&h('code',{title:tree.head},tree.head.slice(0,8)),
                    tree.ahead>0&&h('span',null,t('wtAhead',{count:tree.ahead})),
                    s.wtScanned&&!tree.missing&&typeof tree.bytes==='number'&&h('span',{title:tree.bytes.toLocaleString()+' B'},size(tree.bytes))),
                  full&&!tree.main&&tree.removeReason&&h('div',{className:'sub wtReason'},t('wtRemove')+' · '+t('wtBlocked')+removeTitle),
                  full&&!tree.main&&tree.transferReason&&h('div',{className:'sub wtReason'},wtMessages.get(tree.transferReason)==='wtReasonSynced'?transferTitle:t('wtTransfer')+' · '+t('wtBlocked')+transferTitle),
                  h('div',{className:'row wtActions'},
                    actionButton('wtSwitch','wtSwitch',tree,switchDisabled,'active',switchTitle),
                    actionButton('wtTransfer','wtTransfer',tree,transferDisabled,'active',transferTitle),
                    actionButton('wtRemove','wtRemove',tree,removeDisabled,'bad',removeTitle)))
              }))))
      }
      function reviewPanel(){
        const review=s.review
        if(!review||!data)return null
        const stale=review.snapshot!==data.snapshot
        const findings=review.findings||[]
        return h('section',{className:'aiReviewPanel','data-review-snapshot':review.snapshot,role:'region','aria-label':t('aiReview')},
          h('div',{className:'row'},h('strong',{className:'grow'},t('aiReview')),
            h('span',{className:'prBadge'},t(review.staged?'aiReviewStaged':'aiReviewWorktree')),
            stale&&h('span',{className:'prBadge failure'},t('aiReviewStale')),
            btn(t('aiReviewRerun'),openCodeReview,false,'active')),
          stale&&h('p',{className:'bad'},t('aiReviewStaleHint')),
          review.summary&&h('div',{className:'box'},h('strong',null,t('aiReviewSummary')),h('p',{className:'findingBody'},review.summary)),
          h('p',{className:'sub'},t('aiReviewFindings')+' · '+findings.length),
          findings.length===0&&h('p',{className:'sub'},t('aiReviewNoFindings')),
          findings.length>0&&h('div',{className:'findingList'},findings.map((finding,index)=>{
            const active=s.findingFocus&&s.findingFocus.index===index&&!stale
            const group=reviewGroupFor(finding.path,!!review.staged)
            const filtered=!!(s.detail?.ignoreWhitespace&&s.detail.path===finding.path)
            const fixDisabled=stale||!group||filtered||busy
            const fixTitle=stale?t('aiReviewStaleHint'):!group?t('reviewFileMissing'):filtered?t('selectionUnsupported'):t('requestFix')
            return h('div',{key:String(index),className:'findingRow'+(active?' active':''),'data-finding-index':String(index),'data-finding-path':finding.path,'data-finding-side':finding.side,'data-finding-line':String(finding.line),'data-severity':finding.severity},
              h('div',{className:'findingHead'},
                h('span',{className:'sevBadge '+finding.severity},t('severity'+finding.severity[0].toUpperCase()+finding.severity.slice(1))),
                h('code',null,finding.path+':'+finding.line+' · '+t(finding.side==='old'?'sideOld':'sideNew')),
                h('strong',null,finding.title),
                btn(t('locateFinding'),()=>locateFinding(finding,index),stale||!group,'findingAction'),
                btn(t('requestFix'),()=>openFixConfirm(finding,index),fixDisabled,'active',fixTitle)),
              finding.body&&h('p',{className:'findingBody'},finding.body))
          })))
      }
      function reviewActionPanel(ask){
        const action=ask.action,req=ask.reviewRequest||{},meta=ask.reviewMeta||{}
        if(action==='codeReview'){
          const hasStaged=!!data?.staged?.length
          const files=(hasStaged?data.staged:data?.modified||[]).map(file=>t(hasStaged?'aiReviewStaged':'aiReviewWorktree')+' · '+file.path)
          return h('section',null,h('strong',null,t('aiReview')),
            h('div',{className:'mono box'},t('aiReviewScope')+' · '+t(hasStaged?'aiReviewStaged':'aiReviewWorktree')+'\n'+t('reviewSnapshot')+' · '+req.snapshot+'\n'+t('aiReviewLanguage')+' · '+req.language+(req.excludePatterns?'\n'+t('aiReviewExclude')+' · '+req.excludePatterns:'')),
            h('p',{className:'sub'},t(data?.staged?.length?'aiReviewStagedHint':'aiReviewWorktreeHint')),
            files.length>0&&h('div',{className:'mono box'},files.join('\n')),
            h('div',null,h('strong',null,t('aiReviewRules')),h('pre',{className:'box reviewRules'},req.rules||t('aiReviewNoRules'))),
            h('p',{className:'bad'},t('aiReviewPrivacy')),
            row(btn(t('cancel'),back),h('button',{type:'button',className:'active','data-confirm-action':'codeReview',onClick:()=>load(s.tab,s.ask)},t('confirm')+' · '+t('aiReviewStart'))))
        }
        if(action==='conflictHelp'){
          return h('section',null,h('strong',null,t('conflictAiTitle')),
            h('div',{className:'mono box'},t('reviewTarget')+' · '+req.path+'\n'+t('reviewSnapshot')+' · '+req.snapshot+'\n'+t('aiReviewLanguage')+' · '+req.language+(req.excludePatterns?'\n'+t('aiReviewExclude')+' · '+req.excludePatterns:'')),
            h('p',{className:'bad'},t('conflictAiPrivacy')),
            row(btn(t('cancel'),back),h('button',{type:'button',className:'active','data-confirm-action':'conflictHelp',onClick:()=>load(s.tab,s.ask)},t('confirm')+' · '+t('conflictAi'))))
        }
        const mode=req.mode||meta.mode
        const modeLabel=mode==='selection'?t('reviewSendSelection'):mode==='fix'?t('reviewSendFix'):mode==='conflict'?t('reviewSendConflict'):String(mode||'')
        const target=req.path+(req.side?' · '+t(req.side==='old'?'sideOld':'sideNew'):'')+(req.line?' · '+req.line+(req.endLine&&req.endLine!==req.line?'–'+req.endLine:''):'')
        const privacy=mode==='conflict'?t('conflictAskPrivacy'):t('reviewSendPrivacy')
        return h('section',null,
          h('strong',null,t('reviewSend')+(modeLabel?' · '+modeLabel:'')),
          h('div',{className:'mono box'},t('reviewMode')+' · '+modeLabel+'\n'+t('reviewTarget')+' · '+target+'\n'+t('reviewSnapshot')+' · '+req.snapshot+(mode!=='conflict'?'\n'+t('selectionSource')+' · '+t(req.staged?'aiReviewStaged':'aiReviewWorktree'):'')),
          mode==='selection'&&h('div',{className:'reviewPreview'},h('strong',null,t('selectionPreview')),h('pre',{'data-send-preview':'','aria-label':t('selectionPreview')},req.value??'')),
          mode==='fix'&&h(R.Fragment,null,
            h('div',null,h('strong',null,req.name||t('fixRequestTitle')),h('p',{className:'findingBody'},req.body||'')),
            req.value!==undefined&&h('div',{className:'reviewPreview'},h('strong',null,t('selectionPreview')),h('pre',{'data-send-preview':'','aria-label':t('selectionPreview')},req.value))),
          h('p',{className:'bad'},privacy),
          row(btn(t('cancel'),back),h('button',{type:'button',className:'active','data-confirm-action':'reviewSend',onClick:()=>load(s.tab,s.ask)},t('confirm')+' · '+modeLabel)))
      }
      function body() {
        if(s.ask)return review()
        if(s.page==='repositories')return picker()
        if(s.page==='identity')return profile()
        if(!data)return h('section',{className:'placeholder'},busy?t('busy'):btn(t('reload'),open))
        if(s.commit&&s.detail)return h('div',{className:'standalone'},preview())
        if(s.commit&&s.tab!=='history')return commitView()
        if(s.menu||s.tab==='stashTab')return actions()
        if(s.tab==='compare')return compareView()
        if(s.tab==='ai')return aiView()
        if(s.tab==='pr')return prView()
        if(s.tab==='worktrees')return worktrees()
        return s.tab==='status'?status():s.tab==='branches'?branches():history()
      }
      const wide=s.tab==='status'&&!depth||s.tab==='history'&&!depth||(s.tab==='compare'||s.tab==='ai')&&!depth||s.commit&&s.detail
      return h('div',{ref:pane,className:'acgit',style:{'--diff-size':prefs.diffFont+'px'},'data-wrap':prefs.wrap?'yes':undefined,role:'region','data-branchlight-git-view':pendingInteraction?undefined:'','aria-label':t('title'),onKeyDown:e=>{
        if(e.key==='Escape'&&depth&&!busy){e.stopPropagation();back()}
      }},h('style',null,css),!pendingInteraction&&h('style',null,gitViewCss),h('div',{className:wide?'content wide':'content'},
          h('header',null,row(h('h1',null,t('sessionTitle')),
            sessionId&&!s.ask&&btn(t('repositories'),()=>task(async()=>{const info=await call({action:'repositories'});if(info.workspace!==s.workspace)set({...initial,data:null});set({...closed,...info,page:'repositories'})})),
            sessionId&&!s.ask&&btn(t('remoteManage'),()=>task(credentials)),sessionId&&!s.ask&&btn('↻ '+t('refresh'),()=>data?load():open()),
            sessionId&&!s.ask&&h('label',{className:'autoRefresh',title:t('refreshPaused')},h('input',{type:'checkbox',checked:autoRefresh,disabled:busy,onChange:e=>setAutoRefresh(e.target.checked)}),t('autoRefresh')+' · '+t('refreshSeconds',{seconds:prefs.workbenchSeconds})),
          ),
            data&&h('div',{className:'row sub'},h('span',{className:'grow clip',title:data.root},data.root),(depth||s.tab!=='status')&&data.branch&&h('strong',{className:'accent'},data.branch),(depth||s.tab!=='status')&&data.upstream&&h('span',null,data.upstream,'  ↑ ',data.ahead,'  ↓ ',data.behind))),
          depth?h('div',{className:'toolbar'},btn('← '+t('back'),back)):data&&!data.empty&&h('nav',{'aria-label':t('title')},...prefs.tabLayout.filter(k=>!k.startsWith('-')||k==='-'+s.tab).map(id=>{
            const k=id.replace(/^-/,'')
            return h('button',{key:k,type:'button',disabled:busy,'aria-current':k===s.tab?'page':undefined,onClick:()=>load(k)},t(k)+(k==='stashTab'&&data.stashes.length?' · '+data.stashes.length:''))
          })),
          busy&&h('progress',{'aria-label':t('busy')}),s.error&&h('div',{className:'notice bad',role:'alert'},s.error),s.notice&&h('div',{className:'notice ok',role:'status'},s.notice),
          sessionId?body():h('section',{className:'placeholder'},t('selectSession'))))
    }
    return {inject:['slots','locale','connection','layout','sidebarRightTabs','sidebarRight'],parsePatch,buildFileTree,mergeHistory,compareBranches,changedCount,Panel:SessionWorkbench,SessionWorkbench,ReviewPanel,GeneralSettings,apply(ctx){
      for(const [i,lang] of ['zh','en'].entries())ctx.effect(()=>ctx.locale.register('branchlightGit',lang,Object.fromEntries(Object.entries(labels).map(([k,v])=>[k,v[i]]))))
      const id='branchlight-git',t=ctx.locale.bind('branchlightGit')
      // The host restores each session's last selected View. Scope this View's
      // id to the current page load so a saved Git selection cannot replace
      // Chat after reopening DSH; explicit Git clicks still persist for this run.
      const viewId=`${id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8).padEnd(6,'0')}`
      let refreshTicket=0
      // DSH 0.4.0-rc.1 caches View labels in a closure and exposes no refresh API.
      // A same-tick register/dispose of a removable entry makes its public slot
      // subscription rebuild labels without replacing or remounting our View.
      refreshGitTabLabel=()=>{
        if(typeof ctx.slots?.register!=='function')return
        let dispose
        try{
          dispose=ctx.slots.register({name:'conversation.view',id:`${viewId}-refresh-${++refreshTicket}`,order:Number.MAX_SAFE_INTEGER,label:()=>t('sessionTitle')},()=>null)
        }catch{return}
        try{dispose?.()}catch{}
      }
      function HeaderGitChanges({sessionId}){
        const prefs=preferences.useValues()
        R.useEffect(()=>{
          let stopped=false,busy=false,timer
          const abort=new AbortController()
          resetChangedCount(sessionId)
          if(!prefs.showCount||!prefs.headerRefresh)return
          const rpc=request=>ctx.connection.rpc.call('/api','branchlight-git/operate',{sessionId,request},abort.signal)
          const tick=async()=>{
            if(stopped||busy||document.visibilityState!=='visible')return
            busy=true
            try{
              let r=await rpc({action:'repositories'})
              if(!r.ok)return
              const {workspace,repos}=r.value
              const repo=readRepo(sessionId,workspace,repos)
              r=await rpc({action:'status',repo,workspace})
              if(!stopped&&r.ok)reportChangedCount(r.value,sessionId)
            }catch{}
            finally{busy=false}
          }
          const schedule=()=>{
            clearInterval(timer);timer=undefined
            if(document.visibilityState==='visible'){void tick();timer=setInterval(()=>{void tick()},prefs.headerSeconds*1000)}
          }
          schedule()
          document.addEventListener('visibilitychange',schedule)
          return ()=>{stopped=true;clearInterval(timer);document.removeEventListener('visibilitychange',schedule);abort.abort()}
        },[sessionId,prefs.showCount,prefs.headerRefresh,prefs.headerSeconds])
        return null
      }
      function ConversationGit({sessionId,useSessionStatus}){
        const pendingInteraction=useSessionStatus?.(snapshot=>!!snapshot.get(sessionId)?.pendingInteraction)
        return h(SessionWorkbench,{key:sessionId,sessionId,ctx,GitIcon,pendingInteraction})
      }
      function GitIcon({size,active}){
        return h('svg',{width:size,height:size,viewBox:'0 0 20 20',fill:'none',stroke:'currentColor',strokeWidth:active?2:1.6,'aria-hidden':true},
          h('path',{d:'M5 6v8m0-1c0-5 10-1 10-7'}),h('circle',{cx:5,cy:4,r:2.2}),h('circle',{cx:5,cy:16,r:2.2}),h('circle',{cx:15,cy:4,r:2.2}))
      }
      const reviewId='dsh-branchlight-git/review',reviewKind='branchlight-git-review'
      function HeaderReviewButton(){
        const open=()=>{try{ctx.sidebarRight.openTab(reviewKind)}catch{}}
        return h(R.Fragment,null,h('style',null,reviewTriggerCss),
          h('button',{type:'button',className:'branchlight-review-trigger',title:t('reviewTitle'),'aria-label':t('reviewTitle'),onClick:open},h(GitIcon,{size:16})))
      }
      ctx.effect(()=>ctx.sidebarRightTabs.register({id:reviewId,kind:reviewKind,title:()=>t('reviewTitle'),
        guide:[{id:reviewId,order:50,title:()=>t('reviewTitle'),description:()=>t('reviewGuide')}]}),'branchlight-git: review tab')
      ctx.slots.inject('sidebar.right.pane.tab',()=>ctx.slots.register({name:'sidebar.right.pane.tab',key:reviewId,locale:'branchlightGit'},props=>h(ReviewPanel,{...props,ctx,GitIcon})))
      settings.register(ctx,id,GitIcon,css)
      ctx.slots.inject('conversation.session.header.utilities',()=>ctx.slots.register({name:'conversation.session.header.utilities',id:`${id}-changes`,order:10},HeaderGitChanges))
      ctx.slots.inject('conversation.session.header.utilities',()=>ctx.slots.register({name:'conversation.session.header.utilities',id:`${id}-review`,order:20},HeaderReviewButton))
      ctx.slots.inject('conversation.view',()=>ctx.slots.register({name:'conversation.view',id:viewId,order:40,label:()=>displayedTabCount===undefined?t('sessionTitle'):t('sessionTabCount',{count:displayedTabCount}),locale:'branchlightGit'},ConversationGit))
    }}
}

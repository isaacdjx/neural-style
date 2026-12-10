# 副本工坊开发路线图

给后续实现用。规格以 [SPEC.md](SPEC.md) 为准，尤其是 `instance_forge_v1` 的字段和导出 Prompt 模板。不要接模型 API。未在协议里出现的旧数据必须原样保留。

初始化已经完成，不要重做：

- [x] Vite + React 18 + TypeScript 工程，`npm run build` 与 `npm run typecheck` 可以通过
- [x] Tailwind CSS 与 shadcn/ui（`components.json`、`src/components/ui/button.tsx`、`cn`）
- [x] Zustand 工作台状态：`src/stores/workspace.ts`
- [x] Dexie 表结构草稿：`src/lib/db.ts`（worlds / places / characters / storyNodes / snapshots）
- [x] Zod schema 与导出模板常量：`src/protocol/`
- [x] 占位工作台：电脑三栏，手机顶栏 + 剧情流 + 底栏
- [x] PWA 插件与 192/512 图标占位

下面每一项都可以单独勾选。做完一项再做下一项，并跑 `npm run typecheck` 与 `npm run build`。

## Phase 1：核心闭环

目标：能创建「世界一」，导出 Prompt，把一份合法 JSON 确认后写入，并在剧情流里看到新段。

### 当前副本

- [ ] 在 `useWorkspace` 增加 `currentWorldId: string | null`
- [ ] `WorldLibrary` 提供创建表单：名称、简介、规则列表、全局状态键值、阶段、通关目标
- [ ] 写入 `db.worlds`。每条规则有自己的 id，初始 `status` 为 `open`
- [ ] 列出已有副本，点击后切换 `currentWorldId`
- [ ] 顶栏折叠态显示当前副本名、阶段、目标一句话。没有副本时保持现在的「尚未创建副本」
- [ ] 顶栏展开态（点击抬头）显示规则全文和全局状态。先做简单展开，不必做动效库

### 导出 Prompt

- [ ] 上下文选择：至少能勾选「全部规则 / 指定人物 / 指定地点 / 最近 2 段剧情」
- [ ] 把勾选结果格式化成可读文本，调用已有的 `buildExportPrompt`
- [ ] 推进指令来自桌面端协议中枢的文本框，以及手机底栏中间的输入框（两端写同一份 Zustand 草稿）
- [ ] `navigator.clipboard.writeText` 复制完整 Prompt。权限失败时给出可手动复制的文本，不要静默失败
- [ ] 启用协议中枢和底栏上现在禁用的「导出 Prompt」

### 导入

- [ ] 实现 `parseProtocolText`，三步都要有：
  1. 优先提取 ` ```json ` 代码块；没有代码块时取第一个 `{` 到最后一个 `}`
  2. `jsonrepair` 修复多余逗号、未转义换行等常见错误
  3. `instanceForgeV1Schema.safeParse`。失败时错误信息要带字段路径
- [ ] 优先 `navigator.clipboard.readText`。读不到时提供一个文本框，让用户自己粘贴
- [ ] 解析成功后先弹出确认，列出将写入的世界字段、地点条数、人物条数、是否追加剧情。用户取消则不写库
- [ ] 确认后按 id 做增量合并：
  - `world_update`：只覆盖出现的字段；`rules_add` 追加，不删旧规则；`global_stats` 按键合并
  - `maps_upsert` / `characters_upsert`：id 已存在则补丁，不存在则新建。`panel_patch`、`items_add` 只增改，不删除未提到的键或物品
  - `story_append`：新节点，`sortOrder` 为当前副本最大值 + 1
- [ ] 启用「粘贴导入」。这一阶段用清单确认即可，彩色字段 Diff 留到 Phase 3
- [ ] 用 SPEC 里的示例 JSON（包在 markdown 代码块中，并故意加一个尾逗号）做一次手工验收：修复、校验、确认后能入库

### 剧情流

- [ ] 按 `sortOrder` 列出当前副本的 `storyNodes`
- [ ] 每张卡片显示章节标题、阶段、正文（Markdown 只读即可）、`change_summary`
- [ ] 正文里出现的已建档人名、地名先不要做点击（Phase 2）
- [ ] 没有节点时保留现在的空状态说明

### Phase 1 验收

- [ ] 空库可以创建世界一并在顶栏看到名称
- [ ] 导出得到的文本包含规格中的四条输出要求，且上下文和推进指令已被替换进去
- [ ] 粘贴示例 JSON 后，剧情流出现新段，人物面板和地点能在侧栏看到
- [ ] 刷新页面后数据仍在（IndexedDB）
- [ ] 取消确认时数据库不变

## Phase 2：编辑与面板

### 手机抽屉

- [ ] 用 shadcn Drawer（vaul）替换 `AppShell` 里手写的底部面板
- [ ] 底栏左侧按钮能在「人物 / 地图 / 线索」之间切换。线索先展示地点上的 `clues`
- [ ] 抽屉打开时不卸载中间的剧情流

### 人物面板

- [ ] 自定义键值的增删改。不要写死等级、理智等字段名
- [ ] 物品、技能标签的增删。技能目前只在本地 `Character.skills`，协议 v1 示例没有 `skills_add`，不要假装协议会更新它
- [ ] 立绘位预留，上传走下面的图片压缩
- [ ] 协议 `panel_patch` 与手动编辑走同一套合并函数，避免两套逻辑

### 正文里的名字

- [ ] 渲染正文时高亮当前副本已建档的人物名和地名。长名字优先，避免短名先匹配掉长名
- [ ] 点击人物名，从底部滑出该角色的半屏面板，不跳转、不打断阅读位置

### 地图与图片

- [ ] 地点的名称、描述、线索、`imagePrompt` 可编辑
- [ ] 一键复制 `imagePrompt`
- [ ] 从相册或本地选图时，用 `browser-image-compression` 压成 WebP，长边不超过 1280px，单张大约 150KB–300KB，再写入 `image` / `portrait` Blob
- [ ] 显示用 `URL.createObjectURL`，组件卸载时 `revokeObjectURL`

### 剧情编辑

- [ ] 点击正文进入编辑并保存回 `storyNodes`
- [ ] 删除节点、拖动或按钮重排 `sortOrder`
- [ ] 在任意节点后插入一段手写正文

### 电脑端

- [ ] 左侧是世界 / 地图 / 人物目录，中间是剧情流和编辑器，右侧是当前人物面板加协议中枢
- [ ] 选中人物时，右侧面板跟手机抽屉是同一组件

### Phase 2 验收

- [ ] 手机宽度下，底栏能打开人物、地图，点人名能从底部滑出对应面板
- [ ] 改一个自定义属性并刷新，值还在
- [ ] 一张大于 1280px 的图入库后，Blob 的长边不超过 1280，类型是 WebP
- [ ] 离开页面后不再泄漏 object URL（可以在开发工具里看 `URL.createObjectURL` 是否成对 revoke）

## Phase 3：体验完善

### 导入前 Diff

- [ ] 确认弹窗改成字段级对比：新增为绿色，修改为黄色，未变化的字段不显示
- [ ] 对照对象是 IndexedDB 里的当前副本，不是空对象
- [ ] 用户不确认就绝不写入

### 快照与撤销

- [ ] 每次确认导入之前，把该副本的世界、地点、人物、剧情写入 `snapshots`
- [ ] 提供「撤销上次导入」，恢复最近一份快照并删掉这份快照记录
- [ ] 快照失败时不要继续写入新数据

### 整包同步

- [ ] 用 JSZip 导出 `.zip`：一份 JSON（四个实体）加上图片文件，图片用稳定文件名引用
- [ ] 导入 zip 前先说明将覆盖或合并哪些副本，确认后写入
- [ ] 坏 zip、缺 JSON、图片引用落空时给出明确错误，不要写一半

### PWA

- [ ] 核对 `vite.config.ts` 里的名称、主题色、`display: standalone`
- [ ] 替换 `public/pwa-192.png` 与 `public/pwa-512.png` 为正式图标，保留 maskable 安全边距
- [ ] 生产构建后断网仍能打开已缓存的壳
- [ ] 在 README 写明手机「添加到主屏幕」的入口（至少覆盖 iOS Safari 与 Android Chrome）

### Phase 3 验收

- [ ] 一份会修改已有人物属性的 JSON，在确认前能看出旧值和新值，取消后旧值不变
- [ ] 确认导入后可以一键回到导入前
- [ ] 导出的 zip 在清空本地库后能导回，正文、面板和图片都在
- [ ] `npm run build` 产出的 `dist` 包含 manifest 与 service worker

## 这一版明确不做

- 不调用 Grok、Gemini 或其他模型 API
- 不做 GitHub Gist、私有仓库或 WebDAV 同步（规格里的 V2）
- 不改 `instance_forge_v1` 的字段名。本地多出来的技能等字段，不要写进协议，除非规格先改

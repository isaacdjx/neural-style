# 副本工坊（InstanceForge）

本地优先的副本流互动小说工作台。剧情、人物面板、地图和图片都留在浏览器里，不调用模型 API。

推进一轮的方式是剪贴板闭环：把当前上下文打成带协议的 Prompt 复制出去，贴到 Grok、Gemini 或反重力；再把模型返回的 JSON 贴回来，确认后写入本地库。电脑上做深度编辑，手机浏览器可以添加到主屏幕，当一个离线可用的小应用来用。

完整产品方案和技术方案见 [docs/SPEC.md](docs/SPEC.md)。分阶段任务见 [docs/ROADMAP.md](docs/ROADMAP.md)。

## 核心闭环

1. **建库**：写下副本规则、初始人物和核心地图。
2. **打包导出**：勾选上下文，加上这一步想做的事，一键复制 Prompt。
3. **外部生成**：把 Prompt 贴到外部模型，拿回 `instance_forge_v1` JSON。
4. **解析入库**：粘贴整段回复，抽出 JSON，确认变更后再更新剧情、人物、地图和生图提示词。
5. **手动精修**：直接改正文、改人物数值、上传设定图，然后进入下一轮。

协议只提交新增或变化的字段，没提到的旧设定保持原样。

## 技术栈

| 层级 | 选型 |
| --- | --- |
| 界面 | React 18、TypeScript、Vite |
| 样式与组件 | Tailwind CSS、shadcn/ui |
| 状态 | Zustand |
| 本地库 | Dexie.js（IndexedDB） |
| 可安装与离线 | vite-plugin-pwa |
| 导入校验 | Zod |
| 后续阶段会用到 | jsonrepair、browser-image-compression、JSZip |

后三个包已经装上，分别留给协议容错解析、图片压缩和整包导入导出。这一版还没有接上具体功能。

## 本地开发

需要 Node.js 22 或更新版本。

```bash
npm install
npm run dev
```

`npm run dev` 会打印本地地址，用浏览器打开即可。

```bash
npm run typecheck   # 只做类型检查
npm run build       # 类型检查并产出 dist/
npm run preview     # 预览构建结果
```

静态文件可以放到 Vercel、Cloudflare Pages 或 GitHub Pages。不需要服务器。

## 目录

```text
src/
  components/layout/   工作台壳：顶栏、侧栏、手机底栏
  components/ui/       shadcn/ui 组件
  lib/db.ts            Dexie 表：世界、地点、人物、剧情、快照
  modules/worlds/      世界 / 副本库
  modules/maps/        地图与设定图
  modules/characters/  人物与动态面板
  modules/story/       剧情流
  modules/protocol/    协议中枢界面
  protocol/            instance_forge_v1 的 schema、导出模板、解析入口
  stores/workspace.ts  当前目录和抽屉开关
docs/SPEC.md           产品与技术方案
docs/ROADMAP.md        Phase 1–3 可勾选任务
```

当前界面是工作台骨架：电脑端三栏，手机端上中下加底栏。创建副本、导出、导入、编辑和图片都还没做，对应任务在路线图里。

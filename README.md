# 副本工坊（InstanceForge）

本地优先的副本流互动小说工作台。剧情、人物面板、地图和图片都留在浏览器里，不调用模型 API。

推进一轮的方式是剪贴板闭环：把当前上下文打成带协议的 Prompt 复制出去，贴到 Grok、Gemini 或反重力；再把模型返回的 JSON 贴回来，确认后写入本地库。电脑上做深度编辑，手机浏览器可以添加到主屏幕，当一个离线可用的小应用来用。

完整产品方案和技术方案见 [docs/SPEC.md](docs/SPEC.md)。分阶段任务见 [docs/ROADMAP.md](docs/ROADMAP.md)。

## 层级

打开应用先到**书籍列表**。点一本书进入这本书：看大世界元设定，并看到这本书下的小世界。建立小世界时再填写它的元设定。每个小世界都可以进入；进入之后才编辑剧情、地图和设定，并选择这本书里的人物进入该世界。新建和编辑都从列表上的入口打开，不把表单铺在列表下面。

原来平铺的副本会自动收进「默认书籍」，作为小世界保留，包括已经建好的世界。书名和元设定可以再改。

## 核心闭环

进入某个小世界之后：

1. **建库**：写下这个世界的规则、初始人物和核心地图。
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
| 协议容错 | jsonrepair |
| 图片压缩 | browser-image-compression |
| 整包同步 | JSZip |

## 本地开发

需要 Node.js 22 或更新版本。

```bash
npm install
npm run dev
```

`npm run dev` 会打印本地地址，用浏览器打开即可。开发服务器在站点根路径运行。

`npm run build` 按 GitHub Pages 项目站打包，资源前缀是 `/neural-style/`。线上地址是 https://isaacdjx.github.io/neural-style/ 。应用没有前端路由，刷新这个地址会回到同一页。

```bash
npm run typecheck   # 只做类型检查
npm run build       # 类型检查并产出 dist/
npm run preview     # 预览构建结果
```

静态文件可以放到 Vercel、Cloudflare Pages 或 GitHub Pages。不需要服务器。

## 添加到主屏幕

生产构建会生成 manifest 和 service worker。用手机浏览器打开已部署的地址后，可以把它当成离线应用。

iOS Safari：点底部分享按钮，选择「添加到主屏幕」，再点「添加」。

Android Chrome：点右上角菜单，选择「安装应用」或「添加到主屏幕」。

## 数据

GitHub 上只有这个应用本身。书籍、小世界、人物、地图、剧情和图片由用户放在自己的文件夹里，格式见 [docs/LIBRARY.md](docs/LIBRARY.md)。顶栏「数据」可以选择文件夹并加载；没选文件夹时，仍使用浏览器里的 IndexedDB。已经在浏览器里的库可以写入所选文件夹。

电脑上的 Chrome / Edge 能记住这个文件夹，之后的编辑会写回文件夹。手机浏览器通常不能持续写入所选文件夹，可以用「导入文件夹」读进浏览器库，或用进入小世界后的项目包 zip。

导入协议前会显示字段差异，确认后才会写入，并可以用「撤销上次导入」回到写入前。项目包是 zip，里面有 `instanceforge.json` 和图片文件。旧的项目包仍能导入，里面的副本会归进一本书。

这一版不调用模型 API，也不做 Gist 或 WebDAV 同步。

## 目录

```text
src/
  components/layout/   工作台壳：顶栏、侧栏、手机底栏
  components/ui/       shadcn/ui 组件
  lib/db.ts            Dexie 表：书籍、小世界、地点、人物、剧情、快照
  lib/libraryFiles.ts  文件夹格式的读写
  modules/books/       书籍与小世界列表
  modules/worlds/      进入世界后的小世界元设定
  modules/maps/        地图与设定图
  modules/characters/  人物与动态面板
  modules/story/       剧情流
  modules/protocol/    协议中枢界面
  protocol/            instance_forge_v1 的 schema、导出模板、解析入口
  stores/workspace.ts  当前目录和抽屉开关
docs/LIBRARY.md        数据目录格式
docs/SPEC.md           产品与技术方案
docs/ROADMAP.md        Phase 1–3 可勾选任务
```

还没进入小世界时，页面是书籍或这本书下的小世界。进入之后，电脑端是三栏工作台，手机端是顶栏、剧情流和底栏。阶段任务的完成情况见路线图。

# 数据目录

副本工坊的页面代码在 GitHub 上。用户的书籍、小世界、人物、地图、剧情和图片不在仓库里，也不打进构建产物。它们放在用户自己指定的文件夹中。

当前格式名是 `instanceforge-library`，版本号是 **1**。应用只读取这个版本。以后如果格式要改，会提高版本号，并在读取旧目录时升级，而不是让旧文件失效。

没选择文件夹时，应用继续使用浏览器 IndexedDB，原来的书不会被清掉。选择文件夹并加载之后，编辑写回这个文件夹。把浏览器库写入文件夹，是按 id 覆盖或新增；写入前会先换掉目录里的 `books/`，文件夹里与这个格式无关的其他文件会留着。

快照只留在当次打开的浏览器里，用来撤销刚导入的协议。重新从文件夹加载后，没有上一轮的撤销记录。图片以 WebP 文件放在旁边，不嵌进 JSON。

## 目录

```text
forge.json
books/<书籍 id>/book.json
books/<书籍 id>/characters/<人物 id>.json
books/<书籍 id>/characters/media/<人物 id>.webp
books/<书籍 id>/worlds/<小世界 id>/world.json
books/<书籍 id>/worlds/<小世界 id>/media/<小世界 id>.webp
books/<书籍 id>/worlds/<小世界 id>/places/<地点 id>.json
books/<书籍 id>/worlds/<小世界 id>/places/media/<地点 id>.webp
books/<书籍 id>/worlds/<小世界 id>/story/<段落 id>.json
```

id 里如果有路径里不能直接使用的字符，文件名会做百分号编码。下面的 JSON 是格式示例，不是某个人的作品。

## forge.json

```json
{
  "format": "instanceforge-library",
  "version": 1,
  "updatedAt": 0
}
```

## book.json

书籍。`premise` 是大世界元设定，可以分成许多段。换行会保留，以前写过的短设定还在这个字段里。删掉一本书时，会连同 `books/<书籍 id>/` 下面的小世界、人物、地点、剧情和图片一起删掉。`rules` 是单独维护的原设定规则，可以不写。没有这个字段的旧书照常打开，原文不会被改写。

```json
{
  "version": 1,
  "id": "book_example",
  "name": "示例书",
  "premise": "这里是大世界的元设定。",
  "rules": [{ "id": "rule_book", "text": "一条从原设定拆出的规则", "status": "open" }],
  "updatedAt": 0
}
```

## world.json

小世界的元设定。它必须放在所属书籍的 `worlds/` 下面。

```json
{
  "version": 1,
  "id": "world_example",
  "bookId": "book_example",
  "name": "示例小世界",
  "summary": "第一纪：学院初立。\n\n家族\n沈氏世代守灯。",
  "stage": "第一日",
  "goal": "找到出口",
  "rules": [{ "id": "rule_example", "text": "一条规则", "status": "open" }],
  "globalStats": { "人数": 1 },
  "imagePrompt": "misty academy courtyard at night, cinematic",
  "backgroundFile": "media/world_example.webp",
  "updatedAt": 0
}
```

`summary` 是这个小世界的完整元设定，可以分成许多段，不另开字段。以前写在简介里的文字还在 `summary`。`status` 是 `open`、`triggered` 或 `solved`。`imagePrompt` 是背景的生图提示词，`backgroundFile` 指向同级 `media/` 里用户上传的 WebP。这两个图片字段可以不写。版本仍是 1，没有背景图、只有短简介的旧目录照常打开。应用不会自己生成这张图。

项目包 zip 里，同一张图是 `images/world-<小世界 id>.webp`。`instanceforge.json` 只写 `backgroundFile`，不把图片嵌进 JSON。没有这张图的旧项目包仍可导入。

## 人物、地点、剧情

人物 JSON 在书籍的 `characters/` 下，人物属于这本书。`bio` 是人物设定，可以很长，原来的小传还在这里。`imagePrompt` 是生图提示词。`portraitFile` 为 `media/<人物 id>.webp`，没有立绘时是 `null`。`enteredWorldIds` 是已经进入的小世界，可以是空数组；还没进入任何小世界的人物也留在这本书里。`panel`、`items`、`skills` 是进入新小世界时复制的初始状态。`worldStates` 按小世界 id 分开保存这个人在该世界里的面板、物品和技能；没有这个字段的旧人物，已经进入的每个小世界会各自得到当时那一份，不会被清空。

地点 JSON 在小世界的 `places/` 下。`imageFile` 同样指向旁边的 `media/`。

剧情 JSON 在小世界的 `story/` 下，正文在 `content` 字段里。

## 电脑和手机

电脑上的 Chrome 和 Edge 可以用顶栏「数据」选择文件夹。应用会记住这个文件夹。下次打开时如果权限还在，会继续从它加载；权限失效时，界面会要求重新授权。

手机浏览器通常不能持续写入用户选的文件夹。那里可以导入一份文件夹到浏览器库，修改会留在浏览器里；要在设备之间带走数据，用进入小世界之后的项目包 zip。

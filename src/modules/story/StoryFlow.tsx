import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { useCharacters, usePlaces, useStoryNodes } from '@/hooks/useWorldData'
import { db, type StoryNode } from '@/lib/db'
import { createId } from '@/lib/ids'
import { useWorkspace } from '@/stores/workspace'

import { type StoryName } from './names'
import { StoryText } from './renderStory'

const STEPS = [
  { title: '建库', text: '写下世界规则、初始人物和核心地图。' },
  { title: '导出', text: '勾选上下文，复制带 instance_forge_v1 的 Prompt。' },
  { title: '生成', text: '粘贴到 Grok、Gemini 或反重力，拿回结构化 JSON。' },
  { title: '导入', text: '粘贴整段回复，确认变更后再写入剧情、面板和地图。' },
]

function focusCharacter(id: string) {
  const { selectCharacter, openDrawer } = useWorkspace.getState()
  selectCharacter(id)
  if (window.matchMedia('(max-width: 1023px)').matches) openDrawer('character')
}

async function moveNode(node: StoryNode, direction: -1 | 1) {
  const nodes = await db.storyNodes.where('worldId').equals(node.worldId).sortBy('sortOrder')
  const index = nodes.findIndex((item) => item.id === node.id)
  const swap = nodes[index + direction]
  if (!swap || swap.sortOrder === node.sortOrder) return
  await db.transaction('rw', db.storyNodes, async () => {
    await db.storyNodes.update(node.id, { sortOrder: swap.sortOrder })
    await db.storyNodes.update(swap.id, { sortOrder: node.sortOrder })
  })
}

async function insertAfter(node: StoryNode) {
  const nodes = await db.storyNodes.where('worldId').equals(node.worldId).sortBy('sortOrder')
  const later = nodes.filter((item) => item.sortOrder > node.sortOrder)
  await db.transaction('rw', db.storyNodes, async () => {
    for (const item of [...later].reverse()) {
      await db.storyNodes.update(item.id, { sortOrder: item.sortOrder + 1 })
    }
    await db.storyNodes.add({
      id: createId('node'),
      worldId: node.worldId,
      sortOrder: node.sortOrder + 1,
      chapterTitle: '手写段落',
      stage: node.stage,
      locationId: null,
      presentCharacterIds: [],
      content: '',
      changeSummary: [],
      nextChoices: [],
      createdAt: Date.now(),
    })
  })
}

function StoryCard({ node, names }: { node: StoryNode; names: StoryName[] }) {
  const [editing, setEditing] = useState(false)
  const [content, setContent] = useState(node.content)
  const [title, setTitle] = useState(node.chapterTitle)

  async function save() {
    await db.storyNodes.update(node.id, { content, chapterTitle: title })
    setEditing(false)
  }

  return (
    <article className="flex flex-col gap-2 rounded-lg border bg-card p-4">
      {editing ? (
        <input
          aria-label="章节标题"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="h-9 rounded-md border border-input bg-background px-2 text-sm"
        />
      ) : (
        <h3 className="text-base font-medium">{node.chapterTitle || '未命名段落'}</h3>
      )}
      {node.stage ? <p className="text-xs text-muted-foreground">{node.stage}</p> : null}
      {editing ? (
        <textarea
          aria-label="正文"
          value={content}
          rows={8}
          onChange={(event) => setContent(event.target.value)}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
      ) : (
        <div
          role="button"
          tabIndex={0}
          className="cursor-text"
          onClick={() => {
            setContent(node.content)
            setTitle(node.chapterTitle)
            setEditing(true)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') setEditing(true)
          }}
        >
          {node.content ? (
            <StoryText content={node.content} names={names} onCharacter={focusCharacter} />
          ) : (
            <p className="text-sm text-muted-foreground">点击编写正文</p>
          )}
        </div>
      )}
      {node.changeSummary.length > 0 ? (
        <ul className="border-t pt-2 text-xs text-muted-foreground">
          {node.changeSummary.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {editing ? (
          <>
            <Button size="sm" onClick={() => void save()}>
              保存正文
            </Button>
            <Button size="sm" variant="outline" onClick={() => setEditing(false)}>
              取消
            </Button>
          </>
        ) : null}
        <Button size="sm" variant="outline" onClick={() => void moveNode(node, -1)}>
          上移
        </Button>
        <Button size="sm" variant="outline" onClick={() => void moveNode(node, 1)}>
          下移
        </Button>
        <Button size="sm" variant="outline" onClick={() => void insertAfter(node)}>
          在此后插入
        </Button>
        <Button size="sm" variant="ghost" onClick={() => void db.storyNodes.delete(node.id)}>
          删除
        </Button>
      </div>
    </article>
  )
}

export function StoryFlow() {
  const worldId = useWorkspace((state) => state.currentWorldId)
  const nodes = useStoryNodes(worldId)
  const characters = useCharacters(worldId) ?? []
  const places = usePlaces(worldId) ?? []
  const names: StoryName[] = [
    ...characters.map((character) => ({ id: character.id, name: character.name, kind: 'character' as const })),
    ...places.map((place) => ({ id: place.id, name: place.name, kind: 'place' as const })),
  ]

  if (!nodes || nodes.length === 0) {
    return (
      <section className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-6" aria-labelledby="story-flow-title">
        <div>
          <h2 id="story-flow-title" className="text-lg font-semibold">
            剧情流
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {worldId
              ? '确认导入之后，每一段会变成一张卡片：章节标题、可选场景图、可编辑正文，以及段末的状态变动。现在还没有节点。'
              : '先在左侧创建一个副本。确认导入之后，剧情会按顺序出现在这里。'}
          </p>
        </div>
        <ol className="flex flex-col gap-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-3 rounded-lg border bg-card p-4">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-medium">
                {index + 1}
              </span>
              <div>
                <p className="text-sm font-medium">{step.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    )
  }

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4 sm:p-6" aria-labelledby="story-flow-title">
      <h2 id="story-flow-title" className="text-lg font-semibold">
        剧情流
      </h2>
      {nodes.map((node) => (
        <StoryCard key={node.id} node={node} names={names} />
      ))}
    </section>
  )
}

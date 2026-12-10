import type { ReactNode } from 'react'

import { splitByNames, type StoryName } from './names'

function renderInline(text: string, names: StoryName[], onCharacter: (id: string) => void): ReactNode[] {
  return splitByNames(text, names).flatMap((segment, index) => {
    if (segment.type === 'name') {
      if (segment.hit.kind === 'character') {
        return [
          <button
            key={index}
            type="button"
            className="text-primary underline decoration-primary/50 underline-offset-2"
            onClick={(event) => {
              event.stopPropagation()
              onCharacter(segment.hit.id)
            }}
          >
            {segment.hit.name}
          </button>,
        ]
      }
      return [
        <span key={index} className="text-primary">
          {segment.hit.name}
        </span>,
      ]
    }
    return segment.text.split(/(\*\*[^*]+\*\*)/g).map((part, partIndex) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={`${index}-${partIndex}`}>{part.slice(2, -2)}</strong>
      }
      return <span key={`${index}-${partIndex}`}>{part}</span>
    })
  })
}

export function StoryText({
  content,
  names,
  onCharacter,
}: {
  content: string
  names: StoryName[]
  onCharacter: (id: string) => void
}) {
  const paragraphs = content.split(/\n{2,}/)
  return (
    <div className="flex flex-col gap-2 text-sm leading-relaxed">
      {paragraphs.map((paragraph, index) => (
        <p key={index} className="whitespace-pre-wrap">
          {renderInline(paragraph, names, onCharacter)}
        </p>
      ))}
    </div>
  )
}

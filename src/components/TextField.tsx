import { type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react'

const controlClass =
  'rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground'

export function TextField({
  label,
  ...props
}: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <input className={`h-9 ${controlClass}`} {...props} />
    </label>
  )
}

export function AreaField({
  label,
  className,
  ...props
}: { label: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <textarea className={`resize-y leading-7 ${controlClass} ${className ?? ''}`} {...props} />
    </label>
  )
}

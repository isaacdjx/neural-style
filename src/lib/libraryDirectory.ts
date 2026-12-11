/** 一份可以按相对路径读写的目录。浏览器文件夹和测试用的内存目录都实现它。 */
export interface LibraryDirectory {
  readonly label: string
  readText(path: string): Promise<string | null>
  writeText(path: string, text: string): Promise<void>
  readBytes(path: string): Promise<Uint8Array | null>
  writeBytes(path: string, data: Blob | Uint8Array): Promise<void>
  /** 删掉一个文件，或递归删掉一个目录。不存在时忽略。 */
  remove(path: string): Promise<void>
  listFiles(): Promise<string[]>
}

function copyBytes(data: Uint8Array): Uint8Array {
  const copy = new Uint8Array(data.byteLength)
  copy.set(data)
  return copy
}

export function createMemoryDirectory(label = 'memory'): LibraryDirectory {
  const files = new Map<string, Uint8Array>()
  return {
    label,
    async readText(path) {
      const bytes = files.get(path)
      return bytes ? new TextDecoder().decode(bytes) : null
    },
    async writeText(path, text) {
      files.set(path, new TextEncoder().encode(text))
    },
    async readBytes(path) {
      const bytes = files.get(path)
      return bytes ? copyBytes(bytes) : null
    },
    async writeBytes(path, data) {
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(await data.arrayBuffer())
      files.set(path, copyBytes(bytes))
    },
    async remove(path) {
      const prefix = path.endsWith('/') ? path : `${path}/`
      for (const key of [...files.keys()]) {
        if (key === path || key.startsWith(prefix)) files.delete(key)
      }
    },
    async listFiles() {
      return [...files.keys()]
    },
  }
}

function isNotFound(error: unknown): boolean {
  return error instanceof DOMException && (error.name === 'NotFoundError' || error.name === 'TypeMismatchError')
}

async function walkHandle(
  directory: FileSystemDirectoryHandle,
  prefix: string,
): Promise<{ directory: FileSystemDirectoryHandle; name: string } | null> {
  const parts = prefix.split('/').filter(Boolean)
  const name = parts.pop()
  if (!name) return null
  let current = directory
  for (const part of parts) {
    try {
      current = await current.getDirectoryHandle(part)
    } catch (error) {
      if (isNotFound(error)) return null
      throw error
    }
  }
  return { directory: current, name }
}

async function ensureDirectory(directory: FileSystemDirectoryHandle, path: string): Promise<{
  directory: FileSystemDirectoryHandle
  name: string
}> {
  const parts = path.split('/').filter(Boolean)
  const name = parts.pop()
  if (!name) throw new Error('空路径')
  let current = directory
  for (const part of parts) {
    current = await current.getDirectoryHandle(part, { create: true })
  }
  return { directory: current, name }
}

async function listHandle(directory: FileSystemDirectoryHandle, prefix: string, out: string[]): Promise<void> {
  for await (const [name, handle] of directory.entries()) {
    const path = prefix ? `${prefix}/${name}` : name
    if (handle.kind === 'file') out.push(path)
    else await listHandle(handle as FileSystemDirectoryHandle, path, out)
  }
}

export function directoryFromHandle(handle: FileSystemDirectoryHandle): LibraryDirectory {
  return {
    label: handle.name,
    async readText(path) {
      const located = await walkHandle(handle, path)
      if (!located) return null
      try {
        const fileHandle = await located.directory.getFileHandle(located.name)
        return await (await fileHandle.getFile()).text()
      } catch (error) {
        if (isNotFound(error)) return null
        throw error
      }
    },
    async writeText(path, text) {
      const located = await ensureDirectory(handle, path)
      const fileHandle = await located.directory.getFileHandle(located.name, { create: true })
      const writable = await fileHandle.createWritable()
      await writable.write(text)
      await writable.close()
    },
    async readBytes(path) {
      const located = await walkHandle(handle, path)
      if (!located) return null
      try {
        const fileHandle = await located.directory.getFileHandle(located.name)
        return new Uint8Array(await (await fileHandle.getFile()).arrayBuffer())
      } catch (error) {
        if (isNotFound(error)) return null
        throw error
      }
    },
    async writeBytes(path, data) {
      const located = await ensureDirectory(handle, path)
      const fileHandle = await located.directory.getFileHandle(located.name, { create: true })
      const writable = await fileHandle.createWritable()
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(await data.arrayBuffer())
      const copy = new Uint8Array(bytes.byteLength)
      copy.set(bytes)
      await writable.write(copy.buffer)
      await writable.close()
    },
    async remove(path) {
      const located = await walkHandle(handle, path)
      if (!located) return
      try {
        await located.directory.removeEntry(located.name, { recursive: true })
      } catch (error) {
        if (isNotFound(error)) return
        throw error
      }
    },
    async listFiles() {
      const out: string[] = []
      await listHandle(handle, '', out)
      return out
    },
  }
}

type PermissionHandle = FileSystemDirectoryHandle & {
  queryPermission?: (descriptor: { mode: 'readwrite' }) => Promise<'granted' | 'prompt' | 'denied'>
  requestPermission?: (descriptor: { mode: 'readwrite' }) => Promise<'granted' | 'prompt' | 'denied'>
}

type DirectoryPicker = (options?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>

function picker(): DirectoryPicker | undefined {
  const candidate = window as Window & { showDirectoryPicker?: DirectoryPicker }
  return candidate.showDirectoryPicker
}

export async function directoryPermission(
  handle: FileSystemDirectoryHandle,
): Promise<'granted' | 'prompt' | 'denied'> {
  const target = handle as PermissionHandle
  if (typeof target.queryPermission !== 'function') return 'granted'
  try {
    return await target.queryPermission({ mode: 'readwrite' })
  } catch {
    return 'granted'
  }
}

export async function requestDirectoryPermission(
  handle: FileSystemDirectoryHandle,
): Promise<'granted' | 'prompt' | 'denied'> {
  const target = handle as PermissionHandle
  if (typeof target.requestPermission !== 'function') return directoryPermission(handle)
  try {
    return await target.requestPermission({ mode: 'readwrite' })
  } catch {
    return 'denied'
  }
}

export function canPickDirectory(): boolean {
  return typeof window !== 'undefined' && typeof picker() === 'function'
}

export function openDirectoryPicker(): Promise<FileSystemDirectoryHandle> {
  const pick = picker()
  if (!pick) throw new Error('这个浏览器不能选择并持续写入文件夹')
  return pick({ mode: 'readwrite' })
}

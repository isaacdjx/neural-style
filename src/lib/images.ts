import imageCompression from 'browser-image-compression'

/** 长边不超过 1280，压成 WebP，目标大约 150KB–300KB。不走远程 worker。 */
export async function compressImageFile(file: File): Promise<Blob> {
  const compressed = await imageCompression(file, {
    maxWidthOrHeight: 1280,
    maxSizeMB: 0.28,
    fileType: 'image/webp',
    useWebWorker: false,
    initialQuality: 0.82,
  })
  return compressed
}

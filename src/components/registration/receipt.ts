const maxSize = 2 * 1024 * 1024

export async function prepareReceipt(file: File): Promise<File> {
  if (!['image/jpeg','image/png'].includes(file.type)) throw Error('Choose a JPG or PNG payment screenshot.')
  if (file.size <= maxSize) return file
  if (file.size > 16 * maxSize) throw Error('The image is too large to process. Choose a smaller screenshot.')
  const bitmap = await createImageBitmap(file).catch(() => { throw Error('This screenshot could not be read. Choose a valid JPG or PNG image.') })
  try {
    const ratio = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
    const context = canvas.getContext('2d')
    if (!context) throw Error('Choose a JPG or PNG screenshot under 2 MB.')
    context.fillStyle = '#fff'
    context.fillRect(0,0,canvas.width,canvas.height)
    context.drawImage(bitmap,0,0,canvas.width,canvas.height)
    for (const quality of [0.88,0.75,0.6]) {
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve,'image/jpeg',quality))
      if (blob && blob.size <= maxSize) return new File([blob], 'receipt.jpg', {type:'image/jpeg'})
    }
    throw Error('The screenshot still exceeds 2 MB. Choose a smaller image.')
  } finally { bitmap.close() }
}

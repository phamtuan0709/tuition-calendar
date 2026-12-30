export function readAndCompressImage(file: File, maxDimension = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Không thể đọc file ảnh'))
    reader.onload = () => {
      const originalDataUrl = String(reader.result || '')
      const img = new Image()
      img.onerror = () => resolve(originalDataUrl)
      img.onload = () => {
        const { width, height } = img
        if (width <= maxDimension && height <= maxDimension) {
          resolve(originalDataUrl)
          return
        }
        const scale = maxDimension / Math.max(width, height)
        const targetW = Math.round(width * scale)
        const targetH = Math.round(height * scale)
        const canvas = document.createElement('canvas')
        canvas.width = targetW
        canvas.height = targetH
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(originalDataUrl)
          return
        }
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, targetW, targetH)
        ctx.drawImage(img, 0, 0, targetW, targetH)
        resolve(canvas.toDataURL('image/png'))
      }
      img.src = originalDataUrl
    }
    reader.readAsDataURL(file)
  })
}

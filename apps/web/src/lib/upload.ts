// apps/web/src/lib/upload.ts
// Supabase Storage orqali fayl yuklash

type BucketType = 'avatar' | 'place' | 'post' | 'group' | 'trip'

interface UploadResult {
  publicUrl: string
  path: string
}

export async function uploadFile(
  file: File,
  bucket: BucketType,
  onProgress?: (pct: number) => void
): Promise<UploadResult> {
  // 1. Presigned URL olish
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bucket,
      filename: file.name,
      contentType: file.type,
    }),
  })

  if (!res.ok) throw new Error('Upload URL olishda xato')
  const { data } = await res.json()

  // 2. Faylni Supabase Storage ga yuklash
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100))
      }
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({ publicUrl: data.publicUrl, path: data.path })
      } else {
        reject(new Error(`Upload xato: ${xhr.status}`))
      }
    }

    xhr.onerror = () => reject(new Error('Tarmoq xatosi'))

    xhr.open('PUT', data.signedUrl)
    xhr.setRequestHeader('Content-Type', file.type)
    xhr.send(file)
  })
}

// Rasm o'lchamini tekshirish
export function validateImage(file: File, maxMB = 10) {
  if (!file.type.startsWith('image/')) throw new Error('Faqat rasm fayllari qabul qilinadi')
  if (file.size > maxMB * 1024 * 1024) throw new Error(`Rasm hajmi ${maxMB}MB dan oshmasin`)
}

// Video o'lchamini tekshirish
export function validateVideo(file: File, maxMB = 100) {
  if (!file.type.startsWith('video/')) throw new Error('Faqat video fayllari qabul qilinadi')
  if (file.size > maxMB * 1024 * 1024) throw new Error(`Video hajmi ${maxMB}MB dan oshmasin`)
}

/** Preset avatars (Dicebear) and group covers — short URLs, no upload server required. */

export const AVATAR_PRESETS = Array.from({ length: 12 }, (_, i) => ({
  id: `av-${i}`,
  url: `https://api.dicebear.com/9.x/avataaars/svg?seed=amigo${i + 1}&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf`,
}))

export const COVER_PRESETS = [
  {
    id: 'c0',
    url: 'https://images.unsplash.com/photo-1512389142860-9c449e58a543?w=800&q=60&auto=format&fit=crop',
    label: 'Neve',
  },
  {
    id: 'c1',
    url: 'https://images.unsplash.com/photo-1482517969863-f7c461d527e0?w=800&q=60&auto=format&fit=crop',
    label: 'Presentes',
  },
  {
    id: 'c2',
    url: 'https://images.unsplash.com/photo-1543589963-3a5c1d8c7c2a?w=800&q=60&auto=format&fit=crop',
    label: 'Luzes',
  },
  {
    id: 'c3',
    url: 'https://images.unsplash.com/photo-1576919228236-a0975189e77f?w=800&q=60&auto=format&fit=crop',
    label: 'Árvore',
  },
  {
    id: 'c4',
    url: 'https://images.unsplash.com/photo-1512909006721-3d6018887383?w=800&q=60&auto=format&fit=crop',
    label: 'Família',
  },
  {
    id: 'c5',
    url: 'https://images.unsplash.com/photo-1607344645866-009c320c5ab0?w=800&q=60&auto=format&fit=crop',
    label: 'Festa',
  },
]

/** Resize an image file to a small JPEG data URL (fits Text columns). */
export function fileToDataUrl(file: File, maxSize = 256, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Falha ao ler arquivo'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Imagem inválida'))
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height))
        const w = Math.max(1, Math.round(img.width * scale))
        const h = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Canvas indisponível'))
          return
        }
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

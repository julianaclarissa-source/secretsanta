export type WishlistItem = {
  text: string
  url: string
  note: string
}

export function parseWishlist(raw?: string | null): WishlistItem[] {
  if (!raw || !raw.trim()) return []
  const t = raw.trim()
  if (t.startsWith('[')) {
    try {
      const arr = JSON.parse(t) as WishlistItem[]
      if (Array.isArray(arr)) {
        return arr.map((it) => ({
          text: it.text || '',
          url: it.url || '',
          note: it.note || '',
        }))
      }
    } catch {
      /* fall through */
    }
  }
  return t
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const urlMatch = line.match(/https?:\/\/\S+/i)
      if (urlMatch) {
        const url = urlMatch[0]
        const text = line.replace(url, '').trim() || url
        return { text, url, note: '' }
      }
      return { text: line, url: '', note: '' }
    })
}

export function wishlistToDisplayLines(raw?: string | null): string[] {
  return parseWishlist(raw).map((it) => {
    const parts = [it.text, it.url, it.note].filter(Boolean)
    return parts.join(' — ')
  })
}

export function itemsFromPaste(text: string): WishlistItem[] {
  const lines = text
    .split(/\r?\n|\t/)
    .map((l) => l.trim())
    .filter(Boolean)
  return lines.map((line) => {
    const parts = line.split(/\s*[|;]\s*/)
    if (parts.length >= 2) {
      return {
        text: parts[0] || '',
        url: /^https?:\/\//i.test(parts[1]) ? parts[1] : '',
        note: parts[2] || (!/^https?:\/\//i.test(parts[1]) ? parts[1] : ''),
      }
    }
    const urlMatch = line.match(/https?:\/\/\S+/i)
    if (urlMatch) {
      return {
        text: line.replace(urlMatch[0], '').trim() || urlMatch[0],
        url: urlMatch[0],
        note: '',
      }
    }
    return { text: line, url: '', note: '' }
  })
}

/** Curated festive emoji marks for UI chrome — replace Lucide icons. */
export const marks = {
  brand: '🎁',
  home: '🏠',
  chat: '💬',
  groups: '👥',
  profile: '✨',
  wishlist: '🎀',
  admin: '🛠️',
  bell: '🔔',
  close: '✕',
  send: '➤',
  create: '✚',
  more: '⋯',
  smile: '😊',
  trash: '🗑️',
  heart: '❤️',
  shield: '🤫',
  party: '🎉',
  cancel: '🚫',
  invite: '✉️',
  gift: '🎁',
} as const

export type MarkKey = keyof typeof marks

export function noteMark(type: string, title: string, body: string): MarkKey {
  const t = `${type} ${title} ${body}`.toLowerCase()
  if (t.includes('cancel') || type.includes('cancel') || type.includes('removed')) return 'cancel'
  if (t.includes('sorteio') || type.includes('draw') || t.includes('drawn')) return 'party'
  if (type.includes('wishlist')) return 'wishlist'
  if (type.includes('chat') || type.includes('invite')) return 'chat'
  return 'bell'
}

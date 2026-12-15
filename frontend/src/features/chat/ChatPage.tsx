import EmojiPicker, { type EmojiClickData, Theme } from 'emoji-picker-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../api/client'
import type { Group, Member } from '../../api/types'
import { marks } from '../../lib/marks'

type ChatMsg = {
  id: string
  body: string
  is_anonymous: boolean
  recipient_type: string
  recipient_id: string | null
  parent_id: string | null
  sender_label: string
  sender_id: string | null
  sender_photo_url: string | null
  created_at: string
  can_delete?: boolean
}

function parseUtc(iso: string) {
  const hasTz = /[zZ]|[+-]\d{2}:?\d{2}$/.test(iso)
  return new Date(hasTz ? iso : `${iso}Z`)
}

function formatMessageTime(iso: string) {
  const date = parseUtc(iso)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  const time = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  if (sameDay) return time
  const day = date.toLocaleDateString(undefined, { day: '2-digit', month: 'short' })
  return `${day} · ${time}`
}

function ShadowAvatar({ size = 36 }: { size?: number }) {
  return (
    <div
      className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#3a3b3c]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 40 40" width={size * 0.85} height={size * 0.85} className="opacity-90">
        <circle cx="20" cy="14" r="8" fill="#1c1d1f" />
        <ellipse cx="20" cy="34" rx="14" ry="10" fill="#1c1d1f" />
      </svg>
    </div>
  )
}

function Avatar({
  label,
  photo,
  size = 36,
  anonymous = false,
}: {
  label: string
  photo?: string | null
  size?: number
  anonymous?: boolean
}) {
  if (anonymous || label === 'Anônimo') {
    return <ShadowAvatar size={size} />
  }
  if (photo) {
    return (
      <img
        src={photo}
        alt=""
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <div
      className="grid shrink-0 place-items-center rounded-full bg-mist text-xs font-bold text-muted"
      style={{ width: size, height: size }}
    >
      {(label || '?').slice(0, 1).toUpperCase()}
    </div>
  )
}

function Composer({
  value,
  onChange,
  onSend,
  placeholder,
  disabled,
  anonymous,
  onAnonymousChange,
  showAnon,
  recipient,
  onRecipientChange,
  recipientOptions,
  showRecipient,
  autoFocus,
}: {
  value: string
  onChange: (v: string) => void
  onSend: () => void
  placeholder: string
  disabled?: boolean
  anonymous?: boolean
  onAnonymousChange?: (v: boolean) => void
  showAnon?: boolean
  recipient?: string
  onRecipientChange?: (v: string) => void
  recipientOptions?: { value: string; label: string }[]
  showRecipient?: boolean
  autoFocus?: boolean
}) {
  const [showEmoji, setShowEmoji] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
  }, [autoFocus, placeholder])

  useEffect(() => {
    if (!showEmoji) return
    function onDoc(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setShowEmoji(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [showEmoji])

  return (
    <div className="relative space-y-2" ref={wrapRef}>
      {showEmoji && (
        <div className="absolute bottom-full left-0 z-20 mb-2 rounded-xl border border-line bg-snow p-1 shadow-card">
          <div className="flex justify-end px-1 pb-1">
            <button
              type="button"
              className="rounded-full px-2 py-1 text-sm text-muted hover:bg-frost"
              onClick={() => setShowEmoji(false)}
              aria-label="Fechar emojis"
            >
              {marks.close}
            </button>
          </div>
          <EmojiPicker
            theme={Theme.LIGHT}
            width={Math.min(350, typeof window !== 'undefined' ? window.innerWidth - 32 : 320)}
            height={360}
            searchPlaceHolder="Pesquisar emoji"
            previewConfig={{ showPreview: false }}
            skinTonesDisabled
            onEmojiClick={(emoji: EmojiClickData) => {
              onChange(value + emoji.emoji)
              inputRef.current?.focus()
            }}
          />
        </div>
      )}

      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-frost px-3 py-1.5">
          <input
            ref={inputRef}
            className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted"
            placeholder={placeholder}
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                onSend()
              }
            }}
          />
          <button
            type="button"
            className="rounded-lg p-1.5 text-lg text-muted hover:bg-mist"
            onClick={() => setShowEmoji((v) => !v)}
            aria-label="Emoji"
            disabled={disabled}
          >
            {marks.smile}
          </button>
        </div>
        <button
          type="button"
          className="btn-primary grid h-10 w-10 shrink-0 place-items-center !rounded-xl !p-0 disabled:opacity-40"
          onClick={onSend}
          disabled={disabled || !value.trim()}
          aria-label="Enviar"
        >
          {marks.send}
        </button>
      </div>

      {(showAnon || showRecipient) && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {showAnon && onAnonymousChange && (
            <label className="inline-flex items-center gap-2 text-muted">
              <input
                type="checkbox"
                checked={Boolean(anonymous)}
                onChange={(e) => onAnonymousChange(e.target.checked)}
              />
              Enviar como Anônimo
            </label>
          )}
          {showRecipient && onRecipientChange && recipientOptions && (
            <select
              className="field max-w-xs bg-frost py-1.5 text-sm"
              value={recipient}
              onChange={(e) => onRecipientChange(e.target.value)}
            >
              {recipientOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  )
}

function MessageBubble({
  m,
  nested = false,
  replies,
  archived,
  onReply,
  onDelete,
}: {
  m: ChatMsg
  nested?: boolean
  replies: ChatMsg[]
  archived: boolean
  onReply: (messageId: string) => void
  onDelete: (messageId: string) => void
}) {
  return (
    <div className={nested ? 'mt-2' : ''}>
      <div className={`flex gap-2 ${nested ? 'pl-1' : ''}`}>
        <Avatar
          label={m.sender_label}
          photo={m.is_anonymous ? null : m.sender_photo_url}
          anonymous={m.is_anonymous}
          size={nested ? 28 : 36}
        />
        <div className="min-w-0 flex-1">
          <div className="inline-block max-w-[min(100%,36rem)] rounded-[18px] bg-frost px-3 py-2">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className="text-[13px] font-bold text-[#050505]">{m.sender_label}</span>
              <span className="text-xs text-muted">· {formatMessageTime(m.created_at)}</span>
            </div>
            <p className="mt-0.5 whitespace-pre-wrap text-[15px] leading-snug text-[#050505]">
              {m.body}
            </p>
            {m.recipient_type === 'user' && !m.parent_id && (
              <p className="mt-1 text-[11px] text-muted">Mensagem direta</p>
            )}
          </div>
          {!archived && (
            <div className="mt-1 flex items-center gap-3 px-1 text-xs font-semibold text-muted">
              <button type="button" className="hover:underline" onClick={() => onReply(m.id)}>
                Responder
              </button>
              {m.can_delete && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 hover:text-berry hover:underline"
                  onClick={() => onDelete(m.id)}
                >
                  <span aria-hidden>{marks.trash}</span> Excluir
                </button>
              )}
            </div>
          )}

          {replies.length > 0 && (
            <div className="mt-2 space-y-2 pl-1">
              {replies.map((r) => (
                <MessageBubble
                  key={r.id}
                  m={r}
                  nested
                  replies={[]}
                  archived={archived}
                  onReply={onReply}
                  onDelete={onDelete}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function ChatPage() {
  const [groups, setGroups] = useState<Group[]>([])
  const [gid, setGid] = useState('')
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [body, setBody] = useState('')
  const [anonymous, setAnonymous] = useState(false)
  const [recipient, setRecipient] = useState('all')
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [error, setError] = useState('')
  const feedRef = useRef<HTMLDivElement>(null)

  const current = useMemo(() => groups.find((g) => g.id === gid), [groups, gid])
  const archived = current?.status === 'completed'

  const roots = useMemo(() => messages.filter((m) => !m.parent_id), [messages])
  const repliesByParent = useMemo(() => {
    const map: Record<string, ChatMsg[]> = {}
    for (const m of messages) {
      if (!m.parent_id) continue
      map[m.parent_id] = map[m.parent_id] || []
      map[m.parent_id].push(m)
    }
    return map
  }, [messages])

  const replyTarget = useMemo(
    () => (replyTo ? messages.find((m) => m.id === replyTo) : null),
    [messages, replyTo],
  )

  async function loadGroups() {
    const g = await api<Group[]>('/groups')
    setGroups(g)
    if (!gid && g[0]) setGid(g[0].id)
  }

  async function loadChat(id: string) {
    if (!id) return
    const [msgs, mems] = await Promise.all([
      api<ChatMsg[]>(`/groups/${id}/messages`),
      api<Member[]>(`/groups/${id}/members`),
    ])
    setMessages(msgs)
    setMembers(mems.filter((m) => m.status === 'accepted'))
  }

  useEffect(() => {
    loadGroups().catch(() => undefined)
  }, [])

  useEffect(() => {
    loadChat(gid).catch(() => undefined)
    const t = setInterval(() => {
      if (gid) loadChat(gid).catch(() => undefined)
    }, 8000)
    return () => clearInterval(t)
  }, [gid])

  useEffect(() => {
    const el = feedRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [messages.length, gid])

  async function postMessage(text: string, parentId?: string | null, asAnon?: boolean) {
    setError('')
    if (!text.trim()) return
    const payload: Record<string, unknown> = {
      body: text.trim(),
      is_anonymous: Boolean(asAnon),
      parent_id: parentId || null,
    }
    if (!parentId) {
      if (recipient === 'all') payload.recipient_type = 'all'
      else if (recipient === 'assignment') payload.recipient_type = 'assignment'
      else {
        payload.recipient_type = 'user'
        payload.recipient_id = recipient
      }
    } else {
      payload.recipient_type = 'all'
    }
    await api(`/groups/${gid}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    await loadChat(gid)
  }

  async function send() {
    try {
      if (replyTo) {
        await postMessage(body, replyTo, anonymous)
        setReplyTo(null)
      } else {
        await postMessage(body, null, anonymous)
      }
      setBody('')
    } catch (err: unknown) {
      const e = err as { message?: string }
      setError(e.message || 'Não foi possível enviar')
    }
  }

  async function removeMessage(id: string) {
    if (!confirm('Remover esta mensagem?')) return
    try {
      await api(`/groups/${gid}/messages/${id}`, { method: 'DELETE' })
      await loadChat(gid)
      if (replyTo === id) {
        setReplyTo(null)
        setBody('')
      }
    } catch (err: unknown) {
      const e = err as { message?: string }
      setError(e.message || 'Não foi possível remover')
    }
  }

  function startReply(messageId: string) {
    const msg = messages.find((m) => m.id === messageId)
    // One-level threads: reply to root if clicking a nested message
    const rootId = msg?.parent_id || messageId
    setReplyTo(rootId)
    setBody('')
  }

  function cancelReply() {
    setReplyTo(null)
    setBody('')
  }

  const recipientOptions = [
    { value: 'all', label: 'Todos do grupo' },
    { value: 'assignment', label: 'Quem eu tirei' },
    ...members.map((m) => ({ value: m.profile.id, label: m.profile.nickname })),
  ]

  const composerPlaceholder = replyTarget
    ? `Resposta para ${replyTarget.sender_label}…`
    : 'Escreva uma mensagem…'

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <select
          className="field max-w-xs bg-white"
          value={gid}
          onChange={(e) => setGid(e.target.value)}
          aria-label="Grupo"
        >
          {groups.length === 0 && <option value="">Nenhum grupo</option>}
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>

      <div className="panel overflow-hidden shadow-card">
        <div
          ref={feedRef}
          className="max-h-[620px] min-h-[320px] overflow-y-auto bg-snow px-3 py-2 sm:px-4"
        >
          {roots.length === 0 && (
            <p className="py-12 text-center text-sm text-muted">
              Nenhuma mensagem ainda. Quebre o gelo!
            </p>
          )}
          {roots.map((m, idx) => (
            <div key={m.id}>
              {idx !== 0 ? <div className="mx-1 border-t border-mist" /> : null}
              <div className="py-3">
                <MessageBubble
                  m={m}
                  replies={repliesByParent[m.id] || []}
                  archived={Boolean(archived)}
                  onReply={startReply}
                  onDelete={removeMessage}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-mist bg-snow p-3 sm:p-4">
          {archived ? (
            <p className="text-sm text-muted">
              Grupo concluído — envio desabilitado. Histórico permanece visível.
            </p>
          ) : (
            <div className="space-y-2">
              {replyTarget && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-frost px-3 py-2 text-sm">
                  <p className="min-w-0 truncate text-muted">
                    Respondendo a{' '}
                    <span className="font-semibold text-ink">{replyTarget.sender_label}</span>
                    {replyTarget.body ? (
                      <>
                        : <span className="text-muted">“{replyTarget.body.slice(0, 60)}”</span>
                      </>
                    ) : null}
                  </p>
                  <button
                    type="button"
                    className="shrink-0 rounded-lg px-2 py-1 text-sm text-muted hover:bg-mist"
                    onClick={cancelReply}
                    aria-label="Cancelar resposta"
                  >
                    {marks.close}
                  </button>
                </div>
              )}
              <Composer
                value={body}
                onChange={setBody}
                onSend={send}
                placeholder={composerPlaceholder}
                disabled={!gid}
                showAnon
                anonymous={anonymous}
                onAnonymousChange={setAnonymous}
                showRecipient={!replyTo}
                recipient={recipient}
                onRecipientChange={setRecipient}
                recipientOptions={recipientOptions}
                autoFocus={Boolean(replyTo)}
              />
              {error && <p className="text-sm text-berry">{error}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

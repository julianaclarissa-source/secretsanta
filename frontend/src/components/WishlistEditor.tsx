import { useState } from 'react'
import { itemsFromPaste, type WishlistItem } from '../lib/wishlist'

type Props = {
  items: WishlistItem[]
  onChange: (items: WishlistItem[]) => void
  disabled?: boolean
}

export function WishlistEditor({ items, onChange, disabled }: Props) {
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')

  function update(idx: number, patch: Partial<WishlistItem>) {
    onChange(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)))
  }

  function addRow() {
    onChange([...items, { text: '', url: '', note: '' }])
  }

  function removeRow(idx: number) {
    onChange(items.filter((_, i) => i !== idx))
  }

  function onKeyDown(e: React.KeyboardEvent, idx: number) {
    if (e.key === 'Enter') {
      e.preventDefault()
      const next = [...items]
      next.splice(idx + 1, 0, { text: '', url: '', note: '' })
      onChange(next)
    }
  }

  function applyPaste() {
    const parsed = itemsFromPaste(pasteText)
    if (parsed.length) onChange([...items.filter((i) => i.text || i.url), ...parsed])
    setPasteText('')
    setPasteOpen(false)
  }

  function copyAll() {
    const text = items
      .filter((i) => i.text || i.url)
      .map((i) => [i.text, i.url, i.note].filter(Boolean).join(' | '))
      .join('\n')
    void navigator.clipboard.writeText(text)
  }

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-xl border border-[#ced0d4]">
        <table className="w-full min-w-[480px] text-left text-sm">
          <thead className="bg-[#f0f2f5] text-xs uppercase tracking-wide text-[#65676b]">
            <tr>
              <th className="w-10 px-2 py-2">#</th>
              <th className="px-2 py-2">Item</th>
              <th className="px-2 py-2">URL</th>
              <th className="px-2 py-2">Comentário</th>
              <th className="w-16 px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-4 text-center text-[#65676b]">
                  Nenhum item — adicione ou cole uma lista.
                </td>
              </tr>
            )}
            {items.map((it, idx) => (
              <tr key={idx} className="border-t border-[#e4e6eb]">
                <td className="px-2 py-1.5 text-[#65676b]">{idx + 1}</td>
                <td className="px-2 py-1.5">
                  <input
                    className="field py-1.5 text-sm"
                    value={it.text}
                    disabled={disabled}
                    placeholder="Descrição"
                    onChange={(e) => update(idx, { text: e.target.value })}
                    onKeyDown={(e) => onKeyDown(e, idx)}
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    className="field py-1.5 text-sm"
                    value={it.url}
                    disabled={disabled}
                    placeholder="https://…"
                    onChange={(e) => update(idx, { url: e.target.value })}
                    onKeyDown={(e) => onKeyDown(e, idx)}
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    className="field py-1.5 text-sm"
                    value={it.note}
                    disabled={disabled}
                    placeholder="Nota"
                    onChange={(e) => update(idx, { note: e.target.value })}
                    onKeyDown={(e) => onKeyDown(e, idx)}
                  />
                </td>
                <td className="px-2 py-1.5">
                  <button
                    type="button"
                    className="text-xs font-bold text-berry hover:underline"
                    disabled={disabled}
                    onClick={() => removeRow(idx)}
                  >
                    Remover
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost px-3 py-1.5 text-sm" disabled={disabled} onClick={addRow}>
          + Adicionar item
        </button>
        <button
          type="button"
          className="btn-ghost px-3 py-1.5 text-sm"
          disabled={disabled}
          onClick={() => setPasteOpen((v) => !v)}
        >
          Colar lista
        </button>
        <button type="button" className="btn-ghost px-3 py-1.5 text-sm" disabled={disabled || !items.length} onClick={copyAll}>
          Copiar lista
        </button>
      </div>
      {pasteOpen && (
        <div className="space-y-2 rounded-xl border border-dashed border-[#ced0d4] p-3">
          <p className="text-xs text-[#65676b]">
            Uma linha por item. Use <code>item | url | nota</code> ou cole de uma tabela.
          </p>
          <textarea
            className="field text-sm"
            rows={4}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={'Fone bluetooth\nLivro | https://… | edição capa dura'}
          />
          <button type="button" className="btn-accent px-3 py-1.5 text-sm" onClick={applyPaste}>
            Inserir
          </button>
        </div>
      )}
    </div>
  )
}

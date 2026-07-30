import { useEffect, useState } from 'react'
import CorrectionsView from './components/CorrectionsView'
import ImportScreen from './components/ImportScreen'
import PlainView from './components/PlainView'
import { cleanExport, secondPassExport } from './critic/export'
import { attachedRationales } from './critic/pair'
import { parse } from './critic/parse'
import type { ParseWarning, ReviewDoc, Suggestion, SuggestionStatus } from './types'

type View = 'before' | 'corrections' | 'after'

interface Loaded {
  fileName: string
  doc: ReviewDoc
  warnings: ParseWarning[]
}

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

function baseName(fileName: string) {
  return fileName.replace(/\.annotated(?=\.md$)/, '').replace(/\.(md|markdown|txt)$/, '')
}

const SESSION_KEY = 're-view.session'

function readSavedSession(): Loaded | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as Loaded
    if (typeof saved?.doc?.source !== 'string' || !Array.isArray(saved?.doc?.suggestions)) return null
    return saved
  } catch {
    return null
  }
}

export default function App() {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [saved, setSaved] = useState<Loaded | null>(readSavedSession)
  const [view, setView] = useState<View>('corrections')
  const [selected, setSelected] = useState<string | null>(null)
  const [warningsOpen, setWarningsOpen] = useState(true)

  // Crash guard: mirror the in-progress review so a reload or accidental close is recoverable.
  useEffect(() => {
    if (!loaded) return
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(loaded))
    } catch {
      // storage full or unavailable — the app still works, just without resume
    }
  }, [loaded])

  if (!loaded) {
    return (
      <ImportScreen
        onImport={(fileName, text) => {
          const { warnings, ...doc } = parse(text)
          setLoaded({ fileName, doc, warnings })
          setView('corrections')
          setSelected(null)
          setWarningsOpen(true)
        }}
        resume={
          saved && {
            fileName: saved.fileName,
            decided: saved.doc.suggestions.filter((s) => s.status !== 'pending').length,
            total: saved.doc.suggestions.length,
          }
        }
        onResume={() => saved && setLoaded(saved)}
        onDiscard={() => {
          localStorage.removeItem(SESSION_KEY)
          setSaved(null)
        }}
      />
    )
  }

  const { fileName, doc, warnings } = loaded

  const patch = (id: string, change: Partial<ReviewDoc['suggestions'][number]>) =>
    setLoaded({
      ...loaded,
      doc: {
        ...doc,
        suggestions: doc.suggestions.map((s) => (s.id === id ? { ...s, ...change } : s)),
      },
    })

  const rationales = attachedRationales(doc)
  const parentOf = new Map<string, Suggestion>()
  for (const [editId, chain] of rationales) {
    const edit = doc.suggestions.find((s) => s.id === editId)
    if (edit) for (const c of chain) parentOf.set(c.id, edit)
  }

  // Deciding an edit also settles its attached rationale: consumed (dismissed) on
  // accept or reject, restored on undo. Replies on the rationale survive regardless.
  const setStatus = (id: string, status: SuggestionStatus) => {
    const attached = rationales.get(id)
    const rationaleStatus: SuggestionStatus = status === 'pending' ? 'pending' : 'rejected'
    setLoaded({
      ...loaded,
      doc: {
        ...doc,
        suggestions: doc.suggestions.map((s) => {
          if (s.id === id) return { ...s, status }
          if (attached?.some((c) => c.id === s.id)) return { ...s, status: rationaleStatus }
          return s
        }),
      },
    })
  }

  const bulk = (status: SuggestionStatus) =>
    setLoaded({
      ...loaded,
      doc: {
        ...doc,
        suggestions: doc.suggestions.map((s) => {
          if (s.type !== 'comment' && s.status === 'pending') return { ...s, status }
          const parent = parentOf.get(s.id)
          if (parent && parent.status === 'pending' && s.status === 'pending')
            return { ...s, status: 'rejected' as const }
          return s
        }),
      },
    })

  const addSuggestion = (s: Omit<ReviewDoc['suggestions'][number], 'id'>) => {
    const nums = doc.suggestions
      .map((x) => /^u(\d+)$/.exec(x.id))
      .filter((m): m is RegExpExecArray => m !== null)
      .map((m) => Number(m[1]))
    setLoaded({
      ...loaded,
      doc: {
        ...doc,
        suggestions: [...doc.suggestions, { ...s, id: `u${(nums.length ? Math.max(...nums) : 0) + 1}` }],
      },
    })
  }

  const edits = doc.suggestions.filter((s) => s.type !== 'comment')
  const decided = edits.filter((s) => s.status !== 'pending')
  const comments = doc.suggestions.length - edits.length - parentOf.size

  return (
    <div className="app">
      <header>
        <div className="brand">
          <strong>re-view</strong>
          <span className="file" title={fileName}>
            {fileName}
          </span>
        </div>
        <nav className="tabs">
          {(['before', 'corrections', 'after'] as const).map((v) => (
            <button key={v} className={view === v ? 'active' : ''} onClick={() => setView(v)}>
              {v === 'before' ? 'Before' : v === 'corrections' ? 'Corrections' : 'After'}
            </button>
          ))}
        </nav>
        <div className="toolbar">
          <span className="progress">
            {decided.length}/{edits.length} edits decided
            {comments > 0 && ` · ${comments} comment${comments > 1 ? 's' : ''}`}
          </span>
          <button onClick={() => bulk('accepted')} disabled={decided.length === edits.length}>
            Accept rest
          </button>
          <button onClick={() => bulk('rejected')} disabled={decided.length === edits.length}>
            Reject rest
          </button>
          <span className="divider" />
          <button className="primary" onClick={() => download(`${baseName(fileName)}.clean.md`, cleanExport(doc))}>
            Export clean
          </button>
          <button
            className="primary"
            onClick={() => download(`${baseName(fileName)}.second-pass.md`, secondPassExport(doc))}
          >
            Export annotated
          </button>
          <span className="divider" />
          <button
            onClick={() => {
              setSaved(loaded)
              setLoaded(null)
            }}
          >
            Close
          </button>
        </div>
      </header>

      {warnings.length > 0 && warningsOpen && (
        <div className="warnings">
          <div>
            {warnings.map((w, i) => (
              <p key={i}>
                Line {w.line}: {w.message}
              </p>
            ))}
          </div>
          <button onClick={() => setWarningsOpen(false)}>✕</button>
        </div>
      )}

      <main>
        {view === 'before' && (
          <div className="layout">
            <PlainView text={doc.source} />
          </div>
        )}
        {view === 'after' && (
          <div className="layout">
            <PlainView text={cleanExport(doc)} />
          </div>
        )}
        {view === 'corrections' && (
          <CorrectionsView
            doc={doc}
            selected={selected}
            onSelect={(id) => setSelected(id === selected ? null : id)}
            onStatus={setStatus}
            onNote={(id, note) => patch(id, { note })}
            onReply={(id, reply) => patch(id, { reply })}
            onCreate={addSuggestion}
          />
        )}
      </main>
    </div>
  )
}

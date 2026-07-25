import { useState } from 'react'
import CorrectionsView from './components/CorrectionsView'
import ImportScreen from './components/ImportScreen'
import PlainView from './components/PlainView'
import { cleanExport, secondPassExport } from './critic/export'
import { parse } from './critic/parse'
import type { ParseWarning, ReviewDoc, SuggestionStatus } from './types'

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

export default function App() {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [view, setView] = useState<View>('corrections')
  const [selected, setSelected] = useState<string | null>(null)
  const [warningsOpen, setWarningsOpen] = useState(true)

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

  const bulk = (status: SuggestionStatus) =>
    setLoaded({
      ...loaded,
      doc: {
        ...doc,
        suggestions: doc.suggestions.map((s) =>
          s.type !== 'comment' && s.status === 'pending' ? { ...s, status } : s,
        ),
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
  const comments = doc.suggestions.length - edits.length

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
            Export second pass
          </button>
          <span className="divider" />
          <button onClick={() => setLoaded(null)}>Close</button>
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
            onStatus={(id, status) => patch(id, { status })}
            onNote={(id, note) => patch(id, { note })}
            onReply={(id, reply) => patch(id, { reply })}
            onCreate={addSuggestion}
          />
        )}
      </main>
    </div>
  )
}

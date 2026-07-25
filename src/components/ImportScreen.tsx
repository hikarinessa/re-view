import { useRef, useState } from 'react'
import sampleRaw from '../../samples/shader-cleanup.annotated.md?raw'

interface Props {
  onImport: (fileName: string, text: string) => void
  resume?: { fileName: string; decided: number; total: number } | null
  onResume?: () => void
  onDiscard?: () => void
}

export default function ImportScreen({ onImport, resume, onResume, onDiscard }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const readFile = async (file: File) => {
    onImport(file.name, await file.text())
  }

  return (
    <div className="import-screen">
      <div
        className={`dropzone ${dragging ? 'dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          const file = e.dataTransfer.files[0]
          if (file) void readFile(file)
        }}
      >
        <h1>re-view</h1>
        <p className="tagline">Review suggested edits on a markdown document.</p>
        <p>
          Drop an annotated <code>.md</code> file here, or{' '}
          <button className="link" onClick={() => inputRef.current?.click()}>
            browse
          </button>
          .
        </p>
        <p className="hint">
          Annotations use CriticMarkup: <code>{'{--delete--}'}</code> <code>{'{++add++}'}</code>{' '}
          <code>{'{~~old~>new~~}'}</code> <code>{'{==highlight==}'}</code>{' '}
          <code>{'{>>comment<<}'}</code>
        </p>
        <button className="secondary" onClick={() => onImport('shader-cleanup.annotated.md', sampleRaw)}>
          Load the sample document
        </button>
        {resume && (
          <div className="resume">
            <p>
              In progress: <strong>{resume.fileName}</strong> — {resume.decided}/{resume.total}{' '}
              decided
            </p>
            <button className="primary" onClick={onResume}>
              Resume
            </button>
            <button onClick={onDiscard}>Discard</button>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".md,.markdown,.txt"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void readFile(file)
            e.target.value = ''
          }}
        />
      </div>
    </div>
  )
}

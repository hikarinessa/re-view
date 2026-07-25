interface Props {
  text: string
}

/** Before / After: the document as plain readable text. */
export default function PlainView({ text }: Props) {
  return (
    <div className="sheet">
      <pre className="prose">{text}</pre>
    </div>
  )
}

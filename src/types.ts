export type SuggestionType = 'deletion' | 'addition' | 'substitution' | 'comment'
export type SuggestionStatus = 'pending' | 'accepted' | 'rejected'

export interface Range {
  /** Offsets into ReviewDoc.source (the stripped markdown), never into rendered output. */
  from: number
  to: number
}

export interface Suggestion {
  id: string
  range: Range
  type: SuggestionType
  /** Addition/substitution: the new text. Comment: the comment body. Deletion: empty. */
  payload: string
  /** From a {>>@name: ...<<} tag. Undefined = untagged in the file; treated as the LLM layer. */
  author?: string
  status: SuggestionStatus
  /** User's note on a decision, e.g. why a suggestion was rejected. Feeds the second-pass export. */
  note?: string
  /** User's reply to a comment. Exports as an adjacent @user comment / footnote suffix. */
  reply?: string
}

export interface ReviewDoc {
  source: string
  suggestions: Suggestion[]
}

export interface ParseWarning {
  message: string
  line: number
}

export interface ParseResult extends ReviewDoc {
  warnings: ParseWarning[]
}

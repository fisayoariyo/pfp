export type WritingPiece = {
  slug: string
  title: string
  kind: 'poem' | 'prose'
  year: string
  excerpt: string
  body: string[]
}

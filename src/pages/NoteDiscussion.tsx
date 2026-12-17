import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { communityRequest, fetchComments, useReader, type Comment } from '../data/communityStore'
import { hideComment, useNotes } from '../data/noteStore'

export function NoteDiscussion({ slug }: { slug: string }) {
  const reader = useReader()
  const { authenticated } = useNotes()
  const [comments, setComments] = useState<Comment[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [body, setBody] = useState('')
  const [replyTo, setReplyTo] = useState<Comment | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    fetchComments(slug).then((items) => { if (active) setComments(items) })
      .catch((reason: Error) => { if (active) setError(reason.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [slug])
  return (
    <section className="community-discussion" aria-labelledby="discussion-title">
      <span className="concept-kicker">Conversation</span>
      <h2 id="discussion-title">Discussion</h2>
      {reader ? (
        <form className="community-form" onSubmit={async (event) => {
          event.preventDefault()
          setBusy(true)
          setError('')
          try {
            const result = await communityRequest('comment', { slug, body, parentId: replyTo?.id })
            if (result.comment) setComments((previous) => [...previous, result.comment!])
            setBody('')
            setReplyTo(null)
          } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to comment.') }
          finally { setBusy(false) }
        }}>
          <label>{replyTo ? 'Reply to ' + replyTo.name : 'Comment as ' + reader.name}<textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={2000} rows={4} required /></label>
          <button className="concept-button" disabled={busy || !body.trim()}>{busy ? 'Posting…' : replyTo ? 'Post reply' : 'Post comment'}</button>
          {replyTo && <button type="button" className="concept-text-link" onClick={() => setReplyTo(null)}>Cancel reply</button>}
        </form>
      ) : <p><Link className="concept-text-link" to={'/account?next=' + encodeURIComponent('/notes/' + slug)}>Sign in or create an account →</Link> to join the conversation.</p>}
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading discussion…</p>}
      {!loading && !error && comments.length === 0 && <p>Be the first to comment.</p>}
      <div className="community-comments">
        {comments.filter((comment) => !comment.parent_id).map((comment) => <article key={comment.id}>
          <header><strong>{comment.name}</strong><time dateTime={comment.created_at}>{new Date(comment.created_at).toLocaleDateString()}</time></header>
          <p>{comment.body}</p>
          {reader && <button type="button" className="concept-text-link" onClick={() => setReplyTo(comment)}>Reply</button>}
          {authenticated && <button type="button" className="concept-text-link" onClick={async () => {
            try {
              await hideComment(comment.id)
              setComments((previous) => previous.filter((item) => item.id !== comment.id && item.parent_id !== comment.id))
            } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to hide comment.') }
          }}>Hide comment</button>}
          <div className="community-replies">
            {comments.filter((reply) => reply.parent_id === comment.id).map((reply) => <article key={reply.id}>
              <header><strong>{reply.name}</strong><time dateTime={reply.created_at}>{new Date(reply.created_at).toLocaleDateString()}</time></header>
              <p>{reply.body}</p>
              {authenticated && <button type="button" className="concept-text-link" onClick={async () => {
                try {
                  await hideComment(reply.id)
                  setComments((previous) => previous.filter((item) => item.id !== reply.id))
                } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to hide comment.') }
              }}>Hide reply</button>}
            </article>)}
          </div>
        </article>)}
      </div>
    </section>
  )
}

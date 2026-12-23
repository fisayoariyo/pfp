import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { categoryLabels, projects, type Project } from '../data/projects'
import { useNotes } from '../data/noteStore'
import { type WritingPiece } from '../data/writing'
import { NoteDiscussion } from './NoteDiscussion'
import './portfolio-concept.css'

const selected = ['dotcharis-consult', 'bshp-portfolio', 'hfei-cropex', 'orbit-saas', 'serein-dining', 'forma-shop']
  .flatMap((slug) => projects.filter((project) => project.slug === slug))

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return <span aria-hidden="true" className="concept-arrow">{diagonal ? '↗' : '→'}</span>
}

function ConceptHeader() {
  return (
    <header className="concept-header">
      <Link className="concept-brand" to="/" aria-label="Fisayo Ariyo, portfolio home">
        <span className="concept-brand__mark">F.A</span>
        <span className="concept-brand__name">Fisayo Ariyo</span>
      </Link>
      <nav className="concept-nav" aria-label="Portfolio navigation">
        <Link to="/work">Work</Link>
        <Link to="/about">About</Link>
        <Link to="/notes">Notes</Link>
        <Link className="concept-nav__contact" to="/contact">Contact <Arrow diagonal /></Link>
      </nav>
    </header>
  )
}

function PortraitPanel() {
  return (
    <figure className="concept-portrait">
      <svg className="concept-portrait__orbit" viewBox="0 0 400 400" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="1">
          {[78, 108, 138, 168].map((r) => <circle key={r} cx="200" cy="200" r={r} />)}
          <path d="M0 200H400M200 0V400M58 58 342 342M342 58 58 342" />
        </g>
      </svg>
      <img src="/portrait-cutout.png" alt="Fisayo Ariyo" width="819" height="1024" />
    </figure>
  )
}

function ProjectTile({ project, index }: { project: Project; index: number }) {
  return (
    <Link className={'concept-project' + (index === 0 ? ' concept-project--lead' : '')} to={'/work/' + project.slug}>
      <div className="concept-project__visual" style={{ backgroundColor: project.accent }}>
        <div className="concept-project__browser">
          <div className="concept-project__browser-bar" aria-hidden="true"><i /><i /><i /></div>
          <img src={project.image} alt="" loading={index === 0 ? 'eager' : 'lazy'} />
        </div>
      </div>
      <div className="concept-project__info">
        <span className="concept-kicker">{String(index + 1).padStart(2, '0')} / {categoryLabels[project.category]}</span>
        <h3>{project.title}</h3>
        <p>{project.excerpt}</p>
        <span className="concept-project__action">View project <Arrow diagonal /></span>
      </div>
    </Link>
  )
}

function ConceptContact() {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText('fisayomiariyo@gmail.com')
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      window.location.href = 'mailto:fisayomiariyo@gmail.com'
    }
  }
  return (
    <footer className="concept-contact" id="get-in-touch">
      <div className="concept-contact__intro">
        <span className="concept-kicker">Get in touch</span>
        <h2>Have a project<br />in mind?</h2>
        <Link className="concept-contact__email" to="/contact">Start a conversation <Arrow diagonal /></Link>
      </div>
      <div className="concept-contact__links">
        <button type="button" onClick={copy}>{copied ? 'Email copied' : 'Copy email'}</button>
        <a href="https://github.com/fisayoariyo" target="_blank" rel="noreferrer">GitHub ↗</a>
        <a href="https://www.linkedin.com/in/fisayomi-ariyo-02055a176/" target="_blank" rel="noreferrer">LinkedIn ↗</a>
        <a href="https://instagram.com/fisayomiariyo" target="_blank" rel="noreferrer">Instagram ↗</a>
        <a href="https://wa.me/2347087710080" target="_blank" rel="noreferrer">WhatsApp ↗</a>
      </div>
      <div className="concept-contact__bottom">
        <span>© {new Date().getFullYear()} Fisayo Ariyo</span>
        <Link to="/#top">Back to top ↑</Link>
      </div>
    </footer>
  )
}

function AboutPractice() {
  return (
    <>
      <div className="concept-about__grid">
        <p className="concept-about__statement">I bring design and engineering together to make useful, expressive digital experiences.</p>
        <div className="concept-services">
          {[
            ['Web design', 'Interface design, responsive layouts and design systems for websites and products.'],
            ['Frontend development', 'React, Next.js, TypeScript and interaction-focused interfaces.'],
            ['Full-stack development', 'APIs, databases, authentication and application workflows.'],
            ['CMS & commerce', 'Custom WordPress and WooCommerce builds, themes and integrations.'],
          ].map(([title, description], index) => (
            <details key={title}>
              <summary><span>0{index + 1}</span>{title}<b aria-hidden="true">+</b></summary>
              <p>{description}</p>
            </details>
          ))}
        </div>
      </div>
      <div className="concept-tools">
        <span className="concept-kicker">Tools I work with</span>
        {['React', 'Next.js', 'TypeScript', 'WordPress', 'Node.js', 'Supabase', 'GSAP'].map((tool) => <span key={tool}>{tool}</span>)}
      </div>
    </>
  )
}

export function PortfolioConcept() {
  const { published, loading, error } = useNotes()
  const [filter, setFilter] = useState<'all' | 'web' | 'product'>('all')
  const visible = selected.filter((project) => filter === 'all' || (filter === 'web' ? project.category === 'wordpress' : project.category !== 'wordpress'))
  return (
    <div className="concept-page" id="top">
      <ConceptHeader />
      <main>
        <section className="concept-hero">
          <div className="concept-hero__copy">
            <span className="concept-kicker"><i className="concept-status" /> Lagos, Nigeria</span>
            <h1>Design-minded<br /><em>developer.</em></h1>
            <p>I’m Fisayo Ariyo. I design and build websites and digital products, from the first interface to the systems behind it.</p>
            <div className="concept-hero__actions">
              <Link className="concept-button" to="#selected-work">Explore my work <Arrow /></Link>
              <Link className="concept-text-link" to="#about-me">About me <Arrow diagonal /></Link>
            </div>
          </div>
          <PortraitPanel />
        </section>
        <div className="concept-strip" aria-label="Areas of practice">
          <span>Design</span><i>✳</i><span>Development</span><i>✳</i><span>Interaction</span><i>✳</i><span>Digital products</span>
        </div>
        <section className="concept-work" id="selected-work">
          <div className="concept-section-heading">
            <div><span className="concept-kicker">01 / Portfolio</span><h2>Selected work</h2></div>
            <p>A selection of websites, platforms and applications I’ve worked on.</p>
          </div>
          <div className="concept-filters" aria-label="Filter projects">
            {([['all', 'All projects'], ['web', 'Websites'], ['product', 'Apps & platforms']] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>
            ))}
          </div>
          <div className="concept-projects">
            {visible.map((project, index) => <ProjectTile key={project.slug} project={project} index={index} />)}
          </div>
          <Link className="concept-text-link concept-section-link" to="/work">All work <Arrow /></Link>
        </section>
        <section className="concept-about" id="about-me">
          <div className="concept-section-heading">
            <div><span className="concept-kicker">02 / Practice</span><h2>About me</h2></div>
          </div>
          <AboutPractice />
          <Link className="concept-text-link concept-section-link" to="/about">More about me <Arrow /></Link>
        </section>
        <section className="concept-notes" id="notes">
          <div className="concept-section-heading">
            <div><span className="concept-kicker">03 / Writing</span><h2>Notes &amp; poems</h2></div>
            <p>Personal writing on the city, creativity and making things.</p>
          </div>
          <div className="concept-notes__list">
            {loading && <p role="status">Loading notes…</p>}
            {error && <p role="status">{error}</p>}
            {published.slice(0, 3).map((piece) => (
              <Link key={piece.slug} to={'/notes/' + piece.slug}>
                <span className="concept-kicker">{piece.kind} / {piece.year}</span>
                <h3>{piece.title}</h3>
                <p>{piece.excerpt}</p>
                <Arrow diagonal />
              </Link>
            ))}
          </div>
          <Link className="concept-text-link concept-section-link" to="/notes">All notes <Arrow /></Link>
        </section>
      </main>
      <ConceptContact />
    </div>
  )
}

export function PortfolioNote() {
  const { slug } = useParams()
  const { published, loading, error } = useNotes()
  const piece = published.find((item) => item.slug === slug)
  return (
    <div className="concept-page">
      <ConceptHeader />
      <main className="concept-note">
        <Link className="concept-text-link" to="/notes">← All notes</Link>
        {loading ? <p role="status">Loading note…</p> : error && !piece ? <p role="alert">{error}</p> : piece ? (
          <>
            <span className="concept-kicker">{piece.kind} / {piece.year}</span>
            <h1>{piece.title}</h1>
            <p className="concept-note__excerpt">{piece.excerpt}</p>
            <div className="concept-note__body">
              {piece.body.map((paragraph, index) => <p key={index}>{paragraph || '\u00a0'}</p>)}
            </div>
            <NoteDiscussion key={piece.slug} slug={piece.slug} />
          </>
        ) : <h1>Note not found</h1>}
      </main>
      <ConceptContact />
    </div>
  )
}

export function PortfolioProject() {
  const { slug } = useParams()
  const project = projects.find((item) => item.slug === slug)
  if (!project) return (
    <div className="concept-page concept-missing">
      <ConceptHeader />
      <h1>Project not found</h1>
      <Link className="concept-button" to="/#selected-work">Back to work <Arrow /></Link>
    </div>
  )
  const next = selected[(selected.findIndex((item) => item.slug === project.slug) + 1) % selected.length]
  const live = project.liveUrl && !project.liveUrl.includes('localhost') ? project.liveUrl : project.repoUrl
  return (
    <div className="concept-page">
      <ConceptHeader />
      <main className="concept-detail">
        <Link className="concept-text-link" to="/work">← All projects</Link>
        <span className="concept-kicker">{categoryLabels[project.category]} / {project.year}</span>
        <h1>{project.title}</h1>
        <p className="concept-detail__lede">{project.excerpt}</p>
        <div className="concept-detail__image" style={{ backgroundColor: project.accent }}>
          <img src={project.image} alt={project.title + ' project preview'} />
        </div>
        <div className="concept-detail__facts">
          <div><span className="concept-kicker">Role</span><p>{project.service}</p></div>
          <div><span className="concept-kicker">Technology</span><p>{project.stack}</p></div>
          <div><span className="concept-kicker">Year</span><p>{project.year}</p></div>
        </div>
        <div className="concept-detail__actions">
          {live && <a className="concept-button" href={live} target="_blank" rel="noreferrer">Visit project <Arrow diagonal /></a>}
          <Link className="concept-text-link" to={'/work/' + next.slug}>Next project <Arrow /></Link>
        </div>
      </main>
      <ConceptContact />
    </div>
  )
}

export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="concept-page">
      <ConceptHeader />
      <main className="concept-inner">{children}</main>
      <ConceptContact />
    </div>
  )
}

export function PortfolioWorkIndex() {
  const [filter, setFilter] = useState('all')
  const all = projects.filter((project) => !project.liveUrl?.includes('localhost'))
  const visible = filter === 'all' ? all : all.filter((project) => project.category === filter)
  return (
    <PageFrame>
      <div className="concept-inner__heading">
        <span className="concept-kicker">Portfolio / Work</span>
        <h1>All work</h1>
        <p>Websites, applications and platforms I’ve designed and developed.</p>
      </div>
      <div className="concept-filters" aria-label="Filter work">
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All projects</button>
        {Object.entries(categoryLabels).map(([value, label]) => (
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>
        ))}
      </div>
      <div className="concept-projects">
        {visible.map((project, index) => <ProjectTile key={project.slug} project={project} index={index} />)}
      </div>
    </PageFrame>
  )
}

export function PortfolioAbout() {
  const timeline = [
    ['Since 2019', 'WordPress development', 'I started building WordPress websites in 2019, working with themes, responsive layouts, CMS workflows and commerce.'],
    ['About 2–3 years', 'React & Next.js', 'I moved into React and Next.js to build interactive interfaces and application experiences.'],
    ['About 2 years', 'Backend development', 'I began working on APIs, databases, authentication and the systems behind the interface.'],
    ['Currently learning', '.NET', 'I’m expanding my backend toolkit with .NET.'],
  ]
  const contributions = ['dotcharis-consult', 'hfei-cropex', 'cropex-admin', 'tata-eats']
    .flatMap((slug) => projects.filter((project) => project.slug === slug))
  return (
    <PageFrame>
      <div className="concept-inner__heading">
        <span className="concept-kicker">Practice / About</span>
        <h1>About me</h1>
        <p>I’m Fisayo Ariyo, a web designer and full-stack developer based in Lagos, Nigeria. I’ve been building for the web since 2019.</p>
      </div>
      <section className="about-story" aria-labelledby="about-journey">
        <span className="concept-kicker">01 / Experience</span>
        <h2 id="about-journey">My development journey</h2>
        <div className="about-timeline">
          {timeline.map(([period, title, description]) => <article key={title}>
            <span className="concept-kicker">{period}</span>
            <div><h3>{title}</h3><p>{description}</p></div>
          </article>)}
        </div>
      </section>
      <section className="about-story" aria-labelledby="about-product">
        <span className="concept-kicker">02 / Product experience</span>
        <h2 id="about-product">Beyond the code</h2>
        <p>I recently completed a year as a product manager, connecting product decisions with design and development. That experience shaped how I think about users, priorities and the details that make a product useful.</p>
        <p>I’ve also contributed features across products, from onboarding and verification workflows to storefronts and operational dashboards.</p>
        <div className="about-project-links">
          {contributions.map((project) => <Link key={project.slug} to={'/work/' + project.slug}>{project.title} <Arrow diagonal /></Link>)}
        </div>
        <p>More project highlights on Instagram</p>
        <div className="about-project-links">
          {[
            ['Sphera.gg', '18134421781608742'],
            ['Auto. Eng', '18104126783134636'],
            ['Charis', '18119890456885066'],
            ['GlobbTech', '18000596882967402'],
            ['Nectrr', '18418833136147995'],
          ].map(([name, id]) => <a key={id} href={'https://www.instagram.com/stories/highlights/' + id + '/'} target="_blank" rel="noreferrer">{name} <Arrow diagonal /></a>)}
        </div>
      </section>
      <section className="about-story" aria-labelledby="about-tools">
        <span className="concept-kicker">03 / Practice</span>
        <h2 id="about-tools">How I work</h2>
      </section>
      <AboutPractice />
      <section className="about-story" aria-labelledby="about-personal">
        <span className="concept-kicker">04 / Outside work</span>
        <h2 id="about-personal">A little more about me</h2>
        <p>I use AI tools to support research, prototyping and development, bringing my own judgment to the work. Away from the screen, I enjoy playing the drums.</p>
      </section>
      <Link className="concept-button concept-inner__cta" to="/work">Explore my work <Arrow /></Link>
    </PageFrame>
  )
}

export function PortfolioNotesIndex() {
  const { published, loading, error } = useNotes()
  return (
    <PageFrame>
      <div className="concept-inner__heading">
        <span className="concept-kicker">Writing / Archive</span>
        <h1>Notes &amp; poems</h1>
        <p>Personal writing on the city, creativity and making things.</p>
        <Link className="concept-text-link concept-inner__cta" to="/account">Reader account &amp; email updates <Arrow /></Link>
      </div>
      <div className="concept-notes__list">
        {loading && <p role="status">Loading notes…</p>}
        {error && <p role="status">{error}</p>}
        {!loading && !error && published.length === 0 && <p>No published notes yet.</p>}
        {published.map((piece) => (
          <Link key={piece.slug} to={'/notes/' + piece.slug}>
            <span className="concept-kicker">{piece.kind} / {piece.year}</span>
            <h3>{piece.title}</h3><p>{piece.excerpt}</p><Arrow diagonal />
          </Link>
        ))}
      </div>
    </PageFrame>
  )
}

export function PortfolioStudio() {
  const { authenticated, authLoading, managed, entries, logout, removePublished } = useNotes()
  const [removing, setRemoving] = useState('')
  const [notice, setNotice] = useState('')
  if (authLoading || (authenticated && !managed)) return <PageFrame><p role="status">Loading studio…</p></PageFrame>
  if (!authenticated) return <EditorSignIn />
  return <PageFrame>
    <div className="concept-inner__heading">
      <span className="concept-kicker">Private studio</span>
      <h1>Writing studio</h1>
      <p>Manage your drafts and published writing.</p>
      <div className="concept-desk-actions">
        <Link className="concept-button" to="/studio/write">New poem <Arrow /></Link>
        <Link className="concept-text-link" to="/studio/inbox">Contact inbox <Arrow /></Link>
        <button className="concept-text-link" type="button" onClick={logout}>Sign out</button>
      </div>
    </div>
    <div className="concept-drafts">
      {entries.map((entry) => <div className="concept-draft-row" key={entry.slug}>
        <Link to={'/studio/edit/' + entry.slug}>
          {(entry.draft || entry.published)?.title || entry.slug} · {entry.published ? (entry.draft ? 'Published + draft' : 'Published') : 'Draft'} <Arrow />
        </Link>
        {entry.published && <button type="button" disabled={Boolean(removing)} onClick={async () => {
          if (!window.confirm('Delete this post from the public site? A draft will remain in your studio so you can restore it.')) return
          setRemoving(entry.slug)
          const ok = await removePublished(entry.slug)
          setNotice(ok ? 'Post removed from the public site. Its draft is still in the studio.' : 'Could not remove the post. Please try again.')
          setRemoving('')
        }}>{removing === entry.slug ? 'Removing…' : 'Delete from public'}</button>}
      </div>)}
      {notice && <p role="status">{notice}</p>}
    </div>
  </PageFrame>
}

export function PortfolioNoteEditor() {
  const { authenticated, authLoading, managed } = useNotes()
  if (authLoading || (authenticated && !managed)) return <PageFrame><p role="status">Loading studio…</p></PageFrame>
  return authenticated ? <NoteEditorForm /> : <EditorSignIn />
}

function EditorSignIn() {
  const { login, error, reader, logout } = useNotes()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  return (
    <PageFrame>
      <div className="concept-editor">
        <Link className="concept-text-link" to="/notes">← Public notes</Link>
        <div className="concept-inner__heading">
          <span className="concept-kicker">Writing desk</span>
          <h1>Editor sign in</h1>
          <p>Sign in with your authorized Supabase admin account.</p>
        </div>
        <form onSubmit={async (event) => {
          event.preventDefault()
          setBusy(true)
          setMessage('')
          try { await login(email, password) }
          catch (reason) { setMessage(reason instanceof Error ? reason.message : 'Sign-in failed.') }
          finally { setBusy(false) }
        }}>
          {reader && <p>Signed in as {reader.email}. This account has no studio access. <button type="button" onClick={logout}>Sign out</button></p>}
          <label>Admin email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          <button className="concept-button" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          {(message || error) && <p role="alert">{message || error}</p>}
        </form>
      </div>
    </PageFrame>
  )
}

function NoteEditorForm() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { entries, save, error } = useNotes()
  const entry = entries.find((item) => item.slug === slug)
  const existing = entry?.draft || entry?.published
  const [title, setTitle] = useState(existing?.title || '')
  const [kind, setKind] = useState<'poem' | 'prose'>(existing?.kind || 'poem')
  const [year, setYear] = useState(existing?.year || String(new Date().getFullYear()))
  const [excerpt, setExcerpt] = useState(existing?.excerpt || '')
  const [body, setBody] = useState(existing?.body.join('\n') || '')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(publish: boolean) {
    if (!title.trim() || !body.trim()) {
      setMessage('Add a title and some writing before saving.')
      return
    }
    const base = title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'note'
    const id = slug || base.slice(0, 90) + '-' + crypto.randomUUID().slice(0, 8)
    const piece: WritingPiece = { slug: id, title: title.trim(), kind, year: year.trim() || String(new Date().getFullYear()), excerpt: excerpt.trim(), body: body.trim().split('\n') }
    setBusy(true)
    const saved = await save(piece, publish)
    setBusy(false)
    if (!saved) {
      setMessage('Could not save your note. Please try again.')
      return
    }
    if (publish) {
      navigate('/notes/' + id)
    } else if (!slug) {
      navigate('/studio/edit/' + id, { replace: true })
    } else {
      setMessage('Draft saved on the server.')
    }
  }

  return (
    <PageFrame>
      <div className="concept-editor">
        <Link className="concept-text-link" to="/studio">← Writing studio</Link>
        <div className="concept-inner__heading">
          <span className="concept-kicker">Writing desk</span>
          <h1>{slug ? 'Edit note' : 'New note'}</h1>
          <p>Save a private draft or publish your note to the site.</p>
        </div>
        <form onSubmit={(event) => { event.preventDefault(); submit(false) }}>
          <label>Title<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Poem title" required /></label>
          <div className="concept-editor__row">
            <label>Type<select value={kind} onChange={(event) => setKind(event.target.value as 'poem' | 'prose')}><option value="poem">Poem</option><option value="prose">Prose</option></select></label>
            <label>Year<input value={year} onChange={(event) => setYear(event.target.value)} /></label>
          </div>
          <label>Short description<input value={excerpt} onChange={(event) => setExcerpt(event.target.value)} placeholder="A line about this piece" /></label>
          <label>Writing<textarea value={body} onChange={(event) => setBody(event.target.value)} placeholder="Start writing here…" rows={14} required /></label>
          <div className="concept-desk-actions">
            <button className="concept-button" type="submit" disabled={busy}>Save draft</button>
            <button className="concept-text-link" type="button" disabled={busy} onClick={() => void submit(true)}>Publish <Arrow /></button>
          </div>
          <p className="concept-editor__message" role="status">{message || error}</p>
        </form>
      </div>
    </PageFrame>
  )
}

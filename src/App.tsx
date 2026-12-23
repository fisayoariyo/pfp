import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { ScrollToHash } from './components/ScrollToHash'
import {
  PortfolioConcept, PortfolioProject, PortfolioNote, PortfolioWorkIndex,
  PortfolioAbout, PortfolioNotesIndex, PortfolioNoteEditor, PortfolioStudio,
} from './pages/PortfolioConcept'
import { AccountAction, ReaderAccount } from './pages/CommunityPages'
import { ContactPage, StudioInbox } from './pages/ContactPage'

function NoteRedirect() {
  const { slug } = useParams()
  return <Navigate to={'/notes/' + (slug || '')} replace />
}

function ProjectRedirect() {
  const { slug } = useParams()
  return <Navigate to={'/work/' + (slug || '')} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToHash />
      <Routes>
        <Route path="/" element={<PortfolioConcept />} />
        <Route path="/work" element={<PortfolioWorkIndex />} />
        <Route path="/about" element={<PortfolioAbout />} />
        <Route path="/notes" element={<PortfolioNotesIndex />} />
        <Route path="/studio" element={<PortfolioStudio />} />
        <Route path="/studio/inbox" element={<StudioInbox />} />
        <Route path="/studio/write" element={<PortfolioNoteEditor key="new" />} />
        <Route path="/studio/edit/:slug" element={<PortfolioNoteEditor />} />
        <Route path="/notes/write" element={<Navigate to="/studio" replace />} />
        <Route path="/notes/edit/:slug" element={<Navigate to="/studio" replace />} />
        <Route path="/account" element={<ReaderAccount />} />
        <Route path="/account/verify" element={<AccountAction key="verify" action="verify" />} />
        <Route path="/account/unsubscribe" element={<AccountAction key="unsubscribe" action="unsubscribe" />} />
        <Route path="/account/reset" element={<AccountAction key="reset" action="reset" />} />
        <Route path="/work/:slug" element={<PortfolioProject />} />
        <Route path="/notes/:slug" element={<PortfolioNote />} />
        <Route path="/portfolio-v2" element={<Navigate to="/" replace />} />
        <Route path="/portfolio-v2/work/:slug" element={<ProjectRedirect />} />
        <Route path="/portfolio-v2/notes/:slug" element={<NoteRedirect />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/writing" element={<Navigate to="/notes" replace />} />
        <Route path="/writing/:slug" element={<NoteRedirect />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

import { Link } from 'react-router-dom'
import Logo from '../components/Logo'

export default function NotFoundPage() {
  return (
    <main className="pageCenter">
      <Logo size={44} />
      <h1>Nothing in this corner of the box</h1>
      <p>The page you asked for doesn’t exist — or isn’t built yet.</p>
      <Link to="/" className="btn btn--ghost">
        ← Back to the landing page
      </Link>
    </main>
  )
}

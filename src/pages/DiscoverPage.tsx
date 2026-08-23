import { Link } from 'react-router-dom'
import Logo from '../components/Logo'

export default function DiscoverPage() {
  return (
    <main className="pageCenter">
      <Logo size={44} />
      <h1>Discovery arrives in Step 2</h1>
      <p>
        Search across anime, films and web series — built on open metadata APIs, with real
        language availability. This placeholder exists so routing is real from day one.
      </p>
      <Link to="/" className="btn btn--ghost">
        ← Back to the landing page
      </Link>
    </main>
  )
}

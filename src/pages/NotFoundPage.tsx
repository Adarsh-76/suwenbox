import { Link } from 'react-router-dom'
import Logo from '../components/Logo'

export default function NotFoundPage() {
  return (
    <main className="pageCenter" id="main">
      <Logo size={44} />
      <h1>We couldn’t find that page</h1>
      <p>This address may have changed. Your browser privacy tools are still close by.</p>
      <Link to="/" className="button button--outline">
        Back to SuwenBox
      </Link>
    </main>
  )
}

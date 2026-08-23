import { Link } from 'react-router-dom'
import Logo from './Logo'
import styles from './Footer.module.css'

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <Link to="/" className={styles.brand} aria-label="SuwenBox — home">
          <Logo size={22} />
          <span>SuwenBox</span>
        </Link>
        <nav className={styles.nav} aria-label="Footer">
          <a href="#features">Features</a>
          <a href="#principles">Principles</a>
          <Link to="/discover">Discover</Link>
        </nav>
      </div>
      <div className="container">
        <p className={styles.legal}>
          SuwenBox is a discovery layer — it does not host or stream video. Playback only
          from sources you are authorized to use.
        </p>
        <p className={styles.copy}>© {new Date().getFullYear()} SuwenBox · Built in the open</p>
      </div>
    </footer>
  )
}

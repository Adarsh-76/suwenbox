import { Link } from 'react-router-dom'
import Logo from './Logo'
import styles from './Navbar.module.css'

export default function Navbar() {
  return (
    <header className={styles.nav}>
      <div className={`container ${styles.inner}`}>
        <Link to="/" className={styles.brand} aria-label="SuwenBox — home">
          <Logo size={26} />
          <span>SuwenBox</span>
        </Link>

        <nav className={styles.links} aria-label="Primary">
          <a className={styles.link} href="#features">
            Features
          </a>
          <a className={styles.link} href="#principles">
            Principles
          </a>
          <Link className={styles.link} to="/discover">
            Discover
          </Link>
        </nav>

        <Link to="/discover" className="btn btn--primary">
          Get Started
        </Link>
      </div>
    </header>
  )
}

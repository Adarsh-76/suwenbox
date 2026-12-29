import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import Icon from './components/Icon'
import Logo from './components/Logo'
import DashboardPage from './pages/DashboardPage'
import ExtensionPage from './pages/ExtensionPage'
import GuidePage from './pages/GuidePage'
import LandingPage from './pages/LandingPage'
import NotFoundPage from './pages/NotFoundPage'
import ToolsPage from './pages/ToolsPage'

function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [lightMode, setLightMode] = useState(false)
  const location = useLocation()
  const isLanding = location.pathname === '/'
  useEffect(() => {
    const titles: Record<string, string> = {
      '/': 'SuwenBox — Discover your browser footprint',
      '/dashboard': 'Privacy scan — SuwenBox',
      '/discover': 'Privacy scan — SuwenBox',
      '/tools': 'Privacy tools — SuwenBox',
      '/guide': 'Privacy guide — SuwenBox',
      '/extension': 'Browser extension — SuwenBox',
    }
    document.title = titles[location.pathname] ?? 'Page not found — SuwenBox'
  }, [location.pathname])
  const links = [
    { to: '/dashboard', label: 'Privacy scan', icon: 'scan' as const },
    { to: '/tools', label: 'Privacy tools', icon: 'lock' as const },
    { to: '/guide', label: 'Privacy guide', icon: 'shield' as const },
    { to: '/extension', label: 'Browser extension', icon: 'download' as const },
  ]

  return (
    <div className={lightMode ? 'app app--light' : 'app'}>
      <a className="skipLink" href="#main">Skip to content</a>
      <header className={isLanding ? 'topbar topbar--landing' : 'topbar'}>
        <Link to="/" className="brand" aria-label="SuwenBox home">
          <Logo size={28} />
          <span>SuwenBox</span>
        </Link>
        <nav className={`topnav${isLanding && menuOpen ? ' topnav--open' : ''}`} aria-label="Main navigation">
          {isLanding ? (
            <>
              <a href="#how-it-works">How it works</a>
              <Link to="/tools">Privacy tools</Link>
              <Link to="/extension">Browser extension</Link>
              <Link className="button button--small button--primary" to="/dashboard">Start privacy scan</Link>
            </>
          ) : (
            <span className="local-note"><span className="status-dot" /> Everything stays on this device</span>
          )}
          <button
            type="button"
            className="icon-button"
            aria-label={lightMode ? 'Switch to dark mode' : 'Switch to light mode'}
            onClick={() => setLightMode((value) => !value)}
          >
            <Icon name={lightMode ? 'moon' : 'sun'} />
          </button>
        </nav>
        <button
          type="button"
          className="icon-button mobile-menu-button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((value) => !value)}
        >
          <Icon name={menuOpen ? 'x' : 'menu'} />
        </button>
      </header>
      <div className={isLanding ? 'workspace workspace--landing' : 'workspace'}>
        {!isLanding && (
          <aside className={`sidebar ${menuOpen ? 'sidebar--open' : ''}`} aria-label="Workspace navigation">
            <p className="sidebar-label">Workspace</p>
            {links.map(({ to, label, icon }) => (
              <NavLink key={to} to={to} className={({ isActive }) => `side-link${isActive ? ' side-link--active' : ''}`} onClick={() => setMenuOpen(false)}>
                <Icon name={icon} size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
            <div className="sidebar-bottom">
              <div className="sidebar-privacy"><Icon name="lock" size={17} /><span><strong>Private by design</strong><small>No account. No tracking.</small></span></div>
              <Link className="sidebar-home" to="/">← Back to SuwenBox</Link>
            </div>
          </aside>
        )}
        <div className={isLanding ? 'page-content page-content--landing' : 'page-content'}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/discover" element={<DashboardPage />} />
            <Route path="/tools" element={<ToolsPage />} />
            <Route path="/guide" element={<GuidePage />} />
            <Route path="/extension" element={<ExtensionPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  return <AppLayout />
}

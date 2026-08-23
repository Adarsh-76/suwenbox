import { Route, Routes } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import DiscoverPage from './pages/DiscoverPage'
import NotFoundPage from './pages/NotFoundPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/discover" element={<DiscoverPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import Hero from '../components/landing/Hero'
import FeatureBento from '../components/landing/FeatureBento'
import Principles from '../components/landing/Principles'
import CTASection from '../components/landing/CTASection'

export default function LandingPage() {
  return (
    <>
      <a className="skipLink" href="#main">
        Skip to content
      </a>
      <Navbar />
      <main id="main">
        <Hero />
        <FeatureBento />
        <Principles />
        <CTASection />
      </main>
      <Footer />
    </>
  )
}

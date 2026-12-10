import type { ReactNode } from 'react'
import { BellRing, CalendarCheck, ShieldCheck } from 'lucide-react'
import WaveBackground from './WaveBackground'
import ThemeToggle from './ThemeToggle'
import Logo from './Logo'

export default function AuthScreen({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <WaveBackground />
      <div className="auth-corner">
        <ThemeToggle />
      </div>
      <div className="auth-grid">
        <section className="auth-hero">
          <div className="brand">
            <Logo variant="full" on="dark" className="hero-logo" />
            <span className="product">Lesson scheduling</span>
          </div>
          <h1>
            Every lesson, <em>covered.</em>
          </h1>
          <p>
            Bookings arrive from FareHarbor, get matched to an available instructor, and are tracked
            until someone accepts – long before the client reaches the beach.
          </p>
          <div className="auth-points">
            <div>
              <span className="pt">
                <CalendarCheck size={16} />
              </span>
              <span>
                <b>Smart assignment</b>
                Suggestions respect availability, preferences and workload.
              </span>
            </div>
            <div>
              <span className="pt">
                <BellRing size={16} />
              </span>
              <span>
                <b>Automatic release</b>
                Unaccepted lessons open to the team 24 hours out.
              </span>
            </div>
            <div>
              <span className="pt">
                <ShieldCheck size={16} />
              </span>
              <span>
                <b>Call-out coverage</b>
                Sick calls are tracked lesson by lesson until resolved.
              </span>
            </div>
          </div>
        </section>
        <div className="auth-card">
          <div className="mobile-brand">
            <Logo variant="full" />
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}

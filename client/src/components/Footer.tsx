import { ArrowUp } from 'lucide-react'
import { nav, profile } from '../data/portfolio'
import { scrollToId, scrollToTop } from '../lib/scroll'
import SocialLinks from './SocialLinks'

export default function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-inner">
        <div className="footer-brand">
          <p className="footer-name">{profile.name.toUpperCase()} <span>/ {profile.monogram}</span></p>
          <p className="footer-role">{profile.role} · {profile.location}</p>
          <p className="avail"><i aria-hidden /> {profile.availability}</p>
        </div>
        <nav className="footer-nav" aria-label="Footer">
          {nav.map((n) => <a key={n.id} href={`#${n.id}`} onClick={(e) => { e.preventDefault(); scrollToId(n.id) }} data-cursor>{n.label}</a>)}
        </nav>
        <div className="footer-end">
          <SocialLinks className="footer-social" />
          <button className="top-btn" onClick={scrollToTop} aria-label="Back to top" data-cursor><ArrowUp size={18} /></button>
        </div>
        <p className="footer-line">DESIGNED WITH CURIOSITY. BUILT WITH CODE.</p>
        <p className="copy">&copy; {new Date().getFullYear()} {profile.name}</p>
      </div>
    </footer>
  )
}

import { useT } from '../i18n/LocaleContext'
import { tDefault } from '../i18n/translate'
import Reveal from './motion/Reveal'
import PeptideCalculatorWidget from './PeptideCalculatorWidget'
import ReconstitutionGuide from './ReconstitutionGuide'

const PILLAR_ICONS = [
  (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M9 3h6v4l3 5v9H6v-9l3-5V3Z" />
      <path d="M7 16h10" />
    </svg>
  ),
  (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M12 3a9 9 0 1 0 9 9" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  ),
  (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </svg>
  ),
  (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M12 22s7-4 7-11V6l-7-4-7 4v5c0 7 7 11 7 11Z" />
    </svg>
  ),
]

export default function HomeQualitySection() {
  const t = useT()
  const q = t('home.quality')
  const ts = (key, fallback) => tDefault(t, `home.quality.${key}`, fallback)
  const pillars = Array.isArray(q?.pillars) ? q.pillars : []

  return (
    <section className="home-quality" aria-labelledby="home-quality-title">
      <div className="home-quality__inner section-wrap">
        <Reveal as="header" className="home-quality__lead">
          <p className="home-quality__eyebrow">{ts('eyebrow', 'Quality programme')}</p>
          <h2 id="home-quality-title" className="home-quality__title">
            {ts('title', 'HPLC-Verified Peptides')}
          </h2>
          <p className="home-quality__intro">{ts('lead', '')}</p>
        </Reveal>

        {pillars.length > 0 ? (
          <ul className="home-quality__grid">
            {pillars.map((pillar, index) => (
              <li key={pillar.kicker || index}>
                <article className="home-quality__card">
                  <span className="home-quality__icon" aria-hidden="true">
                    {PILLAR_ICONS[index] ?? PILLAR_ICONS[0]}
                  </span>
                  <h3 className="home-quality__kicker">{pillar.kicker}</h3>
                  <p className="home-quality__body">{pillar.body}</p>
                </article>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="home-quality__calc" id="calculator">
          <PeptideCalculatorWidget idPrefix="calc-home" showHeader />
        </div>

        <ReconstitutionGuide id="home-reconstitution-guide" className="home-quality__guide" />
      </div>
    </section>
  )
}
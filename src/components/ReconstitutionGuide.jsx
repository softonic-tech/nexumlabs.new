import { Droplets, RotateCw, Syringe } from 'lucide-react'
import { useT } from '../i18n/LocaleContext'
import { tDefault } from '../i18n/translate'

const STEP_ICONS = [Droplets, Syringe, RotateCw]

const FALLBACK_STEPS = [
  { title: 'Swab the vial', body: 'Wipe the stopper with alcohol.' },
  { title: 'Draw BAC water', body: 'Pull 1–2 mL slowly.' },
  { title: 'Inject & swirl', body: 'Add to peptide; do not shake.' },
]

export default function ReconstitutionGuide({ id = 'reconstitution-guide', className = '' }) {
  const t = useT()
  const ts = (key, fallback) => tDefault(t, `calculator.guide.${key}`, fallback)
  const rawSteps = t('calculator.guide.steps')
  const steps = Array.isArray(rawSteps) && rawSteps.length ? rawSteps : FALLBACK_STEPS
  const titleId = `${id}-title`

  return (
    <section
      id={id}
      className={`recon-guide${className ? ` ${className}` : ''}`}
      aria-labelledby={titleId}
    >
      <header className="recon-guide__head">
        <p className="recon-guide__eyebrow">{ts('eyebrow', 'Reconstitution guide')}</p>
        <h2 id={titleId} className="recon-guide__title">
          {ts('titleLead', 'How to')}{' '}
          <span className="recon-guide__title-accent">{ts('titleAccent', 'Reconstitute')}</span>
        </h2>
        <p className="recon-guide__lead">
          {ts('lead', 'Follow these simple steps to properly prepare your peptides for research.')}
        </p>
      </header>

      <ol className="recon-guide__steps">
        {steps.map((step, index) => {
          const Icon = STEP_ICONS[index] ?? STEP_ICONS[0]
          return (
            <li key={step.title || index} className="recon-guide__card">
              <span className="recon-guide__badge">
                {ts('step', 'Step')} {String(index + 1).padStart(2, '0')}
              </span>
              <span className="recon-guide__icon" aria-hidden="true">
                <Icon size={22} strokeWidth={1.9} />
              </span>
              <h3 className="recon-guide__card-title">{step.title}</h3>
              <p className="recon-guide__card-body">{step.body}</p>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

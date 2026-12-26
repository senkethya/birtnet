import { useEffect, useState, type ReactNode, type Ref } from 'react'
import type { Bird, BirdRepository } from '../modules/bird/catalogue'
import { BirdNames } from '../shared/BirdNames'
import { aboutConfig } from './aboutConfig'
import { aboutContent } from './aboutContent'
import type { Copy } from './Directory'
import { PerchedBird } from './PerchedBird'
import './about.css'

type Language = keyof typeof aboutContent
type Section = typeof aboutContent.en.story

function Paragraphs({ text }: { text: string[] }) {
  return text.map(paragraph => <p key={paragraph}>{paragraph}</p>)
}

function AboutSection({ section, children }: { section: Section, children?: ReactNode }) {
  return <section className="about-section">
    <h2>{section.title}</h2>
    <div className="about-copy">
      <Paragraphs text={section.paragraphs} />
      {section.items && <ul>{section.items.map(item => <li key={item}>{item}</li>)}</ul>}
      {section.summary && <p>{section.summary}</p>}
      {children}
    </div>
  </section>
}

function FeaturedPhoto({ birds, language, t }: { birds: Bird[], language: Language, t: Copy }) {
  const [failed, setFailed] = useState(false)
  const selection = aboutConfig.featuredPhoto
  const bird = selection && birds.find(item => item.id === selection.speciesId)
  const photo = bird?.gallery.find(item => item.id === selection?.photoId)
  if (failed || !selection || !bird || !photo || !Object.values(photo.rights).every(Boolean)) {
    return <div className="about-feature about-feature-placeholder" aria-hidden="true"><PerchedBird /></div>
  }
  const { photographer, copyright, license } = photo.rights
  return <figure className="about-feature">
    <img src={import.meta.env.BASE_URL + 'directory/' + photo.preview} alt={selection.alt[language]}
      onError={() => setFailed(true)} />
    <figcaption>
      <BirdNames bird={bird} />
      <p>{t.photographer} · {photographer} / {t.copyright} · {copyright} / {license}</p>
    </figcaption>
  </figure>
}

function FounderPortrait({ language }: { language: Language }) {
  const [failed, setFailed] = useState(false)
  const photo = aboutConfig.founder.portrait
  return <figure className="about-portrait">
    {photo && !failed ? <>
      <img src={photo.src} alt={photo.alt[language]} loading="lazy" onError={() => setFailed(true)} />
      <figcaption>{photo.credit}</figcaption>
    </> : <>
      <div className="about-portrait-placeholder" aria-hidden="true">
        <svg className="icon" viewBox="0 0 24 24"><circle cx="12" cy="8" r="3"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/></svg>
      </div>
      <figcaption>{aboutContent[language].founder.placeholder}</figcaption>
    </>}
  </figure>
}

type CatalogueState = { status: 'loading' | 'unavailable' } | { status: 'ready', birds: Bird[], families: number }

export function About({ repository, language, t, heading }: {
  repository: BirdRepository, language: Language, t: Copy, heading: Ref<HTMLHeadingElement>,
}) {
  const copy = aboutContent[language]
  const [catalogue, setCatalogue] = useState<CatalogueState>({ status: 'loading' })

  useEffect(() => {
    const previous = document.title
    document.title = copy.title
    return () => { document.title = previous }
  }, [copy.title])

  useEffect(() => {
    let active = true
    repository.load().then(birds => {
      if (active) setCatalogue({ status: 'ready', birds, families: new Set(birds.map(bird => bird.family)).size })
    }, () => {
      if (active) setCatalogue({ status: 'unavailable' })
    })
    return () => { active = false }
  }, [repository])

  const numbers = new Intl.NumberFormat(language)
  return <article className="about-page">
    <div className="about-intro">
      <div className="about-copy">
        <h1 ref={heading} tabIndex={-1}>{copy.title}</h1>
        <p className="about-tagline"><strong>{copy.tagline}</strong></p>
        <Paragraphs text={copy.intro} />
        <div className="about-counts" aria-live="polite">
          {catalogue.status === 'ready' ? <>
            <dl>
              <div><dt>{copy.counts.species}</dt><dd>{numbers.format(catalogue.birds.length)}</dd></div>
              <div><dt>{copy.counts.families}</dt><dd>{numbers.format(catalogue.families)}</dd></div>
            </dl>
            <p>{copy.counts.scope}</p>
          </> : <p>{copy.counts[catalogue.status]}</p>}
        </div>
      </div>
      <FeaturedPhoto birds={catalogue.status === 'ready' ? catalogue.birds : []} language={language} t={t} />
    </div>

    <AboutSection section={copy.story} />
    <AboutSection section={copy.mission} />
    <AboutSection section={copy.technology}>
      <dl className="about-principles">
        {copy.principles.map(principle => <div key={principle.title}>
          <dt>{principle.title}</dt><dd>{principle.description}</dd>
        </div>)}
      </dl>
    </AboutSection>
    <AboutSection section={copy.education}><p className="about-availability">{copy.available}</p></AboutSection>
    <AboutSection section={copy.limitations} />
    <AboutSection section={copy.commitment} />
    <AboutSection section={copy.future} />
    <section className="about-section">
      <h2>{copy.founder.title}</h2>
      <div className="about-founder">
        <FounderPortrait language={language} />
        <div className="about-copy">
          <h3>{aboutConfig.founder.name}</h3>
          <p className="about-roles">{copy.founder.roles}</p>
          <Paragraphs text={copy.founder.paragraphs} />
        </div>
      </div>
    </section>
    <AboutSection section={copy.acknowledgements} />
    <p className="about-closing"><strong>{copy.closing}</strong></p>
  </article>
}

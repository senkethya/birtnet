import type { Bird } from '../modules/bird/catalogue'
import { BirdNames } from '../shared/BirdNames'
import type { Copy } from './Directory'
import { PhotoGallery } from './PhotoGallery'
import './detail.css'

interface Props { fromResults?: boolean, bird?: Bird, language: 'en' | 'km', t: Copy }

export function SpeciesDetail({ bird, language, t, fromResults }: Props) {
  const back = <a className="back" href={fromResults ? '#identify' : '#directory'}>← {fromResults ? t.backResults : t.back}</a>
  if (!bird) return <>{back}<h1>{t.missingBird}</h1></>
  const descriptionLanguage = bird.overview[language] ? language : bird.overview.en ? 'en' : 'km'
  const description = bird.overview[descriptionLanguage]
  const potential = bird.occurrence === 'POTENTIAL'
  return <>
    {back}
    <article className="species-detail">
      <div className="identity">
        <BirdNames bird={bird} heading />
        <div className="statuses">
          <span className={potential ? 'badge potential' : 'badge'}>{potential ? t.potential : t.recorded}</span>
          {bird.iucn && <span className="badge">IUCN {bird.iucn}</span>}
        </div>
      </div>
      <PhotoGallery bird={bird} t={t} />
      <div className="facts">
        <dl>
          <dt>{t.orderLabel}</dt><dd lang="la">{bird.order}</dd>
          <dt>{t.familyLabel}</dt><dd lang="la">{bird.family}</dd>
          {!!bird.khmerAlternatives?.length && <>
            <dt>{t.alsoKnown}</dt><dd lang="km">{bird.khmerAlternatives.join(' · ')}</dd>
          </>}
          {!!(bird.aliases.length || bird.historicalScientific.length) && <>
            <dt>{t.history}</dt>
            <dd>
              {bird.aliases.map(name => <div lang="en" key={name}>{name}</div>)}
              {bird.historicalScientific.map(name => <em lang="la" key={name}>{name}</em>)}
            </dd>
          </>}
        </dl>
        <h2>{t.overview}</h2>
        {description ? <p lang={descriptionLanguage}>
          {language !== descriptionLanguage && <span className="badge">{descriptionLanguage === 'en' ? 'English' : 'ខ្មែរ'}</span>}
          {' '}{description}
        </p> : <p>{t.noOverview}</p>}
      </div>
    </article>
  </>
}

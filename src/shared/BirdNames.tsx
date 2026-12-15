interface DisplayNames {
  englishName: string
  khmerName?: string
  scientificName: string
}

export function BirdNames({ bird }: { bird: DisplayNames }) {
  return (
    <div className="bird-names">
      <strong lang="en">{bird.englishName}</strong>
      {bird.khmerName && <span lang="km">{bird.khmerName}</span>}
      <em lang="la">{bird.scientificName}</em>
    </div>
  )
}

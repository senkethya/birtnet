interface DisplayNames {
  englishName: string
  khmerName?: string
  scientificName: string
}

export function BirdNames({ bird, heading = false }: { bird: DisplayNames, heading?: boolean }) {
  const Title = heading ? 'h1' : 'strong'
  return (
    <div className="bird-names">
      <Title lang="en">{bird.englishName}</Title>
      {bird.khmerName && <span lang="km">{bird.khmerName}</span>}
      <em lang="la">{bird.scientificName}</em>
    </div>
  )
}

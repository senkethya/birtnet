type LocalizedText = Record<'en' | 'km', string>

export interface AboutConfig {
  founder: {
    name: string
    portrait?: { src: string, alt: LocalizedText, credit: string }
  }
  featuredPhoto?: { speciesId: string, photoId: string, alt: LocalizedText }
}

// Configure the featured image only after its catalogue photo is approved for publication.
export const aboutConfig: AboutConfig = {
  founder: { name: 'Kethya' },
}

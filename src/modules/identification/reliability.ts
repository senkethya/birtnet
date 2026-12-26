// R17.5 observed frequencies. Percentage points, never probabilities from softmax.
export const calibration = {
  estimatorVersion: 'R17.7', sourceEvaluation: 'R17.5',
  representation: 'R15.5', candidates: 625, revision: '2957b322090f9cb17ae72c71981c7218a28d81e0',
  bands: [
    { min: 0, classification: 'Low', estimate: 43.5, correct: 30, incorrect: 39 },
    { min: 0.010, classification: 'Moderate', estimate: 66.7, correct: 20, incorrect: 10 },
    { min: 0.015, classification: 'Good', estimate: 81.0, correct: 17, incorrect: 4 },
    { min: 0.020, classification: 'High', estimate: 95.5, correct: 256, incorrect: 12 },
  ],
} as const

function cosine(value?: number) {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 1 ? value : null
}

// Read the original positions. Never promote a lower candidate past an invalid score.
export function reliability(scores: readonly (number | undefined)[], recordedFrozen: boolean, revision: string) {
  const { estimatorVersion, sourceEvaluation, bands } = calibration
  const top1Cosine = cosine(scores[0])
  const top2Cosine = cosine(scores[1])
  function gap(index: number) {
    const other = cosine(scores[index])
    return top1Cosine !== null && other !== null && top1Cosine >= other ? top1Cosine - other : null
  }
  const winningGap = gap(1)
  const band = winningGap === null ? undefined : bands.filter(b => winningGap >= b.min).at(-1)
  return {
    estimatorVersion, sourceEvaluation, top1Cosine, top2Cosine, winningGap,
    estimatedConfidence: band?.estimate ?? null, classification: band?.classification ?? null,
    calibrationSampleCount: band ? band.correct + band.incorrect : null,
    calibrationCorrectCount: band?.correct ?? null, calibrationIncorrectCount: band?.incorrect ?? null,
    calibrationApplicable: recordedFrozen && scores.length === calibration.candidates && revision === calibration.revision,
    gapToThird: gap(2), gapToFifth: gap(4), gapToTenth: gap(9),
  }
}

export type Reliability = ReturnType<typeof reliability>

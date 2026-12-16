const percent = new Intl.NumberFormat('en-US', {
  style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1,
})

export function matchScore(score: number) {
  if (!Number.isFinite(score) || score < -1 || score > 1) return 'unavailable'
  if (score < 0) return 'negative'
  return percent.format(score || 0)
}

function unit(total: number) {
  if (total >= 1024 ** 2) return { divisor: 1024 ** 2, label: 'MiB', digits: 1 }
  if (total >= 1024) return { divisor: 1024, label: 'KiB', digits: 1 }
  return { divisor: 1, label: 'B', digits: 0 }
}

export function downloadSize(bytes: number) {
  const { divisor, label, digits } = unit(bytes)
  return (bytes / divisor).toFixed(digits) + ' ' + label
}

export function downloadProgress(received: number, total: number) {
  if (!Number.isSafeInteger(total) || total <= 0 || !Number.isSafeInteger(received) ||
      received < 0 || received > total) return
  const { divisor, digits } = unit(total)
  return {
    amount: (received / divisor).toFixed(digits) + ' / ' + downloadSize(total),
    percentage: Math.floor(received * 100 / total) + '%',
  }
}

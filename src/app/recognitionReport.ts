import type { Pipeline } from '../modules/identification/pipeline'
import type { Context } from './researchContext'

type Report = Pipeline & Context['metadata'] & {
  comparison?: import('./Comparison').Comparison
  officialRankings?: import('../modules/identification/treeResearch').Ranking
  title: string, columns: string[], settings: object, sort: object,
  rows: { id: string, name: string, family: string, scores: Record<string,{ score: number } | null> }[]
}
const headings = ['Level','Method','Active','Top-1','Top score','Correct answer','Correct score','Rank','Status']
function officialRows(report: Report) {
  return Object.entries(report.officialRankings ?? {}).flatMap(([level, list]) =>
    list.rows.map((r: import('../modules/identification/treeResearch').Hit) =>
      [level,r.rank,r.id,r.path,r.common,r.cosine,r.probability,r.count,
        r.contributors?.map(c => c.name + ' ' + c.probability).join(' / ')]))
}
const officialHeader = ['Level','Rank','UUID','Taxon','Common','Cosine','Softmax','Contributors','Leading contributions']
function summaryRows(report: Report) {
  return report.summaries.map(s => [s.level,s.method,s.active,s.top?.name,s.top?.score,
    s.correct?.name,s.correct?.score,s.correct?.rank,s.status])
}
function tableRows(report: Report) {
  return report.rows.map(r => [r.id,r.name,r.family,...report.columns.map(k => r.scores[k]?.score)])
}
type Cell = string | number | boolean | undefined | null
function csvCell(value: Cell) {
  const prefix = typeof value === 'string' && /^\s*[=+@-]/.test(value) ? "'" : ''
  return '"' + prefix + String(value ?? '').replaceAll('"','""') + '"'
}
export function recognitionCsv(report: Report) {
  const { selection: s, expectedSpecies: e } = report
  const fields = ['ID','Name','Row family',...report.columns]
  const metadata = {
    expectedId:e?.id, expectedSpecies:e?.englishName, scientificName:e?.scientificName, khmerName:e?.khmerName,
    expectedFamily:e?.family, expectedGenus:e?.genus, ...s, coverage:JSON.stringify(s.coverage),
    photo:report.photo?.name, crop:JSON.stringify(report.crop), model:report.modelVersion, revision:report.revision,
  }
  const records = [
    ['Type',...Object.keys(metadata),...headings,...fields],
    ...summaryRows(report).map(row => ['summary',...Object.values(metadata),...row,...fields.map(()=>'')]),
    ...tableRows(report).map(row => ['ranking',...Object.values(metadata),...headings.map(()=>''),...row]),
  ]
  if (report.comparison) {
    const width = records[0].length
    records[0].push('Comparison JSON', ...officialHeader.map(field => 'Official ' + field))
    for (const row of records.slice(1)) row.push(...Array(officialHeader.length+1).fill(''))
    const blank = Array(width-1).fill('')
    records.push(['comparison',...blank,JSON.stringify(report.comparison),...officialHeader.map(()=>'')])
    for (const row of officialRows(report)) records.push(['official',...blank,'',...row])
  }
  return '\ufeff' + records.map(row => row.map(csvCell).join(',')).join('\r\n')
}

function markdownTable(header: string[], rows: Cell[][]) {
  return [header,header.map(()=>'---'),...rows].map(row =>
    '| ' + row.map(value => String(value ?? '—').replaceAll('|','\\|').replace(/\r?\n/g,' ')).join(' | ') + ' |').join('\n')
}
export function recognitionMarkdown(report: Report) {
  const { selection, expectedSpecies, photo, crop, modelVersion, revision } = report
  const context = { sort: report.sort, settings: report.settings, selection, expectedSpecies, photo, crop, modelVersion, revision }
  return ['## ' + report.title, JSON.stringify(context), '', '### Recognition summary',
    markdownTable(headings,summaryRows(report)), '', '### Ranking',
    markdownTable(['ID','Name','Family',...report.columns],tableRows(report)),
    ...(report.comparison ? ['', '### Official BioCLIP × BirdNet', JSON.stringify(report.comparison),
      markdownTable(officialHeader,officialRows(report))] : [])].join('\n')
}

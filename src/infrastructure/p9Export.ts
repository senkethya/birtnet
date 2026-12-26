import type { Decision } from '../modules/identification/finalSelection'
import type { P9Result } from '../modules/identification/p9'

export type SavedP9 = {
  decision?:Decision, time:string, helper:string, sourceId:string, outcome:string, notes:string,
  current:P9Result, baseline:P9Result, photo:{name:string}, expectedSpecies?:{id:string}|null,
  official:{scope:string, version:string, candidates:number, population:string[], cosines:number[], probabilities:number[]}
}

function appliedColumns(decision:Decision | undefined,id:string) {
  if (!decision) return {}
  const {candidates, p9:standaloneP9, ...methods}=decision
  const row=candidates.find(c=>c.id===id)!
  return {
    ...methods, standaloneP9, finalRank:decision.final.indexOf(id)+1,
    promptVotes:row.votes, methodVotes:row.methodVotes, totalCosine:row.total,
    totalRank:row.totalRank, maximumCosine:row.maximum, averageCosine:row.average,
    ...Object.fromEntries(row.prompts.flatMap((p,i)=>Object.entries(p).map(([k,v])=>['P'+(i+1)+'_'+k,v]))),
  }
}

export function p9Csv(records: SavedP9[]) {
  const rows = records.flatMap(({baseline,current,official,decision, ...metadata}) =>
    [baseline,current].flatMap(({rows,...result},index)=>rows.map(candidate=>({
      ...metadata, filename:metadata.photo.name, expectedId:metadata.expectedSpecies?.id,
      ...official, mode:index?'applied':'frozen', ...result, ...candidate,
      ...(index ? appliedColumns(decision,candidate.id) : {}),
    }))))
  function cell(value: unknown) {
    const text = typeof value==='object' ? JSON.stringify(value) : String(value ?? '')
    const safe = typeof value==='string' && /^\s*[+@=-]/.test(text) ? "'"+text : text
    return '"'+safe.replaceAll('"','""')+'"'
  }
  const keys=Array.from(new Set(rows.flatMap(row=>Object.keys(row))))
  return [keys.join(','), ...rows.map(row=>keys.map(key=>cell(row[key as keyof typeof row])).join(','))].join('\r\n')
}

export function exportP9(records: SavedP9[], format:'csv'|'json') {
  const csv=format==='csv'
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([csv?'\ufeff'+p9Csv(records):JSON.stringify(records,null,2)],
    {type:csv?'text/csv;charset=utf-8':'application/json'}))
  link.download='birdnet-p9.'+format
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}

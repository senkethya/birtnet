import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
const p=await browser.newPage()
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.goto(pathToFileURL('tools/ai/outputs/r17.5/report.html').href)
console.log(errors)
assert.equal(await p.locator('#heat tbody tr').count(),9)
await p.selectOption('#metric','Conditional correctness')
await p.selectOption('#sub','BioCLIP incorrect')
await p.selectOption('#comb','All 511')
assert.equal(await p.locator('#combTable tbody tr').count(),511)
await p.selectOption('#filter','Recovered')
console.log(await p.locator('#count').innerText())
await p.locator('#gallery button').first().click()
await p.locator('#detail img').evaluate(i=>i.decode())
assert.equal(await p.locator('#detail tbody tr').count(),15)
assert.equal(await p.locator('#detail code').count(),45)
await p.selectOption('#taxon','Family')
await p.selectOption('#group','R15.5 primary')
await p.selectOption('#filter','Incorrect override')
console.log(await p.locator('#count').innerText())
await p.selectOption('#pop','R15.5 primary')
await p.selectOption('#filter','Removed')
console.log(await p.locator('#count').innerText())
assert.deepEqual(errors,[])
}finally{await browser.close()}
import { chromium } from 'playwright-core'
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const base='https://hebanabilwd.github.io/skillup-pro/'
const p=await (await b.newContext({viewport:{width:1440,height:1050}})).newPage()
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,120)))
await p.goto(base,{waitUntil:'networkidle'}); await p.evaluate(()=>localStorage.clear()); await p.goto(base,{waitUntil:'networkidle'})
await p.getByText('Company admin (ISG)',{exact:true}).click(); await p.waitForTimeout(6500)
await p.goto(base+'#/app/roles',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(4500)
const txt=await p.evaluate(()=>document.body.innerText)
console.log('hasExecutive:', txt.includes('Executive (view only)'), 'err', errs[0]||'none')
await p.screenshot({path:'/downloads/skillup-permissions.png'})
// executive check on live
const p2=await (await b.newContext({viewport:{width:1440,height:1000}})).newPage()
await p2.goto(base,{waitUntil:'networkidle'}); await p2.evaluate(()=>localStorage.clear()); await p2.goto(base,{waitUntil:'networkidle'})
await p2.getByText('Executive — view only',{exact:true}).click(); await p2.waitForTimeout(6500)
await p2.goto(base+'#/app/payroll',{waitUntil:'domcontentloaded'}); await p2.waitForTimeout(4000)
console.log('exec sees payroll lines:', await p2.locator('tbody tr').count(), 'runButton:', await p2.getByText('Run payroll').count())
await p2.screenshot({path:'/downloads/skillup-exec-payroll.png'})
await b.close()

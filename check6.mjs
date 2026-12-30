import { chromium } from 'playwright-core'
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await (await b.newContext({viewport:{width:1440,height:1000}})).newPage()
const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,160))}); p.on('pageerror',e=>errs.push('PE '+String(e).slice(0,160)))
const base='https://hebanabilwd.github.io/skillup-pro/'
await p.goto(base,{waitUntil:'networkidle'}); await p.getByText('Company admin (ISG)').click(); await p.waitForTimeout(6000)
await p.goto(base+'#/app/attendance',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(4000)
console.log('body text sample:', (await p.evaluate(()=>document.body.innerText)).slice(0,300).replace(/\n/g,' | '))
console.log('err:', errs[0]||'none')
await p.screenshot({path:'/downloads/skillup-attendance.png'})
await b.close()

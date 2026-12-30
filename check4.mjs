import { chromium } from 'playwright-core'
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await (await b.newContext({viewport:{width:1440,height:960}})).newPage()
const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,140))}); p.on('pageerror',e=>errs.push('PE '+String(e).slice(0,140)))
await p.goto('http://localhost:4173/',{waitUntil:'networkidle'})
await p.getByText('Company admin (ISG)').click(); await p.waitForTimeout(6000)
for(const r of ['/app/onboarding','/app/attendance']){
  errs.length=0
  await p.goto('http://localhost:4173/#'+r,{waitUntil:'domcontentloaded'}); await p.waitForTimeout(3500)
  console.log(r,'h1:',await p.evaluate(()=>document.querySelector('h1')?.innerText),'chars',await p.evaluate(()=>document.body.innerText.length),'err',errs[0]||'none')
}
await p.goto('http://localhost:4173/#/app/onboarding',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(3000)
await p.screenshot({path:'/downloads/skillup-onboarding.png'})
// shifts tab
await p.goto('http://localhost:4173/#/app/attendance',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(3000)
await p.getByText('Shifts',{exact:true}).first().click(); await p.waitForTimeout(2500)
await p.screenshot({path:'/downloads/skillup-shifts.png'})
// public careers
errs.length=0
await p.goto('http://localhost:4173/#/careers',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(4000)
console.log('careers h1:',await p.evaluate(()=>document.querySelector('h1')?.innerText),'vacancies:',await p.getByText('Apply').count(),'err',errs[0]||'none')
await p.screenshot({path:'/downloads/skillup-careers.png'})
await b.close()

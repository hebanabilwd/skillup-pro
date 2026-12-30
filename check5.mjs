import { chromium } from 'playwright-core'
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await (await b.newContext({viewport:{width:1440,height:1000}})).newPage()
const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,140))}); p.on('pageerror',e=>errs.push('PE '+String(e).slice(0,140)))
const base='https://hebanabilwd.github.io/skillup-pro/'
// public careers page, no auth
await p.goto(base+'#/careers',{waitUntil:'networkidle'}); await p.waitForTimeout(3500)
console.log('careers vacancies:', await p.getByText('Apply',{exact:true}).count(), 'err', errs[0]||'none')
await p.screenshot({path:'/downloads/skillup-careers.png'})
// apply with a CV
await p.getByText('Apply',{exact:true}).first().click(); await p.waitForTimeout(1200)
await p.locator('input').nth(0).fill('Yara Adel'); await p.locator('input[type=email]').fill('yara.adel@example.com'); await p.locator('input').nth(2).fill('+201001119999')
await p.locator('input[type=file]').setInputFiles({name:'yara-adel-cv.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 test cv')})
await p.getByRole('button',{name:/Send application/}).click(); await p.waitForTimeout(5000)
console.log('applied:', await p.getByText('Application received').count(), 'err', errs[0]||'none')
await p.screenshot({path:'/downloads/skillup-careers-applied.png'})
// staff side
await p.goto(base,{waitUntil:'networkidle'}); await p.waitForTimeout(1500)
await p.getByText('Company admin (ISG)').click(); await p.waitForTimeout(6000)
errs.length=0
await p.goto(base+'#/app/onboarding',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(3500)
console.log('onboarding chars', await p.evaluate(()=>document.body.innerText.length),'err',errs[0]||'none')
await p.screenshot({path:'/downloads/skillup-onboarding.png'})
await p.goto(base+'#/app/attendance',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(3000)
await p.getByText('Corrections').first().click(); await p.waitForTimeout(2500)
console.log('corrections rows', await p.getByText('Approve',{exact:true}).count())
await p.screenshot({path:'/downloads/skillup-corrections.png'})
// recruitment should show the new candidate
await p.goto(base+'#/app/recruitment',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(3500)
console.log('candidate visible:', await p.getByText('Yara Adel').count())
await p.goto(base+'#/app/requests',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(3000)
console.log('step label:', await p.getByText(/Step 1 \/ 2/).count())
await b.close()

import { chromium } from 'playwright-core'
const csv = `الكود,First Name,اسم العائلة,Email,القسم,المسمى الوظيفي,تاريخ الالتحاق,الراتب
ISG-0101,Omar,Khaled,omar.khaled@example.com,المبيعات,ممثل مبيعات,2026-12-01,18000
ISG-0102,Laila,Samir,laila.samir@example.com,Sales,Inside Sales,01/12/2026,16000
ISG-0001,Duplicate,Code,dup@example.com,Sales,Rep,2026-12-01,1000
,NoCode,Person,nocode@example.com,Sales,Rep,2026-12-01,1000
ISG-0104,Bad,Email,not-an-email,Sales,Rep,2026-12-01,1000`
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await (await b.newContext({viewport:{width:1440,height:1050}})).newPage()
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,140)))
const base='http://localhost:4173/'
await p.goto(base,{waitUntil:'networkidle'}); await p.evaluate(()=>localStorage.clear()); await p.goto(base,{waitUntil:'networkidle'})
await p.getByText('Company admin (ISG)',{exact:true}).click(); await p.waitForTimeout(6500)
await p.goto(base+'#/app/employees',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(3500)
await p.getByText('Import',{exact:true}).click(); await p.waitForTimeout(1200)
await p.locator('input[type=file]').setInputFiles({name:'staff.xlsx.csv',mimeType:'text/csv',buffer:Buffer.from(csv)})
await p.waitForTimeout(2500)
const preview=await p.evaluate(()=>document.body.innerText)
console.log('preview has issues:', preview.includes('with issues'), '| ready badge:', /(\d+) ready/.exec(preview)?.[1])
await p.screenshot({path:'/downloads/skillup-import-preview.png'})
await p.getByRole('button',{name:/^Import \d+/}).click(); await p.waitForTimeout(6000)
const done=await p.evaluate(()=>document.body.innerText)
console.log('result:', /(\d+) employees added/.exec(done)?.[1], '| failed rows:', done.includes('not added'))
await p.screenshot({path:'/downloads/skillup-import-done.png'})
console.log('err', errs[0]||'none')
await b.close()

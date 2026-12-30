import { chromium } from 'playwright-core'
const csv = `الكود,First Name,اسم العائلة,Email,القسم,المسمى الوظيفي,تاريخ الالتحاق,الراتب
ISG-0101,Omar,Khaled,omar.khaled@example.com,المبيعات,ممثل مبيعات,2026-12-01,18000`
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await (await b.newContext({viewport:{width:1440,height:1050}})).newPage()
p.on('pageerror',e=>console.log('PE',String(e).slice(0,200)))
p.on('console',m=>{if(m.type()==='error')console.log('CE',m.text().slice(0,200))})
const base='http://localhost:4173/'
await p.goto(base,{waitUntil:'networkidle'}); await p.evaluate(()=>localStorage.clear()); await p.goto(base,{waitUntil:'networkidle'})
await p.getByText('Company admin (ISG)',{exact:true}).click(); await p.waitForTimeout(6000)
await p.goto(base+'#/app/employees',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(3500)
console.log('buttons:', await p.locator('button').allInnerTexts())
await p.getByText('Import',{exact:true}).click(); await p.waitForTimeout(1500)
console.log('modal text:', (await p.evaluate(()=>document.body.innerText)).slice(-400).replace(/\n/g,' | '))
const inputs = await p.locator('input[type=file]').count(); console.log('file inputs:', inputs)
if(inputs){ await p.locator('input[type=file]').setInputFiles({name:'staff.csv',mimeType:'text/csv',buffer:Buffer.from(csv)}); await p.waitForTimeout(3000) }
console.log('after:', (await p.evaluate(()=>document.body.innerText)).slice(-500).replace(/\n/g,' | '))
await p.screenshot({path:'/downloads/dbg-import.png'})
await b.close()

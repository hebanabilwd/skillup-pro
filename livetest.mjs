import { chromium } from 'playwright-core'
const B='https://hebanabilwd.github.io/skillup-pro/'
const csv=`الكود,First Name,اسم العائلة,Email,القسم,المسمى الوظيفي,تاريخ الالتحاق,الراتب
ISG-0301,Omar,Khaled,omar.khaled@example.com,المبيعات,ممثل مبيعات,2026-12-01,18000
ISG-0302,Salma,Hassan,salma.hassan@example.com,HR,أخصائي توظيف,2026-12-01,21000
ISG-0001,Dupe,Code,dupe@example.com,HR,أخصائي,2026-12-01,15000
ISG-0303,,NoName,nobody@example.com,Finance,محاسب,2026-12-01,17000
ISG-0304,Nour,Adel,not-an-email,IT,مطور,2026-12-01,25000`
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await (await b.newContext({viewport:{width:1440,height:1050}})).newPage()
p.on('pageerror',e=>console.log('PE',String(e).slice(0,150)))
await p.goto(B,{waitUntil:'networkidle'}); await p.evaluate(()=>localStorage.clear())
await p.goto(B,{waitUntil:'networkidle'})
await p.getByText('Company admin (ISG)',{exact:true}).click(); await p.waitForTimeout(6500)
await p.goto(B+'#/app/employees',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(4000)
console.log('EMPL BTNS:',JSON.stringify(await p.locator('button').allInnerTexts()))
await p.getByRole('button',{name:/Import|استيراد/}).first().click(); await p.waitForTimeout(1500)
await p.locator('input[type=file]').setInputFiles({name:'staff.csv',mimeType:'text/csv',buffer:Buffer.from(csv)})
await p.waitForTimeout(3500)
await p.screenshot({path:'/downloads/skillup-import-preview.png'})
console.log('PREVIEW:',(await p.evaluate(()=>document.body.innerText)).slice(-800).replace(/\n/g,' | '))
const conf=p.getByRole('button',{name:/Import|استيراد/}).last()
console.log('conf label:',await conf.innerText())
await conf.click(); await p.waitForTimeout(8000)
await p.screenshot({path:'/downloads/skillup-import-done.png'})
console.log('DONE:',(await p.evaluate(()=>document.body.innerText)).slice(-700).replace(/\n/g,' | '))
await b.close()

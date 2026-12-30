import { chromium } from 'playwright-core'
const csv=`الكود,First Name,اسم العائلة,Email,القسم,المسمى الوظيفي,تاريخ الالتحاق,الراتب
ISG-0501,Omar,Khaled,omar.k5@example.com,Sales,ممثل مبيعات,2026-12-20,18000`
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']})
const p=await (await b.newContext({viewport:{width:1440,height:1000}})).newPage()
const B='http://localhost:4173/'
await p.goto(B,{waitUntil:'networkidle'});await p.evaluate(()=>localStorage.clear())
await p.goto(B,{waitUntil:'networkidle'})
await p.getByText('Company admin (ISG)',{exact:true}).click();await p.waitForTimeout(6000)
await p.goto(B+'#/app/employees',{waitUntil:'domcontentloaded'});await p.waitForTimeout(3500)
await p.getByRole('button',{name:/^Import$/}).click({force:true});await p.waitForTimeout(1200)
await p.locator('input[type=file]').setInputFiles({name:'s.csv',mimeType:'text/csv',buffer:Buffer.from(csv)})
await p.waitForTimeout(3000)
console.log('CODEVAL:',await p.locator('input.input').first().inputValue().catch(()=>'n/a'))
console.log('TXT:',(await p.evaluate(()=>document.body.innerText)).slice(-260).replace(/\n/g,' | '))
await b.close()

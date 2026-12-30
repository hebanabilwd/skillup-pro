import { chromium } from 'playwright-core'
const B='https://hebanabilwd.github.io/skillup-pro/'
const csv=`الكود,First Name,اسم العائلة,Email,القسم,المسمى الوظيفي,تاريخ الالتحاق,الراتب
ISG-0401,Omar,Khaled,omar.khaled2@example.com,المبيعات,ممثل مبيعات,2026-12-15,18000
ISG-0402,Salma,Hassan,salma.hassan2@example.com,Sales,أخصائي توظيف,2026-12-15,21000
ISG-0001,Dupe,Code,dupe2@example.com,Sales,أخصائي,2026-12-15,15000
ISG-0403,,NoName,nobody2@example.com,Sales,محاسب,2026-12-15,17000
ISG-0404,Nour,Adel,not-an-email,Sales,مطور,2026-12-15,25000`
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const ctx=await b.newContext({viewport:{width:1440,height:1080}}); const p=await ctx.newPage()
async function login(t){await p.goto(B,{waitUntil:'networkidle'});await p.evaluate(()=>localStorage.clear());await p.goto(B,{waitUntil:'networkidle'});await p.getByText(t,{exact:true}).click();await p.waitForTimeout(6500)}
await login('Company admin (ISG)')
await p.goto(B+'#/app/employees',{waitUntil:'domcontentloaded'});await p.waitForTimeout(4000)
await p.getByRole('button',{name:/^Import$/}).click();await p.waitForTimeout(1200)
await p.locator('input[type=file]').setInputFiles({name:'staff.csv',mimeType:'text/csv',buffer:Buffer.from(csv)})
await p.waitForTimeout(3500)
console.log('PREV:',(await p.evaluate(()=>document.body.innerText)).slice(-450).replace(/\n/g,' | '))
await p.screenshot({path:'/downloads/skillup-import-preview.png'})
const conf=p.getByRole('button',{name:/^Import \d+$/}).last()
await conf.click();await p.waitForTimeout(7000)
await p.screenshot({path:'/downloads/skillup-import-done.png'})
console.log('DONE:',(await p.evaluate(()=>document.body.innerText)).slice(-350).replace(/\n/g,' | '))
await login('Platform owner')
await p.goto(B+'#/app/platform',{waitUntil:'domcontentloaded'});await p.waitForTimeout(4000)
await p.getByRole('button',{name:/New company|شركة جديدة/}).first().click();await p.waitForTimeout(1200)
const stamp=Date.now().toString().slice(-4)
const mail=`admin@skyline-${stamp}.com`
await p.locator('input').nth(0).fill(`Skyline Foods ${stamp}`)
const labels=await p.locator('label').allInnerTexts();console.log('LABELS:',JSON.stringify(labels))
const inputs=await p.locator('input').count();console.log('inputs',inputs)
await p.locator('input').nth(1).fill('Skyline Foods');await p.locator('input').nth(2).fill('EGP')
await p.locator('input').nth(3).fill('Mona Sherif');await p.locator('input').nth(4).fill(mail);await p.locator('input').nth(5).fill('SkillUp2026!')
await p.screenshot({path:'/downloads/skillup-newcompany-form.png'})
await p.getByRole('button',{name:/Create company|إنشاء الشركة/}).last().click();await p.waitForTimeout(9000)
await p.screenshot({path:'/downloads/skillup-admin-created.png'})
console.log('CREDS:',(await p.evaluate(()=>document.body.innerText)).slice(-600).replace(/\n/g,' | '))
await b.close()

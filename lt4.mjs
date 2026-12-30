import { chromium } from 'playwright-core'
const B='https://hebanabilwd.github.io/skillup-pro/'
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await (await b.newContext({viewport:{width:1440,height:1080}})).newPage()
p.on('pageerror',e=>console.log('PE',String(e).slice(0,120)))
const st=Date.now().toString().slice(-3)
const mail=`admin@skyline${st}.com`
await p.goto(B,{waitUntil:'networkidle'});await p.evaluate(()=>localStorage.clear())
await p.goto(B,{waitUntil:'networkidle'})
await p.getByText('Platform owner',{exact:true}).click();await p.waitForTimeout(6000)
await p.goto(B+'#/platform/companies',{waitUntil:'domcontentloaded'});await p.waitForTimeout(4500)
await p.getByRole('button',{name:/New company/}).first().click({force:true});await p.waitForTimeout(1500)
await p.getByPlaceholder('ACME').fill('SKY'+st)
await p.locator('input').first().fill('Skyline Foods')
await p.getByPlaceholder('Heba Nabil').fill('Mona Sherif')
await p.getByPlaceholder('hr@company.com').fill(mail)
await p.getByPlaceholder('••••••••').fill('SkillUp2026!')
await p.screenshot({path:'/downloads/skillup-newcompany-form.png'})
await p.getByRole('button',{name:/^Save$/}).last().click();await p.waitForTimeout(10000)
await p.screenshot({path:'/downloads/skillup-admin-created.png'})
console.log('CREDS:',(await p.evaluate(()=>document.body.innerText)).slice(-500).replace(/\n/g,' | '))
// prove the created admin can sign in
await p.evaluate(()=>localStorage.clear());await p.goto(B,{waitUntil:'networkidle'});await p.waitForTimeout(2000)
const em=p.locator('input[type=email]').first(); if(await em.count()){await em.fill(mail);await p.locator('input[type=password]').first().fill('SkillUp2026!')}
await p.getByRole('button',{name:/Sign in|دخول/}).last().click();await p.waitForTimeout(8000)
await p.screenshot({path:'/downloads/skillup-newadmin-signedin.png'})
console.log('NEWADMIN:',(await p.evaluate(()=>document.body.innerText)).slice(0,300).replace(/\n/g,' | '))
console.log('MAIL:',mail)
await b.close()

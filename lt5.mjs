import { chromium } from 'playwright-core'
const B='https://hebanabilwd.github.io/skillup-pro/'
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']})
const p=await (await b.newContext({viewport:{width:1440,height:1080}})).newPage()
await p.goto(B,{waitUntil:'networkidle'});await p.evaluate(()=>localStorage.clear())
await p.goto(B,{waitUntil:'networkidle'})
await p.getByText('Platform owner',{exact:true}).click();await p.waitForTimeout(6000)
await p.goto(B+'#/app/platform',{waitUntil:'domcontentloaded'});await p.waitForTimeout(5000)
console.log('URL:',p.url())
console.log('BTNS:',JSON.stringify(await p.locator('button').allInnerTexts()))
console.log('HEAD:',(await p.evaluate(()=>document.body.innerText)).slice(0,300).replace(/\n/g,' | '))
await b.close()

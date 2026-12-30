import { chromium } from 'playwright-core'
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const ctx=await b.newContext({viewport:{width:1440,height:960}})
const p=await ctx.newPage()
await p.goto('http://localhost:4173/',{waitUntil:'networkidle'})
await p.waitForTimeout(2000)
await p.getByText('Company admin (ISG)').click()
await p.waitForTimeout(6000)
// switch to Arabic
await p.locator('button[title="Language"]').click()
await p.waitForTimeout(3000)
await p.screenshot({path:'/downloads/skillup-03-dashboard-ar.png'})
console.log('dir', await p.evaluate(()=>document.documentElement.dir))
// mobile arabic
await p.setViewportSize({width:390,height:844})
await p.waitForTimeout(1500)
await p.screenshot({path:'/downloads/skillup-04-mobile-ar.png'})
// mobile english
await p.locator('button[title="Language"]').click()
await p.waitForTimeout(2500)
await p.screenshot({path:'/downloads/skillup-05-mobile-en.png'})
await b.close()

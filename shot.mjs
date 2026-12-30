import { chromium } from 'playwright-core'
const base='http://localhost:4173/'
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const ctx=await b.newContext({viewport:{width:1440,height:960},deviceScaleFactor:1})
const p=await ctx.newPage()
p.on('console',m=>{ if(m.type()==='error') console.log('PAGE ERR:',m.text().slice(0,200)) })
await p.goto(base,{waitUntil:'networkidle'})
await p.waitForTimeout(2500)
await p.screenshot({path:'/downloads/skillup-01-login.png'})
// sign in as company admin via demo chip
const btn=p.getByText('Company admin (ISG)')
await btn.click()
await p.waitForTimeout(6000)
await p.screenshot({path:'/downloads/skillup-02-dashboard.png'})
console.log('url',p.url())
console.log('title', await p.title())
await b.close()

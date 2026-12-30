import { chromium } from 'playwright-core'
const routes=['/app','/app/employees','/app/attendance','/app/leave','/app/requests','/app/payroll','/app/recruitment','/app/performance','/app/training','/app/tasks','/app/documents','/app/announcements','/app/reports','/app/org','/app/roles','/app/audit','/app/settings','/app/me','/app/me/attendance','/app/me/payslips']
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await (await b.newContext({viewport:{width:1440,height:960}})).newPage()
const errs=[]
p.on('console',m=>{ if(m.type()==='error') errs.push(m.text().slice(0,120)) })
p.on('pageerror',e=>errs.push('PAGEERROR '+String(e).slice(0,120)))
await p.goto('https://hebanabilwd.github.io/skillup-pro/',{waitUntil:'networkidle'})
await p.getByText('Company admin (ISG)').click()
await p.waitForTimeout(6000)
for(const r of routes){
  errs.length=0
  await p.goto('https://hebanabilwd.github.io/skillup-pro/#'+r,{waitUntil:'domcontentloaded'})
  await p.waitForTimeout(3200)
  const body=await p.evaluate(()=>document.body.innerText.length)
  const title=await p.evaluate(()=>document.querySelector('h1')?.innerText||'')
  console.log(r.padEnd(22), 'chars', String(body).padStart(5), '| h1:', title.slice(0,28), errs.length? '| ERR '+errs[0] : '')
}
// exercise a real write: approve the first pending request
await p.goto('https://hebanabilwd.github.io/skillup-pro/#/app/requests',{waitUntil:'domcontentloaded'})
await p.waitForTimeout(3500)
const before=await p.getByText('Pending').count()
const approve=p.getByRole('button',{name:/Approve/}).first()
if(await approve.count()){ await approve.click(); await p.waitForTimeout(4000); console.log('approved a request; pending badges before',before,'after',await p.getByText('Pending').count()) } else console.log('no approve button found')
await p.screenshot({path:'/downloads/skillup-live-requests.png'})
await b.close()

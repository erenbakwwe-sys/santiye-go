// gerçek siteyi telefon boyunda, kaydırarak çeker (yalnızca zorunlu çerez seçilir)
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2.5,isMobile:true,hasTouch:true,locale:'tr-TR'});const p=await c.newPage();
await p.goto('https://santiyego.com/ilanlar?category=is-makineleri',{waitUntil:'networkidle',timeout:45000});await p.getByRole('button',{name:/zorunlu/i}).click();await p.waitForTimeout(600);
const H=await p.evaluate(()=>document.documentElement.scrollHeight);for(let y=0;y<H;y+=500){await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);await p.waitForTimeout(250)}await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await p.waitForTimeout(800);
const t=await p.evaluate(()=>[...document.querySelectorAll('h2,h3,a')].filter(e=>/Kiralık|Ekskavatör|Forklift|Vinç/.test(e.innerText||'')).map(e=>[e.tagName,Math.round(e.getBoundingClientRect().top+scrollY),e.innerText.slice(0,70).replace(/\n/g,' ')]));console.log(H,JSON.stringify(t));
const tel=await p.evaluate(()=>(document.body.innerText.match(/(\+90|0)\s?5\d\d[\s\d]{7,}/g)||[]));console.log('telefon',tel.length);
require('fs').mkdirSync('ekran',{recursive:true});await p.screenshot({path:'ekran/tam.png',fullPage:true});
for(let i=0;i<=60;i++){const y=Math.round(i*30);await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);await p.waitForTimeout(40);await p.screenshot({path:`ekran/${String(i).padStart(3,'0')}.png`})}
await b.close()})()

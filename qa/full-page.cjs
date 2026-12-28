// 完整版（/report/）：沒有通行碼也能從影片看到最後一頁，而且不影響上台那場。加網址參數可測線上版
const live=process.argv[2]
const run=async({b,base,assert,wait,snapshot})=>{
 const dir='qa/shots/完整_',errors=[],calls=[]
 require('fs').mkdirSync('qa/shots',{recursive:true})
 const open=async(o)=>{const p=await(await b.newContext(o)).newPage();p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>/\/(events|join|vote|command)$/.test(new URL(r.url()).pathname)&&calls.push(r.url()));await p.goto(base+'/report/');await p.waitForURL(/full\.html/);await p.waitForSelector('main[data-scene=ready]',{state:'attached',timeout:30000});await p.waitForSelector('#deck.on');return p}
 const before=await snapshot?.()
 const at=(p,id,t=9000)=>p.waitForSelector('main[data-scene="'+id+'"]',{state:'attached',timeout:t})
 const scene=p=>p.getAttribute('main','data-scene')
 const pc=await open({viewport:{width:1280,height:720}}),ph=await open({viewport:{width:844,height:390},hasTouch:true,isMobile:true}),up=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 await wait(600);for(const [p,n] of [[pc,'電腦'],[ph,'橫拿'],[up,'直拿']])await p.screenshot({path:dir+n+'_開始.jpg'})
 const walk=async(p,name,skip,pick)=>{
 await p.locator('[data-from=film]').click();await at(p,'1a',30000);assert.equal(await p.textContent('#sound'),'靜音')
 const seen=['1a'],choice=now=>now==='8d'&&name==='電腦'?3:pick   // 電腦那位第二輪點新的第四個選項
 for(let i=0;i<60;i++){
 const now=await scene(p);if(now==='p23')break
 if(now==='scan'){await wait(400);await p.screenshot({path:dir+name+'_'+now+'.jpg'})}
 if(now==='6c'||now==='8d'){const r=await p.locator('.poll .row').nth(choice(now)).boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;await (name==='橫拿'?p.touchscreen.tap(x,y):p.mouse.click(x,y));await wait(700);assert.equal(JSON.parse(await p.getAttribute('main','data-rounds'))[now==='6c'?0:1][choice(now)],1);assert.equal(await scene(p),now,'投票不可換頁');await p.screenshot({path:dir+name+'_'+now+'.jpg'})}
 await skip(p);await p.waitForFunction(x=>document.querySelector('main').dataset.scene!==x,now,{timeout:9000});seen.push(await scene(p));await wait(120)
 if(['p2','p11'].includes(seen.at(-1))){await wait(1800);await p.screenshot({path:dir+name+'_'+seen.at(-1)+'.jpg'})}
 }
 assert.equal(seen.filter(x=>/^p\d/.test(x)).length,22,name);assert(seen.includes('7'+'ABC'[pick]));assert(!['A','B','C'].some((x,i)=>i!==pick&&seen.includes('7'+x)))
 const deck=p.frames().find(f=>f.url().includes('/report/'));assert.equal(await deck.evaluate(()=>GZReport.page),23)
 console.log(name,'走完',seen.length,'幕，第 11 頁：',await deck.evaluate(()=>GZReport.slides[10].querySelector('[data-gz-id=status]').textContent))
 }
 const tap=async p=>{const hold=await p.evaluate(()=>/^(p\d|compare)/.test(document.querySelector('main').dataset.scene));await p.touchscreen.tap(p.viewportSize().width*.95,p.viewportSize().height*.7);if(!hold){await wait(80);await p.touchscreen.tap(p.viewportSize().width*.95,p.viewportSize().height*.7)}}
 await Promise.all([walk(pc,'電腦',p=>p.keyboard.press('Shift+ArrowRight'),1),walk(ph,'橫拿',tap,2),(async()=>{await up.locator('[data-from=p2]').click();await at(up,'p2');await up.touchscreen.tap(330,400);await at(up,'p3');await up.touchscreen.tap(40,400);await at(up,'p2');console.log('直拿 只看簡報 可以')})(),
 // 不碰任何按鍵，影片與兩次投票要自己播到「兩輪對照」
 (async()=>{const p=await open({viewport:{width:1280,height:720}});await p.locator('[data-from=film]').click();await at(p,'1a',30000);const t=Date.now();await at(p,'compare',200000);console.log('放著自動播完影片 秒',Math.round((Date.now()-t)/1000))})()])
 assert.deepEqual(errors,[]);assert.deepEqual(calls,[],'完整版不可碰雲端投票')
 if(before)assert.equal((await snapshot()).session,before.session)
 console.log('完整版 PASS')
}
if(live){const {chromium}=require(require('path').join(require('os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));(async()=>{const b=await chromium.launch({channel:'chrome'});try{await run({b,base:live.replace(/\/$/,''),assert:require('node:assert/strict'),wait:ms=>new Promise(r=>setTimeout(r,ms))})}catch(e){console.error(e);process.exitCode=1}finally{await b.close()}})()}
else require('./common.cjs')(async({page,base,assert,wait,snapshot})=>{const p=await page('/');await run({b:p.context().browser(),base,assert,wait,snapshot})})

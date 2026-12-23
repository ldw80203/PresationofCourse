// 線上版實測：Pages 畫面＋雲端收票。真瀏覽器 6 個手機頁＋54 條模擬手機連線
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{chromium}=require(path.join(require('os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))
const site='https://ldw80203.github.io/PresationofCourse/',api='https://guiling-488929874030.asia-east1.run.app',key=fs.readFileSync('雲端設定_勿公開.yaml','utf8').match(/CONTROL_KEY: "(\w+)"/)[1]
const wait=ms=>new Promise(r=>setTimeout(r,ms)),dir='qa/shots/線上_';fs.mkdirSync('qa/shots',{recursive:true})
let retries=0
const get=async(u,o)=>{for(let i=1;;i++)try{return await fetch(u,o)}catch(e){if(i>3)throw Error(u.split('/').pop()+' '+(e.cause?.code||e.message));retries++;await wait(400*i)}}
const post=async(p,d,code=200)=>{const r=await get(api+'/'+p,{method:'POST',headers:{'Content-Type':'application/json',Origin:new URL(site).origin},body:JSON.stringify(d)});assert.equal(r.status,code,p);return r.json()}
const cmd=(action,value)=>post('command',{key,action,value})
;(async()=>{const b=await chromium.launch({channel:'chrome'}),errors=[],streams=[];try{
 await cmd('reset')
 const open=async(u,w,h)=>{const c=await b.newContext({viewport:{width:w,height:h}}),p=await c.newPage(),t=Date.now();p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>e.type()==='error'&&errors.push(e.text()));await p.goto(site+u);await p.waitForSelector('main[data-scene]',{state:'attached',timeout:30000});return Object.assign(p,{ms:Date.now()-t})}
 const [screen,cue,...phones]=await Promise.all([open('screen#'+key,1920,1080),open('cue#'+key,1280,720),...Array.from({length:6},()=>open('',390,844))])
 console.log('大螢幕載入 ms',screen.ms,'手機載入 ms',phones.map(p=>p.ms).join())
 let session,delays=[];const ids=Array.from({length:54},(_,i)=>(i+1).toString(16).padStart(32,'0'))
 await Promise.all(ids.map(async()=>{const ac=new AbortController(),r=await get(api+'/events',{signal:ac.signal});streams.push(ac);(async()=>{const d=new TextDecoder();try{for await(const c of r.body){const m=d.decode(c).match(/data: (.*)\n/);if(m){session=JSON.parse(m[1]).session}}}catch{}})()}))
 while(!session)await wait(50)
 let t=Date.now();await Promise.all(ids.map(id=>post('join',{id,session})));await screen.waitForSelector('main[data-count="60"]',{state:'attached'});console.log('60 人加入到大螢幕 ms',Date.now()-t)
 await screen.click('#sound');await screen.getByText('靜音').waitFor({timeout:20000})
 await cmd('start',1);await screen.waitForSelector('main[data-scene="6c"]',{state:'attached'});await phones[0].locator('#ballot button').nth(1).waitFor()
 t=Date.now();await Promise.all([...ids.map((id,i)=>post('vote',{id,session,round:1,vote:i<12?0:i<42?1:2})),...phones.map(p=>p.locator('#ballot button').nth(1).click())])
 await screen.waitForSelector('main[data-rounds="[[12,36,12],[0,0,0]]"]',{state:'attached'});console.log('60 票到大螢幕 ms',Date.now()-t)
 await screen.screenshot({path:dir+'投票.jpg'});await phones[0].screenshot({path:dir+'手機.jpg'})
 await cmd('stop');for(const s of ['7B','p5','p6']){if(s!=='7B')await screen.keyboard.press('ArrowRight');await screen.waitForSelector('main[data-scene="'+s+'"]',{state:'attached'})}
 await wait(2300);const deck=screen.frames().find(f=>f.url().includes('/report/'));assert.equal(await deck.evaluate(()=>GZReport.slides[5].querySelector('[data-gz-id=status]').textContent),'現場共 60 票　　各選項依序為 12、36、12 票');await screen.screenshot({path:dir+'結果.jpg'})
 assert.equal(await cue.frames().find(f=>f.url().startsWith(api)).evaluate(()=>GZCue.page),6)
 await cmd('start',2);await phones[0].getByText('老實選，這是匿名的').waitFor();await Promise.all(ids.map((id,i)=>post('vote',{id,session,round:2,vote:i%3})))
 await screen.waitForSelector('main[data-rounds="[[12,36,12],[18,18,18]]"]',{state:'attached'})
 await post('command',{action:'next',key:'wrong'},403);assert.equal((await fetch(api+'/c/wrong/')).status,404);assert.equal((await fetch(api+'/cue/script.js')).status,404)
 assert.equal((await fetch(api+'/join',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://evil.example'},body:'{}'})).status,403)
 assert.deepEqual(errors,[]);console.log('線上測試 PASS　模擬端重試次數',retries)
}catch(e){console.error(String(e.stack).replaceAll(key,'***'),errors);process.exitCode=1}finally{streams.forEach(a=>a.abort());await cmd('reset');await b.close()}})()

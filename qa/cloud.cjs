// 模擬 GitHub Pages（不同網域、子路徑）連雲端收票程式
const http=require('http'),fs=require('fs'),path=require('path'),{spawn}=require('child_process'),assert=require('assert/strict'),{chromium}=require(path.join(require('os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))
const P=8301,A=8302,site='http://localhost:'+P,api='http://127.0.0.1:'+A,key='qa-only-key-0123456789',types={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',webp:'image/webp',png:'image/png',jpg:'image/jpeg',wav:'audio/wav'}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const pages=http.createServer((q,r)=>{let u=q.url.split('?')[0];if(!u.startsWith('/PresationofCourse/')){r.writeHead(404);return r.end()}u=u.slice(19)||'index.html';if(u.endsWith('/'))u+='index.html';let f='docs/'+u;if(!path.extname(f))f+='.html';if(!fs.existsSync(f)){r.writeHead(404);return r.end()}
 let b=fs.readFileSync(f);if(u==='config.js')b="export const API='"+api+"'";r.writeHead(200,{'Content-Type':types[f.split('.').pop()]});r.end(b)}).listen(P)
const srv=spawn(process.execPath,['server.js'],{env:{...process.env,K_SERVICE:'qa',PORT:A,CONTROL_KEY:key,SITE_ORIGIN:site},stdio:'inherit'})
;(async()=>{let b;try{await wait(1500);const errors=[];b=await chromium.launch({channel:'chrome'})
 const open=async(u,w,h)=>{const c=await b.newContext({viewport:{width:w,height:h}}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>e.type()==='error'&&errors.push(e.text()+' '+e.location().url));p.on('requestfailed',r=>errors.push('fail '+r.url()));await p.goto(site+'/PresationofCourse/'+u);await p.waitForSelector('main[data-scene]',{state:'attached',timeout:15000});return p}
 const [screen,cue,control,ph1,ph2]=await Promise.all([open('screen#'+key,1920,1080),open('cue#'+key,1280,720),open('control#'+key,1100,800),open('',390,844),open('',390,844)])
 await screen.waitForSelector('main[data-count="2"]',{state:'attached'})
 await control.click('[data-a=start1]');await ph1.locator('#ballot button').nth(2).click();await ph2.locator('#ballot button').nth(2).click()
 await screen.waitForSelector('main[data-rounds="[[0,0,2],[0,0,0,0]]"]',{state:'attached'})
 await control.click('[data-a=stop]');await screen.waitForSelector('main[data-scene="7C"]',{state:'attached'})
 for(let i=0;i<40&&!(await screen.$('main[data-scene="p11"]'));i++){await control.click('[data-a=next]');await wait(120)}
 await screen.waitForSelector('main[data-scene="p11"]',{state:'attached'})
 await wait(2300);const deck=screen.frames().find(f=>f.url().includes('/report/'));assert.equal(await deck.evaluate(()=>GZReport.slides[10].querySelector('[data-gz-id=status]').textContent),'現場共 2 票　　各選項依序為 0、0、2 票')
 assert.equal(await cue.frames().find(f=>f.url().startsWith(api)).evaluate(()=>GZCue.page),11)
 const evil=await fetch(api+'/join',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://evil.example'},body:'{}'});assert.equal(evil.status,403)
 assert.equal((await fetch(api+'/events',{method:'OPTIONS',headers:{Origin:'https://evil.example'}})).status,403)
 assert.deepEqual(errors,[]);console.log('跨網域測試 PASS')
}catch(e){console.error(e);process.exitCode=1}finally{await b?.close();srv.kill();pages.close()}})()

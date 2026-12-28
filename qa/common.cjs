const {chromium}=require(process.env.PW||require('path').join(require('os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')),{spawn}=require('node:child_process'),assert=require('node:assert/strict'),fs=require('node:fs')
const wait=ms=>new Promise(r=>setTimeout(r,ms))
module.exports=async function(fn){
 const preview=process.argv.includes('preview')
 const server=spawn(process.execPath,['server.js','--test'])
 const errors=[],base='http://127.0.0.1:'+(process.env.QA_PORT||8194)
 let log='',browser
 server.stdout.on('data',x=>log+=x)
 server.stderr.on('data',x=>console.error(x.toString()))
 try{
 for(let i=0;i<80&&!log.includes('/control#');i++)await wait(100)
 const key=log.match(/control#(\w+)/)?.[1];assert(key)
 const post=async(path,data,code=200)=>{
 const r=await fetch(base+'/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 assert.equal(r.status,code,path+' '+JSON.stringify(data));return r.json()
 }
 const cmd=(action,value)=>post('command',{key,action,value})
 const story=(await (await fetch(base+'/story.json')).json()).scenes
 browser=await chromium.launch({channel:"chrome",args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 async function page(path,width=1280,height=720){
 const p=await browser.newPage({viewport:{width,height}})
 p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 p.on('console',e=>{if(e.type()==='error'&&!e.text().includes('ERR_FAILED'))errors.push(e.text())})
 await p.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort())
 await p.goto(base+path,{waitUntil:'domcontentloaded'})
 await p.waitForSelector('main[data-scene]',{state:'attached',timeout:12000})
 return p
 }
 const snapshot=async()=>{
 const controller=new AbortController(),r=await fetch(base+'/events',{signal:controller.signal})
 const packet=(await r.body.getReader().read()).value;controller.abort()
 return JSON.parse(new TextDecoder().decode(packet).split('\n\n').filter(x=>x.startsWith('data: ')).at(-1).slice(6))   // 一次可能收到兩則，取最新的
 }
 await fn({cmd,post,story,page,wait,base,errors,key,snapshot,assert,fs,preview})
 console.log('console errors',errors);assert.deepEqual(errors,[])
 }catch(e){console.error(e);process.exitCode=1}
 finally{server.kill();await browser?.close()}
}

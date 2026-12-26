// 線上版觸控換頁：手機點左右半邊，大螢幕要跟著換
const fs=require('fs'),path=require('path'),{chromium}=require(path.join(require('os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))
const site='https://ldw80203.github.io/PresationofCourse/',api='https://guiling-488929874030.asia-east1.run.app',key=fs.readFileSync('雲端設定_勿公開.yaml','utf8').match(/CONTROL_KEY: "(\w+)"/)[1]
const cmd=(action,value)=>fetch(api+'/command',{method:'POST',headers:{'Content-Type':'application/json',Origin:new URL(site).origin},body:JSON.stringify({key,action,value})})
;(async()=>{const b=await chromium.launch({channel:'chrome'});try{
 await cmd('reset')
 const pc=await b.newPage(),m=await (await b.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true})).newPage()
 await Promise.all([pc.goto(site+'screen#'+key),m.goto(site+'screen#'+key)])
 const at=id=>Promise.all([pc,m].map(p=>p.waitForSelector('main[data-scene="'+id+'"]',{state:'attached',timeout:9000}))).then(()=>new Promise(r=>setTimeout(r,250)))
 const right=()=>m.touchscreen.tap(700,150),left=()=>m.touchscreen.tap(150,150)
 await at('ready');await right();await at('1a');await right();await right();await at('1b')
 await cmd('start',1);await cmd('stop');await cmd('route',1);await at('7B');for(let i=0;i<12&&!(await pc.$('main[data-scene="compare"]'));i++){await cmd('next');await new Promise(r=>setTimeout(r,300))}await at('compare');await right();await at('p2');await right();await at('p3');await left();await at('p2')
 await m.goto(site+'report/?slides');await m.touchscreen.tap(700,150);console.log('單獨簡報頁',await m.evaluate(()=>GZReport.page))
 console.log('線上觸控 PASS')
}catch(e){console.error(String(e).replaceAll(key,'***'));process.exitCode=1}finally{await cmd('reset');await b.close()}})()

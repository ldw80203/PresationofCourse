// 大螢幕單一視窗：鍵盤、簡報票數、提詞同步
require('./common.cjs')(async({cmd,post,page,wait,key,base,snapshot,assert,story})=>{
 const dir='qa/shots/';require('fs').mkdirSync(dir,{recursive:true})
 const screen=await page('/screen#'+key,1920,1080),cue=await page('/cue#'+key,1280,720),phone=await page('/',390,844)
 const at=id=>screen.waitForSelector('main[data-scene="'+id+'"]',{state:'attached',timeout:9000})
 const deck=()=>screen.frames().find(f=>f.url().includes('/report/'))
 const cueFrame=()=>cue.frames().find(f=>f.url().includes('/c/'))
 const vals=n=>deck().evaluate(n=>[...GZReport.slides[n-1].querySelectorAll('[data-gz-role="比例"]')].map(x=>x.textContent).join(),n)
 const status=n=>deck().evaluate(n=>GZReport.slides[n-1].querySelector('[data-gz-id=status]').textContent,n)
 assert(!screen.url().includes('#'),'通行碼不可留在網址')
 await screen.waitForSelector('#deck.on')
 await phone.getByText('你是第 1 個點開的人').waitFor()
 // 第一次按右鍵只開聲音，第二次才開演
 await screen.keyboard.press('ArrowRight');await screen.getByText('靜音').waitFor({timeout:15000});assert.equal((await snapshot()).scene,'ready')
 await screen.keyboard.press('ArrowRight');await at('1a')
 // 影片播放中誤按不跳，Shift 才跳
 await screen.keyboard.press('ArrowRight');await wait(250);assert.equal((await snapshot()).scene,'1a')
 for(const id of ['1b','2','3a','3b','3c','scan']){await screen.keyboard.press('Shift+ArrowRight');await at(id);if(id==='3b'){await wait(300);await screen.screenshot({path:dir+'S室友給他看.jpg'})}}
 assert.equal(await cueFrame().evaluate(()=>GZCue.page),1);await wait(1300);assert((await cueFrame().evaluate(()=>GZCue.remaining))<114.5)
 await wait(300);await screen.screenshot({path:dir+'A掃碼.jpg'})
 const session=(await snapshot()).session,id=i=>i.toString(16).padStart(32,'0')
 await Promise.all(Array.from({length:41},(_,i)=>post('join',{id:id(i+1),session})))
 assert.equal(await phone.locator('#views').textContent(),'42 次觀看　・　剛剛');assert.equal(await phone.locator('#ballot').isVisible(),false);await phone.screenshot({path:dir+'L手機影片.jpg'})
 await screen.keyboard.press('ArrowRight');await at('p2')
 await wait(500);assert.equal(await deck().evaluate(()=>GZReport.page),2);await screen.screenshot({path:dir+'B簡報2.jpg'})
 // 連按三下同一步只走一步
 await Promise.all([0,1,2].map(()=>post('command',{key,action:'next',from:'p2'})));assert.equal((await snapshot()).scene,'night')
 await wait(200);assert.equal(await cueFrame().evaluate(()=>GZCue.page),3)
 await cmd('start',1);await at('6c')
 await Promise.all(Array.from({length:41},(_,i)=>post('vote',{id:id(i+1),session,round:1,vote:i<8?0:i<32?1:2})))
 await wait(250);await screen.screenshot({path:dir+'C投票中.jpg'})
 let cut=0;await phone.route('**/vote',r=>cut++<2?r.abort():r.continue());await phone.locator('#ballot button').nth(1).click();await wait(1400);assert.equal(cut,3);assert.deepEqual((await snapshot()).rounds[0],[8,25,9]);await wait(900);await screen.screenshot({path:dir+'D投票後.jpg'})
 await phone.screenshot({path:dir+'M手機投票.jpg'});await cmd('stop');await at('7B');await phone.getByText('先不推薦，有連結還能看').waitFor();await screen.keyboard.press('ArrowRight');await at('p5');await screen.keyboard.press('ArrowRight');await at('p6')
 await wait(850);await screen.screenshot({path:dir+'E結果進場.jpg'});await wait(1500);await screen.screenshot({path:dir+'F結果.jpg'})
 assert.equal(await vals(6),'19%,60%,21%');assert.equal(await status(6),'現場共 42 票　　各選項依序為 8、25、9 票')
 // 舉手投票：手動輸入後，簡報當場更新
 await cmd('manual',[40,10,10,20,5,5,30]);await wait(300);assert.equal(await vals(6),'25%,25%,50%')
 await cmd('live');await wait(300);assert.equal(await vals(6),'19%,60%,21%')
 await cmd('start',2);await at('8d');await Promise.all(Array.from({length:41},(_,i)=>post('vote',{id:id(i+1),session,round:2,vote:i%3})))
 await wait(900);await screen.screenshot({path:dir+'G第二輪.jpg'})
 await phone.getByText('已存到你的手機').waitFor();await wait(500);{const r=await phone.locator('#clip').boundingBox();assert(r.width>=389&&r.y<60,'第二輪影片要看得到 '+JSON.stringify(r))};await phone.screenshot({path:dir+'N手機第二輪.jpg'});await cmd('stop');await at('result');for(const p of ['p7','p8']){await screen.keyboard.press('ArrowRight');await at(p)}
 await wait(2300);await screen.screenshot({path:dir+'H第二輪結果.jpg'});assert.equal(await vals(8),'34%,34%,32%')
 await cue.screenshot({path:dir+'I提詞.jpg'});assert.equal(await cueFrame().evaluate(()=>GZCue.page),8)
 for(const p of ['p9','p10','10']){await screen.keyboard.press('ArrowRight');await at(p)}
 await at('compare');await wait(400);assert.equal(await screen.locator('#deck.on').count(),0);await screen.screenshot({path:dir+'J對照.jpg'})
 await phone.getByText('第一輪　B').waitFor();await phone.screenshot({path:dir+'K手機結尾.jpg'})
 for(const p of ['p11','p12']){await screen.keyboard.press('ArrowRight');await at(p)}
 await screen.keyboard.press('ArrowLeft');await at('p11')
 // 平手、零票：簡報與鍵盤
 await cmd('reset');await cmd('start',1);await cmd('stop');await at('tie');await screen.keyboard.press('3');await at('7C');await phone.getByText('這部影片已經關閉').waitFor();await phone.screenshot({path:dir+'O手機關閉.jpg'})
 for(const p of ['p5','p6']){await screen.keyboard.press('ArrowRight');await at(p)}
 await wait(2000);assert.equal(await vals(6),'—,—,—');assert.equal(await status(6),'尚未收到投票')
 // 重新整理大螢幕，停在同一頁
 await screen.reload();await at('p6');await wait(2600);assert.equal(await deck().evaluate(()=>GZReport.page),6)
 await screen.keyboard.press('ArrowLeft');await at('p5')
 // 手機操作大螢幕：按鈕、滑動、平手選擇
 await cmd('reset');const {chromium}=require(require('path').join(require('os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))
 const mob=await screen.context().browser().newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true}),m=await mob.newPage();await m.goto(base+'/screen#'+key);const mat=id=>m.waitForSelector('main[data-scene="'+id+'"]',{state:'attached',timeout:9000})
 await mat('ready');const nx=m.locator('#pad [data-go=next]');const R=()=>m.touchscreen.tap(700,150),Lf=()=>m.touchscreen.tap(150,150);await R();await mat('1a');await wait(200);await R();await wait(300);await m.getByText('影片播放中，再點一次跳過').waitFor();assert.equal((await snapshot()).scene,'1a');await m.screenshot({path:dir+'T手機點影片.jpg'});await R();await mat('1b');await wait(200);await nx.tap();await wait(200);assert.equal((await snapshot()).scene,'1b');await nx.tap();await mat('2')
 await cmd('start',1);await cmd('stop');await mat('tie');await m.locator('[data-tie="1"]').tap();await mat('7B')
 const swipe=(a,b)=>m.evaluate(([a,b])=>{const t=x=>new Touch({identifier:1,target:document.body,clientX:x,clientY:200});document.body.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[t(a)],changedTouches:[t(a)]}));document.body.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[t(b)]}))},[a,b])
 await swipe(600,300);await mat('p5');await swipe(600,300);await mat('p6');await swipe(300,600);await mat('p5');await nx.tap();await mat('p6');await wait(200);await Lf();await mat('p5');await wait(200);await R();await mat('p6');await wait(200);await R();await mat('8a');await wait(200);await Lf();await mat('p6');await wait(2000);await m.screenshot({path:dir+'P手機控制.jpg'})
 await m.setViewportSize({width:390,height:844});await wait(300);await m.touchscreen.tap(60,420);await mat('p5');await wait(200);await m.touchscreen.tap(330,420);await mat('p6');await wait(300);await m.screenshot({path:dir+'Q手機直式.jpg'})
 await m.goto(base+'/report/');await m.touchscreen.tap(300,300);assert.equal(await m.evaluate(()=>GZReport.page),2);await m.touchscreen.tap(60,300);assert.equal(await m.evaluate(()=>GZReport.page),1)
 await m.goto(base+'/control#'+key);await mat('p6');await m.screenshot({path:dir+'R手機控制頁.jpg'});await m.locator('[data-a=next]').tap();await mat('8a')
 const v=await mob.newPage();await v.goto(base+'/screen');await wait(600)
 // 沒有通行碼的人打不開提詞、也不能換頁
 for(const u of ['/c/','/c/wrong/','/c/wrong/script.js','/cue/script.js','/server.js','/../server.js'])assert.equal((await fetch((process.env.BASE||'http://127.0.0.1:'+(process.env.QA_PORT||8194))+u)).status,404,u)
 await post('command',{action:'next',key:'wrong'},403)
 console.log('整合測試 PASS')
})

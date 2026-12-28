require('./common.cjs')(async({cmd,post,base,story,page,wait,key,snapshot,assert,fs,preview})=>{
 const route=story.filter(x=>x.branch===undefined||x.branch===1).map(x=>x.id)
 const scan=route.indexOf('scan'),poll=route.indexOf(story.find(x=>x.round===1).id)
 const dest='qa/shots';fs.mkdirSync(dest,{recursive:true})
 const screen=await page('/screen'),control=await page('/control#'+key,1152,860)
 const phone=await page('/',390,844)
 const shot=async(id,p=phone)=>{await wait(85);await p.screenshot({path:dest+'/'+p.viewportSize().width+'-'+id+'.jpg',quality:92})}
 const at=async(id,p=screen)=>p.waitForSelector('main[data-scene="'+id+'"]',{state:'attached',timeout:5000})
 const advance=async id=>{await cmd('next');await at(id);await at(id,phone);await shot(id)}
 const check=async votes=>{
 const snap=await snapshot()
 assert.deepEqual(snap.rounds,votes)
 await screen.waitForFunction(v=>document.querySelector('main').dataset.rounds===JSON.stringify(v),votes,{timeout:3500})
 }
 const {session}=await snapshot()
 const user=i=>({id:i.toString(16).padStart(32,'0'),session})
 const batch=(n,fn)=>Promise.all(Array.from({length:n},(_,i)=>fn(i+1)))
 const join=i=>post('join',user(i))
 const vote=(i,round,vote)=>post('vote',{...user(i),round,vote})
 await phone.getByText('你是第 1 個點開的人').waitFor()
 await shot('00')
 for(const id of route.slice(0,scan+1))await advance(id)
 await phone.reload();await phone.getByText('你是第 1 個點開的人').waitFor()
 const t=Date.now()
 await batch(59,join)
 await screen.waitForSelector('main[data-count="60"]')
 await screen.evaluate(()=>new Promise(r=>setTimeout(()=>requestAnimationFrame(()=>r()),50)))
 console.log('1 to 60 ms',Date.now()-t)
 await shot('scan60',screen)
 for(const id of route.slice(scan+1,poll+1))await advance(id)
 const second=route.indexOf(story.find(x=>x.round===2).id)
 const result=route.indexOf(story.find(x=>x.screen==='result').id)
 const afterVote=async()=>{
 for(const id of route.slice(second+1,result+1)){await cmd('next');await at(id)}
 const [a,b,c,d]=(await snapshot()).rounds[1]
 const target=[c+' 個人，告訴了我。',a+' 個人，看過了，沒有說。',b+' 個人，又傳了出去。',d+' 個人，跟著笑我。']
 await screen.waitForFunction(()=>document.querySelectorAll('.responses>div').length===4&&[...document.querySelectorAll('.responses>div')].every(el=>getComputedStyle(el).visibility==='visible'),null,{timeout:6000})
 assert.deepEqual(await screen.locator('.responses>div').allTextContents(),target)
 console.log('C/A/B/D',c,a,b,d,'PASS')
 }
 assert.deepEqual(await phone.locator('#ballot button:visible em').allTextContents(),['A','B','C'])
 const labels=async r=>{
 const options=story.find(x=>x.round===r).choices
 assert.deepEqual(await phone.locator('#ballot button:visible').allTextContents(),options.map((x,i)=>'ABCD'[i]+x))
 await screen.waitForFunction(list=>list.every(x=>document.querySelector('#ui').textContent.includes(x)),options)
 }
 await labels(1)
 const choose=async n=>{await phone.locator('#ballot button').nth(n).click();await phone.locator('#ballot button').nth(n).and(phone.locator('[aria-pressed=true]')).waitFor({timeout:3500})}
 await phone.getByText(story.find(x=>x.round===1).target).waitFor();await choose(1);await choose(0)
 await batch(59,i=>vote(i,1,i%3))
 await check([[20,20,20],[0,0,0,0]])
 await phone.reload();await phone.locator('#ballot button[aria-pressed=true]').waitFor()
 assert.equal((await snapshot()).count,60)
 await choose(1);await check([[19,21,20],[0,0,0,0]])
 await shot('first-vote')
 await advance('7B')
 await join(60);assert.equal((await snapshot()).count,61)
 for(const id of route.slice(route.indexOf('7B')+1,second+1))await advance(id)
 await phone.getByText(/老實選，這是匿名的/).waitFor({timeout:4000})
 await phone.getByText(story.find(x=>x.round===2).target).waitFor();await labels(2);await choose(3);await check([[19,21,20],[0,0,0,1]]);await post('vote',{...user(1),round:2,vote:4},409);await batch(59,i=>vote(i,2,i<=9?(i+1)%3:i%3))
 await vote(60,2,0);await choose(2)
 await check([[19,21,20],[20,20,21,0]])
 await choose(1);await check([[19,21,20],[20,21,20,0]])
 await phone.reload();await phone.getByText(/老實選，這是匿名的/).waitFor()
 await phone.context().setOffline(true);await wait(520);await phone.context().setOffline(false)
 await phone.reload();await phone.getByText(/老實選，這是匿名的/).waitFor()
 await choose(2);await check([[19,21,20],[20,20,21,0]])
 await shot('second-vote');await shot('second-vote',screen);await shot('control',control)
 await afterVote();await join(61);for(const id of route.slice(result+1))await advance(id)
 assert.equal((await snapshot()).count,62)
 await post('join',user(62),409)
 await post('command',{action:'reset'},403);await post('command',{action:'reset',key:'wrong'},403)
 await phone.context().close()
 console.log('reload, reconnect, late join, final count, unauthorized PASS')
 await cmd('reset')
 const sid=(await snapshot()).session
 const register=async i=>post('join',{...user(i),session:sid})
 const cast=(i,round,vote)=>post('vote',{...user(i),session:sid,round,vote})
 const streams=await batch(60,async i=>{
 const ac=new AbortController(),r=await fetch(base+'/events',{signal:ac.signal})
 r.body.pipeTo(new WritableStream()).catch(()=>{});return ac
 })
 const start=Date.now()
 await batch(60,register)
 await screen.waitForSelector('main[data-count="60"]');await wait(40)
 console.log('60 SSE ms',Date.now()-start)
 await cmd('start',1);await batch(60,i=>cast(i,1,i%3));await check([[20,20,20],[0,0,0,0]])
 await cmd('stop');await at('tie');await cmd('route',0);await at('7A')
 await cmd('start',2);await batch(60,i=>cast(i,2,(i+1)%4));await check([[20,20,20],[15,15,15,15]])
 await afterVote();await shot('second-tie',screen)
 for(const ac of streams)ac.abort()
 for(const [r,id] of ['7A','7B','7C'].entries()){
 await cmd('start',1);await batch(60,i=>cast(i,1,r));await cmd('stop');await at(id)
 await cmd('next');await at('8a')
 }
 await cmd('reset');await cmd('start',1);await cmd('stop');await at('tie');await cmd('route',2);await at('7C')
 await cmd('start',2);await afterVote();await shot('zero',screen)
 await cmd('reset')
 const clickAction=async a=>Promise.all([control.waitForResponse(r=>r.url().endsWith('/command')&&r.status()===200),control.click('[data-a='+a+']')])
 await clickAction('plus');assert.equal((await snapshot()).count,1)
 await clickAction('minus');assert.equal((await snapshot()).count,0)
 for(const [i,n] of [72,12,40,20,32,16,24,9].entries())await control.locator('input').nth(i).fill(String(n))
 await clickAction('manual');await check([[12,40,20],[32,16,24,9]])
 for(const id of route){
 await cmd('next');await at(id)
 if(id===route[result]){
 await screen.locator('.responses b').last().waitFor()
 assert.deepEqual(await screen.locator('.responses b').allTextContents(),['24','32','16','9'])
 }
 }
 await shot('manual',screen)
 assert.equal((await snapshot()).real,0)
 await cmd('live');assert.equal((await snapshot()).count,0)
 console.log('A B C, both ties/zero, result counts, manual full sequence PASS')
})

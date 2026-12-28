require('./common.cjs')(async({cmd,page,story,assert,wait,snapshot,fs,post})=>{
 const screen=await page('/screen',1920,1080)
 const phone=await page('/',390,844)
 await phone.getByText('你是第 1 個點開的人').waitFor()
 await screen.click('#sound');await screen.getByText('靜音').waitFor()
 await screen.click('#full');await screen.waitForFunction(()=>document.fullscreenElement!==null)
 const timeline=story.filter(x=>x.branch===undefined||x.branch===1)
 const log=[];let previous=0,begin=Date.now()
 await cmd('next')
 for(const x of timeline){
 await screen.waitForSelector('main[data-scene="'+x.id+'"]',{timeout:27000,state:'attached'})
 const s=await snapshot();assert.equal(s.scene,x.id)
 if(previous)log.at(-1).observed=(s.start-previous)/1000
 previous=s.start
 console.log(x.id,x.seconds||0,Date.now()-begin)
 log.push({id:x.id,seconds:x.seconds})
 if(x.round){await phone.locator('#ballot button').nth(x.round===1?1:2).click();await phone.locator('[aria-pressed=true]').waitFor()}
 if(x.hold){
 await wait(1000*x.seconds+160);assert.equal((await snapshot()).scene,x.id)
 if(x!==timeline.at(-1))await cmd('next')
 }
 }
 const s=await snapshot()
 assert.deepEqual(s.rounds,[[0,1,0],[0,0,1,0]])
 console.log('total seconds',log.reduce((a,b)=>a+b.seconds,0),'wall',(Date.now()-begin)/1000)
 fs.writeFileSync('qa/full.json',JSON.stringify(log,null,2))
})

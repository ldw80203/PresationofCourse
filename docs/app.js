import {API} from './config.js'
const $=q=>document.querySelector(q),main=$('main'),file=location.pathname.split('/').pop().replace('.html','').replace('index','')||'phone'
// full 是給組員看的完整版：畫面和大螢幕相同，流程改在自己的瀏覽器裡跑
const solo=file==='full',page=solo?'screen':file
document.body.className=page+(solo?' solo':'')
const {connect,command,join,vote}=await import(solo?'./solo.js':'./sync.js')
import {choices,story,preload,draw} from './film.js'
import {clips} from './fx.mjs'
let state,offset=0,me,session,joining=false,online=false,ctx,muted=true,tracks=[],voices={}
const END='compare'
const ended=()=>story.findIndex(x=>x.id===state.scene)>=story.findIndex(x=>x.id===END)
const elapsed=()=>Math.max(0,(Date.now()+offset-state.start)/1000)
const scene=()=>story.find(x=>x.id===state.scene)
const left=()=>Math.max(0,Math.ceil((state.end-Date.now()-offset)/1000))
const fmt=(n,r)=>n===null?'未投票':'ABCD'[n]+'　'+choices(r)[n]
const name=()=>({ready:'準備放映',scan:'掃碼加入',tie:'等待講者決定',compare:'兩輪對照',result:'第二輪結果'})[state.scene]||(scene().slide?'簡報第 '+scene().slide+' 頁':'')||state.scene+'　'+(scene().who||'報告')
function play(buffer,delay=0){
 const source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination)
 if(delay>-buffer.duration){source.start(ctx.currentTime+Math.max(0,delay),Math.max(0,-delay));tracks.push(source)}
}
function sound(){
 tracks.forEach(a=>a.stop());tracks=[]
 if(muted||!state)return
 const x=scene(),t=elapsed(),id=state.scene
 if(!x||!x.seconds)return
 for(const [url,delay] of clips(x))if(voices[url])play(voices[url],delay-t)
}
function screen(){
 const bar=document.createElement('nav')
 bar.innerHTML='<button id="sound">開啟配音與音效</button><button id="full">全螢幕</button>'
 if(!document.documentElement.requestFullscreen)bar.querySelector('#full').hidden=true
 document.body.append(bar)
 $('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
 $('#sound').onclick=async()=>{
 ctx??=new AudioContext();await ctx.resume()
 if(!muted){muted=true;sound();$('#sound').textContent='開啟配音與音效';return}
 $('#sound').disabled=true;$('#sound').textContent='載入中…'
 try{
 await Promise.all([...new Set(story.flatMap(clips).map(c=>c[0]))].map(async url=>{voices[url]??=await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer())}))
 muted=false;sound();$('#sound').textContent='靜音'
 }catch{$('#sound').textContent='載入失敗，重試'}finally{$('#sound').disabled=false}
 }
 let hide
 document.onpointermove=()=>{bar.classList.add('show');clearTimeout(hide);hide=setTimeout(()=>bar.classList.remove('show'),2200)}
 const deck=document.createElement('iframe')
 deck.id='deck';deck.src='report/index.html';deck.tabIndex=-1;deck.title='簡報'
 deck.onload=()=>{deck.ready=true;slide()}
 main.append(deck)
 const hint=document.createElement('div');hint.id='keyhint';hint.textContent='→ 下一步　← 上一步　平手時按 1、2、3 決定　投票或影片中要跳過請按 Shift＋→'
 document.body.append(hint)
 const key=solo?'solo':readKey();let tried=false
 addEventListener('keydown',async e=>{
 if(!key||!state||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('button'))return
 const fwd=['ArrowRight','ArrowDown','PageDown',' ','Enter'].includes(e.key),back=['ArrowLeft','ArrowUp','PageUp'].includes(e.key)
 if(state.scene==='tie'&&'123'.includes(e.key))return send('route',Number(e.key)-1)
 if(!fwd&&!back)return
 e.preventDefault()
 step(fwd?'next':'prev',e.shiftKey)
 })
 if(!key)addEventListener('touchend',()=>{const a=document.createElement('div');a.id='ask';a.className='on';a.textContent='這個網址沒有通行碼，不能換頁';document.body.append(a);setTimeout(()=>a.remove(),2500)})
 if(key){
 const pad=document.createElement('div');pad.id='pad'
 pad.innerHTML='<button data-go="prev" aria-label="上一步">‹ 上一步</button><span class="ties" hidden><button data-tie="0">A</button><button data-tie="1">B</button><button data-tie="2">C</button></span><button data-go="next" aria-label="下一步">下一步 ›</button>'
 document.body.append(pad)
 pad.onclick=e=>{const {go,tie}=e.target.dataset;if(tie)send('route',Number(tie));else if(go)tap(go)}
 // 觸控：點右半邊下一頁、點左半邊上一頁，也可以左右滑
 let at=null
 addEventListener('touchstart',e=>{const p=e.touches[0];at=e.touches.length===1&&!e.target.closest('button')?[p.clientX,p.clientY]:null},{passive:true})
 addEventListener('touchend',e=>{
 if(!at)return
 const p=e.changedTouches[0],dx=p.clientX-at[0],dy=p.clientY-at[1];at=null
 if(Math.abs(dx)>50)tap(dx<0?'next':'prev')
 else if(Math.hypot(dx,dy)<16&&!pick(p.clientX,p.clientY))tap(p.clientX>innerWidth/2?'next':'prev')
 })
 }
 // 觸控換頁：影片與投票進行中要在 2.5 秒內點兩次才跳過，避免誤觸。手機不自動開聲音，才不會和大螢幕重疊
 const ask=document.createElement('div');ask.id='ask';ask.setAttribute('role','status');document.body.append(ask)
 let asked=0,askedAt
 function tap(go){
 if(!state)return
 if(solo&&go==='next'&&state.scene==='ready')return begin()
 tried=true
 const busy=go==='next'&&state.scene!=='ready'&&state.scene!=='tie'&&!scene()?.hold
 if(busy&&!(askedAt===state.scene&&Date.now()-asked<2500)){
 asked=Date.now();askedAt=state.scene
 ask.textContent=state.open?'投票進行中，再點一次提早結束':'影片播放中，再點一次跳過'
 ask.classList.add('on');clearTimeout(ask.t);ask.t=setTimeout(()=>ask.classList.remove('on'),2500);return
 }
 ask.classList.remove('on');askedAt=null;step(go,busy)
 }
 // 換頁：第一次先開聲音；影片與投票進行中不跳
 function step(go,force){
 if(!state)return
 if(solo&&go==='next'&&state.scene==='ready')return begin()
 if(go==='next'&&state.scene==='ready'&&muted&&!tried){tried=true;$('#sound').click();return}
 if(go==='next'&&state.scene!=='ready'&&!scene()?.hold&&!force)return
 send(go)
 }
 // 完整版：開始鈕，投票時直接點畫面上的選項
 let begin
 if(solo){
 const box=document.createElement('div');box.id='solo'
 box.innerHTML='<p></p><div class="begin"><button data-from="film">▶ 從影片開始看</button><button data-from="p2">只看簡報</button></div>'
 document.body.append(box)
 let busy=false
 begin=async()=>{
 if(busy)return
 busy=true;const b=box.querySelector('[data-from=film]');b.textContent='聲音載入中…'
 if(muted)await $('#sound').onclick()
 b.textContent='▶ 從影片開始看';busy=false;send('next')
 }
 box.onclick=e=>{
 const {from}=e.target.dataset
 e.target.blur()
 if(from==='film')begin()
 else if(from)command(key,'go',from)
 }
 addEventListener('click',e=>pick(e.clientX,e.clientY))
 }
 // 選項每格重畫，所以用座標判斷點到哪一列
 function pick(x,y){
 if(!solo||!state?.open)return false
 const i=[...main.querySelectorAll('.poll .row')].findIndex(r=>{const b=r.getBoundingClientRect();return x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom})
 if(i<0)return false
 vote(state.session,i,state.round);return true
 }
 async function send(action,value){
 try{await command(key,action,value,state.scene)}catch(err){if(err.message==='403'){sessionStorage.removeItem('key');localStorage.removeItem('key')}}
 }
 const canvas=main
 let last=0
 function frame(now){
 if(state&&!window.exporting&&now-last>=32){
 draw(canvas,state,elapsed());last=now
 canvas.dataset.count=state.count;canvas.dataset.rounds=JSON.stringify(state.rounds)
 }
 requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
// 簡報頁由大螢幕控制：換頁、票數都從這裡送進去
let shown,seen
function slide(){
 const deck=$('#deck');if(!deck?.ready||!state)return
 const n=state.scene==='ready'?1:scene()?.slide
 deck.classList.toggle('on',!!n)
 const pad=$('#pad');if(pad){pad.querySelector('[data-go=next]').disabled=state.scene==='tie'||state.scene===story.at(-1).id;pad.querySelector('[data-go=prev]').disabled=state.scene==='ready';pad.querySelector('.ties').hidden=state.scene!=='tie'}
 const enter=!!n&&n!==shown,round={11:1,15:2}[n],votes=round&&state.rounds[round-1]
 if(enter)deck.contentWindow.postMessage({type:'gz-report',page:n},location.origin)
 if(round&&(enter||seen!==votes.join())){deck.contentWindow.postMessage({type:'gz-report',round,votes,animate:enter},location.origin);seen=votes.join()}
 shown=n
}
// 完整版的說明列跟著劇情換
function guide(){
 const box=$('#solo'),{scene:id,open}=state
 box.className=id==='ready'?'ready':open?'open':id==='scan'?'scan':''
 box.querySelector('p').textContent=id==='ready'?'完整報告：影片約 3 分鐘，接著 22 頁簡報。手機請橫拿。':open?'點 '+(state.round===2?'A、B、C、D':'A、B、C')+' 試投（上台時由全班投）':id==='scan'?'上台時，全班在這裡掃碼加入':''
}
function readKey(){
 const key=location.hash.slice(1)||sessionStorage.getItem('key')||localStorage.getItem('key')
 if(key){sessionStorage.setItem('key',key);if(matchMedia('(pointer:coarse)').matches)localStorage.setItem('key',key);history.replaceState(null,'',location.pathname)}
 return key
}
// 提詞頁：影片播放時先顯示組員一的講稿，每位講者的第一頁出現時自動開始倒數
const PER=4,FIRST=2,LASTPAGE=21
function initCue(){
 const key=readKey()||prompt('請輸入通行碼');sessionStorage.setItem('key',key)
 main.innerHTML='<iframe id="cue" title="提詞"></iframe>'
 $('#cue').onload=()=>{$('#cue').ready=true;cue()}
 $('#cue').src=API+'/c/'+encodeURIComponent(key)+'/'
}
let cued
function cue(){
 const f=$('#cue');if(!f?.ready||!state||cued===state.scene)return
 const n=scene()?.slide??FIRST
 const speak=!!scene()?.slide,begin=speak&&(n-FIRST)%PER===0
 if(n<=LASTPAGE){
 f.contentWindow.postMessage({type:'gz-cue',page:n},'*')
 if(begin)f.contentWindow.postMessage({type:'gz-cue',running:true},'*')
 else if(!speak)f.contentWindow.postMessage({type:'gz-cue',running:false},'*')
 }
 cued=state.scene
}
// 手機頁：掃碼打開是影音網站的播放頁，播的是阿哲那支假影片。影片狀態跟著劇情走，投票時才出現選項
const LINES=['你們這組，全都是垃圾！','報告？叫他們做就好啦！','這種系，誰想讀啊……']
function initPhone(){
 document.title='【爆料】系上阿哲喝醉狂罵同學'
 main.innerHTML='<div id="post"><header><b class="play"></b><strong id="site">影音台</strong><span>⌕</span></header><div id="clip">'+LINES.map((x,i)=>'<div class="shot" style="--i:'+i+'"><img src="assets/clip'+(i+1)+'.webp" alt=""><q>'+x+'</q></div>').join('')+'<div class="off"></div><span class="tag"></span><div class="bar"><u></u></div></div><div class="info"><h1></h1><i id="views"></i><div class="acts"><span>讚</span><span>分享</span><span class="flag">檢舉</span></div><div class="chan"><b>爆</b><div>校園爆料站<small>2.1 萬位訂閱者</small></div></div><div class="talk"><p><b>匿名同學</b>天啊，真的是他？</p><p><b>系上學妹</b>他平常都是裝的吧</p><p><b>路過的人</b>已經傳到班群了</p></div></div></div><section><h2>影片載入中…</h2><div id="target"></div><div id="first"></div><div id="feedback"></div><div id="ballot" hidden>'+choices(2).map((x,i)=>'<button><em>'+'ABCD'[i]+'</em>'+x+'</button>').join('')+'</div><footer>企業倫理課堂作品，人物與影片皆為 AI 虛構。<br>匿名互動，不收集個人資料。</footer></section>'
 document.querySelectorAll('#ballot button').forEach((b,i)=>b.onclick=async()=>{
 const round=state.round,sid=session
 try{const p=await vote(sid,i,round);if(sid===session&&state.round===round){me=p;phone()}}
 catch{$('#feedback').textContent='未送出，請確認投票時間與連線。'}
 })
}
function clip(){
 const n=story.findIndex(x=>x.id===state.scene),from=id=>n>=story.findIndex(x=>x.id===id),r=state.route
 const [mode,note]=from('8c')?['file','已存到你的手機']
 :from('8a')?['gone','這部影片已經下架']
 :from('7A')?[['play','平台決定：照常播'],['play','平台決定：先不推薦，有連結還能看'],['gone','這部影片已經關閉']][r]||['play','']
 :from('6a')?['play','有人檢舉，等待審核']:['play','']
 const gone=mode==='gone',file=mode==='file'
 $('#post').className='is-'+mode+(state.open?' voting':'')
 $('#clip .tag').textContent=gone?'':note;$('#clip .off').textContent=gone?note:''
 $('#site').textContent=file?'班級群組':'影音台'
 $('#post h1').textContent=file?'影片.mp4':'【爆料】系上阿哲喝醉狂罵同學，全程錄下來了'
 $('#views').textContent=file?'阿哲（帳號被盜）傳給群組 '+state.count+' 人':state.count+' 次觀看　・　剛剛'
 $('.flag').textContent=from('6a')?'已檢舉':'檢舉'
}
async function register(){
 if(joining||!state)return
 joining=true
 const sid=state.session
 try{const p=await join(sid);if(sid===state.session){me=p;phone()}}
 catch{if(!me){$('h2').textContent=ended()?'本輪已結束':'加入失敗，點此重試';$('h2').onclick=register}}
 finally{joining=false;if(state.session!==sid)register()}
}
function phone(){
 if(state.session!==session){me=null;session=state.session}
 if(!me){register();return}
 const {scene:id,manual,round,open}=state
 clip()
 $('h2').textContent='你是第 '+me.number+' 個點開的人'
 $('#target').textContent=open?scene().target:''
 $('#first').textContent=open&&round===2?'老實選，這是匿名的':''
 const v=me.votes[round-1]
 $('#feedback').innerHTML=manual?'講者正在手動演練':open?'第 '+round+' 輪　<b class="clock">'+left()+' 秒</b>　'+(v===null?'請選擇':'已選 '+('ABCD'[v])+'，可改選'):id==='tie'?'平手或零票，等待講者決定':ended()?'第一輪　'+fmt(me.votes[0],1)+'<br>第二輪　'+fmt(me.votes[1],2):scene()?.branch!==undefined?'第一輪決定　'+choices(1)[state.route]:'請看大螢幕，投票時選項會出現在這裡。'
 $('#ballot').hidden=!open||manual
 document.querySelectorAll('#ballot button').forEach((b,i)=>{if(open){const x=choices(round)[i];b.hidden=!x;b.lastChild.textContent=x||''};b.disabled=!online;b.setAttribute('aria-pressed',v===i)})
}
function initControl(){
 const key=readKey()||prompt('請輸入通行碼');sessionStorage.setItem('key',key)
 const btn=(a,l)=>'<button data-a="'+a+'">'+l+'</button>'
 const inputs=labels=>labels.map(x=>'<label>'+x+'<input type="number" min="0" max="9999" value="0"></label>').join('')
 main.innerHTML='<small>歸 零　／　講者控制台</small><h2></h2><p id="stats"></p><section class="go">'+btn('prev','‹ 上一步')+btn('next','下一步 ›')+'</section><section>'+btn('start1','開始首輪')+btn('start2','開始第二輪')+btn('stop','結束投票')+'</section><h3>第一輪指定結果</h3><section>'+choices(1).map((x,i)=>btn('route'+i,'ABC'[i]+'　'+x)).join('')+'</section><h3>手動演練</h3><section>'+btn('minus','−')+inputs(['觀看人數'])+btn('plus','＋')+inputs(['首輪 A','首輪 B','首輪 C'])+'</section><section>'+inputs(['第二輪 A','第二輪 B','第二輪 C','第二輪 D'])+'</section><p>加減立即套用整組數字。</p><section>'+btn('manual','套用手動數字')+btn('live','切回連線')+btn('reset','重設')+'</section><p id="error"></p>'
 main.onclick=async e=>{
 let a=e.target.dataset.a,value
 if(!a)return
 if(a==='reset'&&!confirm('清除兩輪票數與編號？已開啟的手機將重新加入。'))return
 if(a.startsWith('route')){value=Number(a.at(-1));a='route'}
 if(a.startsWith('start')){value=Number(a.at(-1));a='start'}
 const fields=[...document.querySelectorAll('input')]
 if(['minus','plus','manual'].includes(a)){
 fields[0].value=Math.max(0,+fields[0].value+(a==='plus'?1:a==='minus'?-1:0))
 a='manual';value=fields.map(x=>Number(x.value))
 }
 try{await command(key,a,value,['next','prev'].includes(a)?state.scene:undefined);$('#error').textContent='';if(a==='reset')fields.forEach(x=>x.value=0)}
 catch(err){$('#error').textContent=err.message==='403'?(sessionStorage.removeItem('key'),localStorage.removeItem('key'),'通行碼錯誤，請重新整理後再輸入一次。'):'請檢查連線、目前步驟或數字範圍（0～9999）。'}
 }
}
function control(){
 const s=state
 $('h2').innerHTML=name()+(s.end?'　<em class="clock">'+left()+' 秒</em>':'　<em>等待講者</em>')
 $('#stats').textContent=(s.manual?'手動演練':'連線模式')+'　觀看 '+s.count+'　實際加入 '+s.real+'　｜　首輪 '+s.rounds[0].join(' / ')+'　第二輪 '+s.rounds[1].join(' / ')
 $('[data-a=stop]').disabled=!s.open
 $('[data-a=next]').disabled=['tie',story.at(-1).id].includes(s.scene)
 $('[data-a=prev]').disabled=s.scene==='ready'
 document.querySelectorAll('[data-a^=route]').forEach(el=>el.disabled=s.round!==1)
}
if(page==='screen'){await preload();screen()}
if(page==='phone')initPhone()
if(page==='cue')initCue()
if(page==='control')initControl()
setInterval(()=>{if(state&&$('.clock'))$('.clock').textContent=left()+' 秒'},150)
connect(s=>{
 const old=state;state=s;offset=s.now-Date.now();main.dataset.scene=s.scene
 main.dataset.count=s.count;main.dataset.rounds=JSON.stringify(s.rounds)
 if(page==='screen'){
 if(!old||old.start!==s.start||old.scene!==s.scene)sound()
 slide()
 if(solo)guide()
 }else if(page==='control')control()
 else if(page==='cue')cue()
 else phone()
},ok=>{online=ok;$('aside').hidden=ok;if(state&&page==='phone'){if(ok)register();else if(me)phone()}})

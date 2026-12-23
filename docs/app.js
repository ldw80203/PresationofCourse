import {connect,command,join,vote} from './sync.js'
import {API} from './config.js'
const $=q=>document.querySelector(q),main=$('main'),page=location.pathname.split('/').pop().replace('.html','').replace('index','')||'phone'
document.body.className=page
import {choices,story,preload,draw} from './film.js'
import {clips} from './fx.mjs'
let state,offset=0,me,session,joining=false,online=false,ctx,muted=true,tracks=[],voices={}
const END='compare'
const ended=()=>story.findIndex(x=>x.id===state.scene)>=story.findIndex(x=>x.id===END)
const elapsed=()=>Math.max(0,(Date.now()+offset-state.start)/1000)
const scene=()=>story.find(x=>x.id===state.scene)
const left=()=>Math.max(0,Math.ceil((state.end-Date.now()-offset)/1000))
const fmt=(n,r)=>n===null?'未投票':'ABC'[n]+'　'+choices(r)[n]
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
 const key=readKey();let tried=false
 addEventListener('keydown',async e=>{
 if(!key||!state||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('button'))return
 const fwd=['ArrowRight','ArrowDown','PageDown',' ','Enter'].includes(e.key),back=['ArrowLeft','ArrowUp','PageUp'].includes(e.key)
 if(state.scene==='tie'&&'123'.includes(e.key))return send('route',Number(e.key)-1)
 if(!fwd&&!back)return
 e.preventDefault()
 if(fwd&&state.scene==='ready'&&muted&&!tried){tried=true;$('#sound').click();return}
 if(fwd&&state.scene!=='ready'&&!scene()?.hold&&!e.shiftKey)return
 send(fwd?'next':'prev')
 })
 async function send(action,value){
 try{await command(key,action,value,state.scene)}catch(err){if(err.message==='403')sessionStorage.removeItem('key')}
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
 const enter=!!n&&n!==shown,round={6:1,8:2}[n],votes=round&&state.rounds[round-1]
 if(enter)deck.contentWindow.postMessage({type:'gz-report',page:n},location.origin)
 if(round&&(enter||seen!==votes.join())){deck.contentWindow.postMessage({type:'gz-report',round,votes,animate:enter},location.origin);seen=votes.join()}
 shown=n
}
function readKey(){
 const key=location.hash.slice(1)||sessionStorage.getItem('key')
 if(key){sessionStorage.setItem('key',key);history.replaceState(null,'',location.pathname)}
 return key
}
// 提詞頁：影片播放時先顯示下一位的講稿，輪到講者時自動開始倒數
function initCue(){
 const key=readKey()||prompt('請輸入通行碼');sessionStorage.setItem('key',key)
 main.innerHTML='<iframe id="cue" title="提詞"></iframe>'
 $('#cue').onload=()=>{$('#cue').ready=true;cue()}
 $('#cue').src=API+'/c/'+encodeURIComponent(key)+'/'
}
let cued
function cue(){
 const f=$('#cue');if(!f?.ready||!state||cued===state.scene)return
 const i=story.findIndex(x=>x.id===state.scene),n=state.scene==='scan'?1:story.slice(Math.max(0,i)).find(x=>x.slide)?.slide
 const begin=['scan','p3','p5','p7','p9'].includes(state.scene),speak=state.scene==='scan'||!!scene()?.slide
 if(n<=10){
 f.contentWindow.postMessage({type:'gz-cue',page:n},'*')
 if(begin)f.contentWindow.postMessage({type:'gz-cue',running:true},'*')
 else if(!speak)f.contentWindow.postMessage({type:'gz-cue',running:false},'*')
 }
 cued=state.scene
}
function initPhone(){
 main.innerHTML='<div class="phoneArt"></div><section><small>歸 零　／　匿名互動</small><h2>正在加入…</h2><div id="target"></div><div id="first"></div><div id="feedback"></div><div id="ballot" hidden>'+choices(1).map((x,i)=>'<button><em>'+'ABC'[i]+'</em>'+x+'</button>').join('')+'</div><footer>匿名互動，不收集個人資料</footer></section>'
 document.querySelectorAll('#ballot button').forEach((b,i)=>b.onclick=async()=>{
 const round=state.round,sid=session
 try{const p=await vote(sid,i,round);if(sid===session&&state.round===round){me=p;phone()}}
 catch{$('#feedback').textContent='未送出，請確認投票時間與連線。'}
 })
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
 $('h2').textContent='你是第 '+me.number+' 位觀眾'
 $('#target').textContent=open?scene().target:''
 $('#first').textContent=open&&round===2?'老實選，這是匿名的':''
 const v=me.votes[round-1]
 $('#feedback').innerHTML=manual?'講者正在手動演練':open?'第 '+round+' 輪　<b class="clock">'+left()+' 秒</b>　'+(v===null?'請選擇':'已選 '+('ABC'[v])+'，可改選'):id==='tie'?'平手或零票，等待講者決定':ended()?'第一輪　'+fmt(me.votes[0],1)+'<br>第二輪　'+fmt(me.votes[1],2):scene()?.branch!==undefined?'第一輪決定　'+choices(1)[state.route]:'已加入，請看大螢幕。'
 $('#ballot').hidden=!open||manual
 document.querySelectorAll('#ballot button').forEach((b,i)=>{if(open)b.lastChild.textContent=choices(round)[i];b.disabled=!online;b.setAttribute('aria-pressed',v===i)})
}
function initControl(){
 const key=readKey()||prompt('請輸入通行碼');sessionStorage.setItem('key',key)
 const btn=(a,l)=>'<button data-a="'+a+'">'+l+'</button>'
 const inputs=labels=>labels.map(x=>'<label>'+x+'<input type="number" min="0" max="9999" value="0"></label>').join('')
 main.innerHTML='<small>歸 零　／　講者控制台</small><h2></h2><p id="stats"></p><section>'+btn('prev','上一步')+btn('next','下一步')+btn('start1','開始首輪')+btn('start2','開始第二輪')+btn('stop','結束投票')+'</section><h3>第一輪指定結果</h3><section>'+choices(1).map((x,i)=>btn('route'+i,'ABC'[i]+'　'+x)).join('')+'</section><h3>手動演練</h3><section>'+btn('minus','−')+inputs(['觀看人數'])+btn('plus','＋')+inputs(['首輪 A','首輪 B','首輪 C'])+'</section><section>'+inputs(['第二輪 A','第二輪 B','第二輪 C'])+'</section><p>加減立即套用整組數字。</p><section>'+btn('manual','套用手動數字')+btn('live','切回連線')+btn('reset','重設')+'</section><p id="error"></p>'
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
 catch(err){$('#error').textContent=err.message==='403'?(sessionStorage.removeItem('key'),'通行碼錯誤，請重新整理後再輸入一次。'):'請檢查連線、目前步驟或數字範圍（0～9999）。'}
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
 }else if(page==='control')control()
 else if(page==='cue')cue()
 else phone()
},ok=>{online=ok;$('aside').hidden=ok;if(state&&page==='phone'){if(ok)register();else if(me)phone()}})

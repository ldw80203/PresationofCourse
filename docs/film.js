export const choices=round=>story.find(x=>x.round===round).choices
const data=await (await fetch('story.json')).json()
export const story=data.scenes

const $=q=>document.querySelector(q)
const P=data.poses
let previous
const imgs={},night=['a','b','c','d','B0','D0','R3','R4','E4']
const src=k=>'assets/'+k+'.webp'
export async function preload(){
 $('main').innerHTML='<div id="stage"><img id="bg"><svg id="marks" viewBox="0 0 1920 1080"></svg><div id="mon"></div><div id="cast"></div><div id="note"><small>陌生訊息　現在</small><span></span></div><div id="steps"><div>截圖</div><div>檢舉</div><div>報警</div></div><div id="ui"></div><div id="strip"></div><div id="box"></div><div id="line"></div><div id="who"></div><div id="place"></div><div id="hint"></div><div id="fly"><img src="assets/clip1.webp"></div><div id="black"></div></div>'
 const fit=()=>$('#stage').style.transform='scale('+Math.min(innerWidth/1920,innerHeight/1080)+')'
 onresize=fit;fit()
 for(const k in P){for(const side of ['L','R']){const i=new Image();i.src=src(k);i.style.cssText=`left:${P[k][0]}px;top:${P[k][1]}px;width:${P[k][2]}px`;if(night.includes(k))i.className='night';$('#cast').append(i);imgs[side+k]=i}}

 for(const k of new Set([...story.map(x=>x.bg).filter(Boolean),'qr','clip1'])){
 const i=new Image();i.src=k==='qr'?'qr.svg':src(k);imgs[k]=i
 }
 await Promise.all(Object.values(imgs).map(i=>i.decode()))
}
const show=(q,on)=>$(q).style.visibility=on?'visible':'hidden'
function pose(side,list,t){
 if(!list)return
 const now=list.filter(p=>p[0]<=t).pop();if(!now)return
 const [at,k,dx,dy,sq,sp,ro=0]=now,e=t-at,m=Math.exp(-e*sp),wob=m*Math.cos(e*sp*1.5)
 const breath=.0045*Math.sin((t+(side==='L'?1.1:0))*2*Math.PI/3.1),i=imgs[side+k]
 i.style.visibility='visible'
 i.style.transform=`translate(${(dx*wob).toFixed(2)}px,${(dy*wob).toFixed(2)}px) rotate(${(ro*wob).toFixed(3)}deg) scale(${(1+sq*.6*wob).toFixed(5)},${(1-sq*wob+breath).toFixed(5)})`
}
// 記號只畫在人物旁邊：驚嚇線、倒下的弧線
function ray(cx,cy,r,len,a,w,col,op){const x=Math.cos(a),y=Math.sin(a);return `<path d="M${cx+x*r} ${cy+y*r}L${cx+x*(r+len)} ${cy+y*(r+len)}" stroke="${col}" stroke-width="${w}" opacity="${op}"/>`}
function marks(list,t){
 let o=''
 for(const [kind,at] of list||[]){
  const e=t-at;if(e<0)continue
  if(kind==='jolt'&&e<.5){const p=e/.5;for(const a of [-2.75,-2.45,-2.15])o+=ray(1300,250,225+50*p,46*(1-p)+8,a,10,'#ffe08a',1-p)}
  if(kind==='shock'&&e<.75){const p=e/.75;for(let i=0;i<5;i++)o+=ray(1470,270,215+75*p,(i%2?60:100)*(1-p)+8,-3.2+i*.3,i%2?9:13,'#fff3c4',1-p*p)}
  if(kind==='fall'&&e<.6){const p=e/.6;for(let i=0;i<3;i++){const y=215+85*i,x=1235-34*i;o+=`<path d="M${x-150*(1-p)} ${y+46}Q${x-40} ${y-18} ${x+70*p} ${y-34}" stroke="#d9f6f2" stroke-width="${11-2*i}" opacity="${(1-p)*.9}"/>`}}
 }
 $('#marks').innerHTML=o
}

// 投票長條：票數變動時平滑伸長，旁邊跳出「+幾票」
const bars=[1,2].map(r=>choices(r).map(()=>({n:0,shown:0,add:0,at:-9})))
let clock=0
function bar(r,i,n,most,now){
 const b=bars[r][i]
 if(n!==b.n){b.add=n>b.n?n-b.n:0;b.at=now;b.n=n}
 b.shown+=(n/most-b.shown)*(1-Math.exp(-9*Math.min(.2,Math.max(0,now-clock))))
 if(Math.abs(n/most-b.shown)<.002)b.shown=n/most
 const e=now-b.at,pop=e<.9?Math.exp(-e*6):0
 return {width:(b.shown*100).toFixed(1),scale:(1+.45*pop).toFixed(2),plus:b.add&&e<.9?'<u style="opacity:'+(1-e/.9).toFixed(2)+';transform:translateY('+(-46*e).toFixed(0)+'px)">+'+b.add+'</u>':''}
}
const full=body=>'<div class="center">'+body+'</div>'
const panel=body=>'<div class="panel poll">'+body+'</div>'
const fake=()=>'<img class="still" src="assets/clip1.webp">'
const finger=e=>e<-.58||e>.41?'':'<svg class="finger" style="transform:translateY('+Math.round(220*Math.abs(e)**1.5)+'px) scale('+(1-.12*Math.exp(-90*e*e))+')" viewBox="0 0 160 200"><path fill="#ffdaa9" stroke="#492f22" stroke-width="6" d="M45 105V21a14 14 0 0128 0v53q16-14 29 4q16-7 25 9q24-3 24 26v40l-17 46H67L10 121Q0 93 23 93Z"/></svg>'
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
// 從 at 開始彈出：0 → 略超過 1 → 1
const pop=(t,at,k=9)=>t<at?0:1-Math.exp(-(t-at)*k)*Math.cos((t-at)*k*1.5)
const mix=(a,b,u)=>a.map((x,i)=>x+(b[i]-x)*u)
const at=([x,y,w,h],more='')=>'left:'+x.toFixed(1)+'px;top:'+y.toFixed(1)+'px;width:'+w.toFixed(1)+'px;height:'+h.toFixed(1)+'px;'+more
// 只改有變的節點，圖片不重建，畫面才不會閃
function patch(a,b){
 if(a.nodeName!==b.nodeName){a.replaceWith(b.cloneNode(true));return}
 if(a.nodeType===3){if(a.data!==b.data)a.data=b.data;return}
 if(a.attributes){for(const {name} of [...a.attributes])if(!b.hasAttribute(name))a.removeAttribute(name);for(const {name,value} of b.attributes)if(a.getAttribute(name)!==value)a.setAttribute(name,value)}
 while(a.childNodes.length>b.childNodes.length)a.lastChild.remove()
 b.childNodes.forEach((x,i)=>a.childNodes[i]?patch(a.childNodes[i],x):a.append(x.cloneNode(true)))
}
const mold=document.createElement('template')
function put(el,html){mold.innerHTML=html;const box=document.createElement('div');box.append(mold.content);el.childNodes.length?sync(el,box):el.append(...box.childNodes)}
function sync(el,box){while(el.childNodes.length>box.childNodes.length)el.lastChild.remove();box.childNodes.forEach((x,i)=>el.childNodes[i]?patch(el.childNodes[i],x):el.append(x.cloneNode(true)))}
// 三位同學：手機的位置、頭頂上方的位置
const PHONES=[[325,735,40,40],[616,680,40,40],[884,730,40,40]],HEADS=[[96,262,224,126],[456,166,224,126],[836,298,224,126]]
const INHAND=PHONES.map(([x,y,w,h])=>[x*.65,862-(862-y)*.65,w*.65,h*.65])
const bubble=(box,cls='',style='')=>'<div class="bubble '+cls+'" style="'+at(box,style)+'">'+fake()+'</div>'
// 從手機彈到頭上（out 之後在原地縮掉）
const rise=(i,t,on,out=99,cls='')=>{
 if(t<on||t>out+.3)return ''
 const u=pop(t,on,8),k=t>out?1-smooth((t-out)/.3):1
 return bubble(mix(PHONES[i],HEADS[i],u),cls,'opacity:'+clamp(u*4).toFixed(2)+';transform:scale('+k.toFixed(3)+')')
}
// 平台的決定：上方橫條，leave 之後往上收
const ruling=(t,leave,cls,head,body)=>{
 const y=t<leave?-240*(1-pop(t,.15,8)):-240*smooth((t-leave)/.35)
 return y<=-239?'':'<div class="ruling '+cls+'" style="transform:translateY('+y.toFixed(1)+'px)"><div class="thumb">'+fake()+'</div><div><b>'+head+'</b>'+body+'</div></div>'
}
// 開場的中獎信：信封彈出、晃一下、打開，信紙變成中獎通知
const MAIL={arrive:.15,shake:1.15,open:2.2,rise:2.45,letter:2.95,button:3.75}
function mail(t){
 if(t<MAIL.letter){
  const p=pop(t,MAIL.arrive),e=t-MAIL.shake,rock=e>0&&e<.7?7*Math.sin(e*27)*(1-e/.7):0
  const tip=150*Math.cos(Math.PI*smooth((t-MAIL.open)/.3)),up=-88*smooth((t-MAIL.rise)/.42)
  const flap='<path d="M0 0H400L200 '+tip.toFixed(1)+'Z" fill="'+(tip>0?'#ffe3ad':'#d9a95c')+'" stroke="#3a2412" stroke-width="7" stroke-linejoin="round"/>'
  return '<svg class="mail" viewBox="-40 -170 480 460" style="transform:rotate('+rock.toFixed(2)+'deg) scale('+p.toFixed(3)+')"><rect width="400" height="260" rx="10" fill="#b98743"/>'+(tip<=0?flap:'')+
  (tip<=0?'<g transform="translate(0 '+up.toFixed(1)+')"><rect x="32" y="16" width="336" height="225" rx="6" fill="#fff"/><text x="200" y="112" text-anchor="middle" font-size="66" font-weight="700" fill="#b4392c">中獎</text></g>':'')+
  '<path d="M0 0L200 150L400 0V250a10 10 0 01-10 10H10a10 10 0 01-10-10Z" fill="#ffcf85" stroke="#3a2412" stroke-width="7" stroke-linejoin="round"/>'+(tip>0?flap:'')+
  (t<MAIL.open?'<circle cx="396" cy="4" r="38" fill="#e23f3f"/><text x="396" y="22" text-anchor="middle" font-size="52" font-weight="700" fill="#fff">1</text>':'')+'</svg>'
 }
 const n=Math.round(20*smooth((t-MAIL.letter)/.6)),k=.35+.65*pop(t,MAIL.letter,8),b=pop(t,MAIL.button)
 return '<div style="transform:scale('+k.toFixed(3)+')">中獎通知<b>'+n+' 萬</b><i style="transform:scale('+b.toFixed(3)+')">登入領獎</i></div>'
}
// 被檢舉的影片從手機飛出、蓋滿畫面，換場後縮進審核員的螢幕
const FULL=[0,0,1920,1080,0],BOX={complaint:[95.4,204.4,449.4,285.6,12],desk:[908,222,514,390,14],merged:[783.4,262.4,353.2,198.4,12],phone:[621,672,40,56,6]}
function fly(s,t){
 const el=$('#fly');let box
 if(s.flyOut&&t>=s.flyOut){
  const e=t-s.flyOut,lift=smooth(e/.22),go=clamp((e-.22)/.46)**2.4
  const [x,y,w,h,r]=BOX[s.flyFrom];box=mix([x-14*lift,y-20*lift,w+28*lift,h+18*lift,r],FULL,go)
 }else if(s.flyIn&&t<s.flyIn){const u=1-(1-clamp(t/s.flyIn))**3;box=mix(FULL,BOX[s.flyTo],u)}
 show('#fly',!!box);if(!box)return
 const [x,y,w,h,r]=box.map(n=>n.toFixed(1));el.style.cssText+=`;left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${r}px`
}
const watch=(t,[a,b,d])=>'<div class="watch"><img src="assets/clip1.webp"><span>觀看次數　'+Math.round(a+(b-a)*clamp(t/d)).toLocaleString('en-US')+'</span></div>'
function balance(t,[from,to]){
 const left=Math.round(30000*(1-smooth((t-from)/(to-from))))
 return '可用餘額<b class="'+(left?'':'zero')+'" style="transform:scale('+(left?1:1+.35*Math.exp(-(t-to)*8)).toFixed(3)+')">$'+left.toLocaleString('en-US')+'</b>'
}
function overlay(s,t,v,demo){
 const flag=demo?'　示意':v.manual?'　手動演練':''
 if(s.round){
 const seconds=Math.max(0,Math.ceil((demo?6:s.seconds)-t))
 const votes=v.rounds[s.round-1],cast=votes.reduce((a,b)=>a+b),most=Math.max(1,v.count,cast),now=performance.now()/1000
 const rows=s.choices.map((c,i)=>{const b=bar(s.round-1,i,votes[i],most,now);return '<div class="row"><i style="width:'+b.width+'%"></i><em>'+'ABCD'[i]+'</em><span>'+c+'</span><b style="transform:scale('+b.scale+')">'+votes[i]+' 票</b>'+b.plus+'</div>'}).join('')
 clock=now
 const head='<div class="ballotHead"><div><b>'+s.target+'</b><br><strong class="'+(seconds<=5?'hurry':'')+'">剩餘 '+seconds+' 秒</strong><br>已投 '+cast+'／'+v.count+' 人<span style="white-space:nowrap">'+flag+'</span></div><figure><img src="qr.svg"><figcaption>還沒加入？掃這裡</figcaption></figure></div>'
 return '<div class="panel poll ballot'+(s.choices.length>3?' tight':'')+'">'+head+rows+'</div>'
 }
 if(s.press&&t>=s.press[0]&&t<s.press[2]){
 const u=Math.max(0,(s.press[1]-t)/(s.press[1]-s.press[0]))
 return '<div style="left:'+(524+146*u)+'px;top:'+(580+104*u)+'px;transform:scale('+(u?1:.8)+')"><svg width="80" height="95"><path d="M5 5L65 54L39 54L52 83L36 90L24 61L5 79Z" fill="white" stroke="#00121a" stroke-width="5"/></svg><span style="position:absolute;top:68px;left:48px;background:#21e7d4;color:#06121c;padding:3px 16px;white-space:nowrap;font-size:44px">阿哲</span></div>'
 }
 switch(s.screen){
 case 'login':{
 const card=pop(t,.05,7),typed=(from,to,n)=>Math.floor(n*clamp((t-from)/(to-from)))
 const caret=t%.8<.45?'｜':'',id='zhe_0312'.slice(0,typed(1.3,2.4,8)),pw='●'.repeat(typed(2.65,3.35,8)),e=t-s.tap
 // 照片到手後切到陌生人那邊：阿哲不在場，隔天才知道有假影片
 const away=t>=s.merge
 const wrap=body=>'<div class="cover" style="opacity:'+(away?1:0)+'"></div><div class="device complaint login'+(away?' away':'')+'" style="transform:scale('+(.84*card).toFixed(4)+')">'+body+'</div>'
 if(t<s.alert)return wrap('領獎中心　／　會員登入<p>帳號　'+id+(t<2.5?caret:'')+'</p><p>密碼　'+pw+(t>=2.5?caret:'')+'</p><em style="transform:scale('+(1-.1*Math.exp(-70*e*e)).toFixed(3)+')">登入領獎</em>'+finger(e))
 // 相簿被一張張抓走，疊在一起，變成假影片
 const u=smooth((t-s.merge)/.4),k=pop(t,s.merge+.35,9),shake=(12*Math.exp(-(t-s.alert)*7)*Math.sin((t-s.alert)*50)).toFixed(1)
 const got=Math.min(3,Math.max(0,1+Math.floor((t-s.photos)/.38)))
 return wrap('<strong style="transform:translateX('+shake+'px)">'+(away?'阿哲的照片　3 張':'安全警示　陌生裝置已登入')+'</strong><section>'+[0,1,2].map(i=>{const p=pop(t,s.photos+i*.38);return '<div class="photo" style="background-image:url(assets/G'+(i+1)+'.webp);opacity:'+(.15+.85*clamp(p)).toFixed(2)+';transform:translateX('+((1-i)*252*u).toFixed(1)+'px) rotate('+((i-1)*7*u).toFixed(1)+'deg) scale('+(1+.12*p*(1-p)*4).toFixed(3)+')"></div>'}).join('')+(k?'<div class="made" style="transform:scale('+k.toFixed(3)+')">'+fake()+'</div>':'')+'</section>'+(t<s.merge?'相簿下載　'+got+' / 3 張':'用阿哲的臉合成假影片'))
 }
 case 'spread':return [1,0,2].map((i,n)=>rise(i,t,s.pops[n],s.back)).join('')
 case 'mosaic':{
 const u=s.popAt?pop(t,s.popAt,8):1;if(!u)return ''
 const face=s.face&&t>=s.face,body=s.body&&t>=s.body
 return '<div class="mosaic" style="'+at(mix([930,470,60,60],[643,130,352,252],u))+'">'+fake()+(face?'<i style="transform:scale('+(1.7-.7*pop(t,s.face,10)).toFixed(3)+')"></i>':'')+'</div>'+
 (face?'<div class="tag" style="left:636px;transform:scale('+pop(t,s.face,10).toFixed(3)+')">臉：阿哲</div>':'')+(body?'<div class="tag no" style="left:850px;transform:scale('+pop(t,s.body,10).toFixed(3)+')">影片：AI 合成</div>':'')
 }
 case 'crowd':return ruling(t,99,'','平台決定：照常播','觀看次數　<strong>'+Math.round(8000+16000*smooth((t-.6)/3.8)).toLocaleString('en-US')+'</strong>')
 case 'group':return ruling(t,s.popup,'','平台決定：先不推薦','首頁看不到，有連結還能看')+[0,1,2].map(i=>{
 // 影片從一支手機傳到下一支
 const on=s.popup+.45+i*.6;if(t<on)return ''
 const u=smooth((t-on)/.45),from=i?HEADS[i-1]:PHONES[0],[x,y,w,h]=mix(from,HEADS[i],u)
 return bubble([x,y-(i?70*Math.sin(Math.PI*u):0),w,h])
 }).join('')
 case 'blocked':return ruling(t,s.popup,t>=.95?'closed':'','平台決定：先關掉',t>=.95?'這部影片已經關閉':'')+[1,0,2].map((i,n)=>rise(i,t,s.popup+.35+n*.28,99,'thought')).join('')
 case 'submit':{
 const pressed=t>=s.tap
 const views=Math.round(3000+5000*clamp((t-s.tap)/(s.viewsAt-s.tap))**1.7)
 const e=t-s.tap
 // 每多一千人，數字跳一下
 const since=[4,5,6,7,8].map(k=>s.tap+(s.viewsAt-s.tap)*((k-3)/5)**(1/1.7)).filter(x=>x<=t).pop(),beat=since===undefined?0:Math.exp(-(t-since)*9)
 const hand=finger(e)
 return '<div class="device complaint"><div class="clip">'+fake()+'</div><div class="metrics">觀看次數<b style="transform:scale('+(1+.2*beat).toFixed(3)+');color:'+(views>=8000?'#c2242b':'inherit')+'">'+views.toLocaleString('en-US')+'</b></div><div class="submit" style="transform:scale('+(1-.05*Math.exp(-70*e*e)).toFixed(3)+')">'+(pressed?'已收到檢舉　等待審核':'檢舉')+'</div>'+hand+'</div>'
 }
 case 'case':return '<div class="panel file"><div class="preview">'+fake()+'</div><div>'+['<b>等待審核</b>','<p>檢舉人　'+s.by+'</p>','理由<br>「這是假的」'].map((x,i)=>{const p=pop(t,s.rowsAt[i],10);return '<div style="visibility:'+(p?'visible':'hidden')+';transform:translateX('+(60*(1-p)).toFixed(1)+'px)">'+x+'</div>'}).join('')+'</div></div>'+(t>=s.tagAt?'<div class="role" style="transform:scale('+pop(t,s.tagAt).toFixed(3)+')">審核員</div>':'')
 case 'verified':{
 const [ai,off]=s.status
 return '<div class="panel verified"><div class="preview'+(t>=off?' closed':'')+'">'+fake()+(t>=off?'':t<ai?'<u style="left:'+(50+50*Math.sin(t*2.6)).toFixed(1)+'%"></u>':'<i style="transform:scale('+(1.7-.7*pop(t,ai,10)).toFixed(3)+')"></i>')+(t>=off?'<b style="transform:rotate(-8deg) scale('+(1+1.1*Math.exp(-(t-off)*11)).toFixed(3)+')">已下架</b>':'')+'</div>阿哲檢舉的影片<div class="verdict">'+(t>=ai?'<span style="transform:scale('+pop(t,ai).toFixed(3)+')">AI 換臉</span>':'查證結果')+'</div></div>'
 }
 case 'block':{
 if(t<s.buttonAt)return ''
 const e=t-s.blockAt
 return '<div class="blockAction">'+
 '<div class="'+(e>=0?'pressed':'')+'" style="transform:scale('+(1-.13*Math.exp(-75*e*e))+')">'+(e>=0?'已封鎖':'封鎖')+'</div>'+finger(e)+'</div>'
 }
 case 'chat':{
 // 檔案送出後，一份一份飛進三支手機
 const copies=[1,0,2].map((i,n)=>{const e=t-s.savedAt-n*.22;if(e<0||e>.6)return '';const u=smooth(e/.6),[x,y,w,h]=mix([940,365,330,186],INHAND[i],u);return bubble([x,y-120*Math.sin(Math.PI*u),w,h])}).join('')
 return '<div class="chat side"><header>班級群組（'+v.count+' 人）</header>'+(t>=s.fromAt?'<div class="sender" style="transform:translateX('+(-90*(1-pop(t,s.fromAt))).toFixed(1)+'px)"><div class="avatar"></div>阿哲　<strong>帳號被盜</strong></div>':'')+
 (t>=s.sendAt?'<section style="transform:scale('+pop(t,s.sendAt).toFixed(3)+')"><div class="attachment">'+fake()+'</div><div>影片檔案<br><b>影片.mp4</b><br>18.4 MB</div></section>':'')+
 (t>=s.savedAt?'<footer>檔案已存到每個人的手機</footer>':'')+'</div>'+copies
 }
 case 'scan':return full(s.line+'<img src="qr.svg"><b class="accent">'+v.count+' 次觀看　掃碼打開影片'+flag+'</b>')
 case 'compare':return full('<div class="columns">'+s.titles.map((title,r)=>'<section><h2>'+title+'</h2>'+choices(r+1).map((x,i)=>'<div class="row"><em>'+'ABCD'[i]+'</em><span>'+x+'</span><b>'+v.rounds[r][i]+' 票</b></div>').join('')+'</section>').join('')+'</div>'+flag)
 case 'result':return '<div class="center responses">'+s.rows.map(([at,i,line])=>'<div style="visibility:'+(t>=at?'visible':'hidden')+'"><b>'+v.rounds[1][i]+'</b> '+line+'</div>').join('')+'</div>'
 }
 return ''
}
export function draw(main,v,t,demo=false){
 const s=story.find(x=>x.id===v.scene)||{black:v.scene==='tie'?(v.rounds[0].some(Boolean)?'平手，由講者決定':'本輪零票，由講者決定'):'歸 零'}
 const ui=overlay(s,t,v,demo)
 if(ui!==previous){put($('#ui'),ui);previous=ui}
 $('#note').classList.toggle('extortion',s.screen==='block')
 $('#cast').classList.toggle('classmates',!!s.group)
 $('#bg').style.display=s.bg?'block':'none'
 for(const k in imgs)imgs[k].style.visibility='hidden'
 show('#black',!!s.black);if(s.black){$('#black').textContent=s.black}
 if(s.bg&&$('#bg').getAttribute('src')!==src(s.bg))$('#bg').src=src(s.bg)
 pose('L',s.L,t);pose('R',s.R,t);marks(s.marks,t)
 const talk=!!s.who&&t>=(s.from||0)&&t<(s.to||99)
 for(const q of ['#strip','#box','#line','#who'])show(q,talk)
 $('#cast').style.height=(talk?862:1080)+'px'
 $('#cast').style.clipPath=talk?'polygon(0 0,100% 0,100% 95.35%,93.5% 95.35%,93.5% 100%,6.5% 100%,6.5% 95.35%,0 95.35%)':'none'
 $('#line').style.fontSize=Math.max(52,Math.min(64,Math.floor(1560/(s.line?.length||1))-4))+'px'
 $('#line').style.letterSpacing=(s.line?.length>27?1:4)+'px'
 $('#line').textContent=s.line||'';$('#who').textContent=s.who||''
 $('#who').style.background=(s.who||'').includes('旁白')?'#cfd8dd':'#21e7d4'
 show('#place',!!s.who);$('#place').textContent=s.placeAt&&t>=s.placeAt[0]?s.placeAt[1]:s.place||'';show('#hint',!!s.hint);$('#hint').textContent=s.hint||''
 fly(s,t)
 const mo=s.mail?[0,mail(t)]:s.watch?[0,watch(t,s.watch)]:s.drain&&t>=s.drain[0]?[0,balance(t,s.drain)]:s.mon&&s.mon.filter(m=>m[0]<=t).pop();show('#mon',!!mo);if(mo&&$('#mon').dataset.h!==mo[1]){put($('#mon'),mo[1]);$('#mon').dataset.h=mo[1]}
 const n=s.note&&t>=s.note[0];show('#note',n);if(n){$('#note span').textContent=s.note[1];const e=t-s.note[0];const buzz=e<1.6&&e%1<.58?5*Math.sin(e*150):0;const gone=s.gone&&t>=s.gone?smooth((t-s.gone)/.45):0;$('#note').style.filter=gone?'grayscale(1)':'';$('#note').style.transform=`translate(${(buzz-1100*gone).toFixed(2)}px,${(90*Math.exp(-e*13)*Math.cos(e*17)).toFixed(2)}px)`}
 show('#steps',!!s.steps&&t>=s.stepsFrom);if(s.steps)[...$('#steps').children].forEach((x,i)=>x.className=t>=s.steps[i]?'ok':'')
}

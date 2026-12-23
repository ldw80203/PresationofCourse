export const choices=round=>story.find(x=>x.round===round).choices
const data=await (await fetch('story.json')).json()
export const story=data.scenes

const $=q=>document.querySelector(q)
const P=data.poses
let pixels,previous
const imgs={},night=['a','b','c','d','B0','D0','R3','R4','E4']
const src=k=>'assets/'+k+'.webp'
export async function preload(){
 $('main').innerHTML='<div id="stage"><img id="bg"><svg id="marks" viewBox="0 0 1920 1080"></svg><div id="mon"></div><div id="cast"></div><div id="note"><small>陌生訊息　現在</small><span></span></div><div id="steps"><div>截圖</div><div>檢舉</div><div>報警</div></div><div id="ui"></div><div id="strip"></div><div id="box"></div><div id="line"></div><div id="who"></div><div id="place"></div><div id="hint"></div><div id="black"></div></div>'
 const fit=()=>$('#stage').style.transform='scale('+Math.min(innerWidth/1920,innerHeight/1080)+')'
 onresize=fit;fit()
 for(const k in P){for(const side of ['L','R']){const i=new Image();i.src=src(k);i.style.cssText=`left:${P[k][0]}px;top:${P[k][1]}px;width:${P[k][2]}px`;if(night.includes(k))i.className='night';$('#cast').append(i);imgs[side+k]=i}}

 for(const k of new Set([...story.map(x=>x.bg).filter(Boolean),'qr'])){
 const i=new Image();i.src=k==='qr'?'qr.svg':src(k);imgs[k]=i
 }
 await Promise.all(Object.values(imgs).map(i=>i.decode()))
 const c=document.createElement('canvas');c.width=14;c.height=11
 c.getContext('2d').drawImage(imgs.RG1,210,0,690,550,0,0,14,11);pixels=c.toDataURL()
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
const bars=[0,1].map(()=>[0,1,2].map(()=>({n:0,shown:0,add:0,at:-9})))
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
const mosaic=()=>'<img class="pixel" src="'+pixels+'">'
const finger=e=>e<-.58||e>.41?'':'<svg class="finger" style="transform:translateY('+Math.round(220*Math.abs(e)**1.5)+'px) scale('+(1-.12*Math.exp(-90*e*e))+')" viewBox="0 0 160 200"><path fill="#ffdaa9" stroke="#492f22" stroke-width="6" d="M45 105V21a14 14 0 0128 0v53q16-14 29 4q16-7 25 9q24-3 24 26v40l-17 46H67L10 121Q0 93 23 93Z"/></svg>'
function overlay(s,t,v,demo){
 const flag=demo?'　示意':v.manual?'　手動演練':''
 if(s.round){
 const seconds=Math.max(0,Math.ceil((demo?6:s.seconds)-t))
 const votes=v.rounds[s.round-1],cast=votes[0]+votes[1]+votes[2],most=Math.max(1,v.count,cast),now=performance.now()/1000
 const rows=s.choices.map((c,i)=>{const b=bar(s.round-1,i,votes[i],most,now);return '<div class="row"><i style="width:'+b.width+'%"></i><em>'+'ABC'[i]+'</em><span>'+c+'</span><b style="transform:scale('+b.scale+')">'+votes[i]+' 票</b>'+b.plus+'</div>'}).join('')
 clock=now
 const head='<div class="ballotHead"><div><b>'+s.target+'</b><br><strong class="'+(seconds<=5?'hurry':'')+'">剩餘 '+seconds+' 秒</strong><br>已投 '+cast+'／'+v.count+' 人<span style="white-space:nowrap">'+flag+'</span></div><figure><img src="qr.svg"><figcaption>還沒加入？掃這裡</figcaption></figure></div>'
 return '<div class="panel poll ballot">'+head+rows+'</div>'
 }
 if(s.press&&t>=s.press[0]&&t<s.press[2]){
 const u=Math.max(0,(s.press[1]-t)/(s.press[1]-s.press[0]))
 return '<div style="left:'+(524+146*u)+'px;top:'+(580+104*u)+'px;transform:scale('+(u?1:.8)+')"><svg width="80" height="95"><path d="M5 5L65 54L39 54L52 83L36 90L24 61L5 79Z" fill="white" stroke="#00121a" stroke-width="5"/></svg><span style="position:absolute;top:68px;left:48px;background:#21e7d4;color:#06121c;padding:3px 16px;white-space:nowrap;font-size:44px">阿哲</span></div>'
 }
 switch(s.screen){
 case 'login':return '<div class="device">'+(t<s.alert?'領獎中心　／　會員登入<p>帳號　'+('zhe_0312'.slice(0,Math.floor(t*8)))+'</p><p>密碼　'+('●'.repeat(Math.max(0,Math.min(8,Math.floor((t-1)*7)))))+'</p><em>登入領獎</em>':'<strong style="color:#b62236">安全警示　陌生裝置已登入</strong><section>'+[0,1,2].map(i=>'<div class="photo" style="background-image:url(assets/G'+(i+1)+'.webp);opacity:'+(t>s.photos+i*.64?1:.15)+'"></div>').join('')+'</section>相簿下載　'+Math.max(0,Math.min(3,1+Math.floor((t-s.photos)/.64)))+' / 3 張')+'</div>'
 case 'mosaic':return '<div style="left:643px;top:130px;width:352px;height:252px;border:12px solid #111b25;border-radius:22px;overflow:hidden">'+mosaic()+'</div>'
 case 'submit':{
 const pressed=t>=s.tap
 const views=Math.round(3000+5000*Math.min(1,Math.max(0,(t-s.tap)/(s.viewsAt-s.tap))))
 const e=t-s.tap
 const hand=finger(e)
 return '<div class="device complaint"><div class="clip">'+mosaic()+'</div><div class="metrics">觀看次數<b>'+views.toLocaleString('en-US')+'</b></div><div class="submit">'+(pressed?'已收到檢舉　等待審核':'檢舉')+'</div>'+hand+'</div>'
 }
 case 'case':return '<div class="panel file"><div class="preview">'+mosaic()+'</div><div><b>等待審核</b><p>檢舉人　'+s.by+'</p>理由<br>「這是假的」</div></div>'
 case 'verified':return '<div class="panel verified"><div class="preview">'+mosaic()+'</div>阿哲檢舉的影片<div class="verdict">'+(t>=s.status[0]?'AI 換臉':'')+(t>=s.status[1]?'　<strong>已下架</strong>':'')+'</div></div>'
 case 'block':{
 if(t<s.buttonAt)return ''
 const e=t-s.blockAt
 return '<div class="blockAction">'+
 '<div class="'+(e>=0?'pressed':'')+'" style="transform:scale('+(1-.13*Math.exp(-75*e*e))+')">'+(e>=0?'已封鎖':'封鎖')+'</div>'+finger(e)+'</div>'
 }
 case 'chat':return '<div class="chat"><header>班級群組（'+v.count+' 人）</header><div class="sender"><div class="avatar"></div>阿哲　<strong>帳號被盜</strong></div>'+
 (t>=s.sendAt?'<section><div class="attachment">'+mosaic()+'</div><div>影片檔案<br><b>影片.mp4</b><br>18.4 MB</div></section>':'')+
 (t>=s.savedAt?'<footer>檔案已存到每個人的手機</footer>':'')+'</div>'
 case 'scan':return full(s.line+'<img src="qr.svg"><b class="accent">'+v.count+' 次觀看　掃碼打開影片'+flag+'</b>')
 case 'compare':return full('<div class="columns">'+s.titles.map((title,r)=>'<section><h2>'+title+'</h2>'+choices(r+1).map((x,i)=>'<div class="row"><em>'+'ABC'[i]+'</em><span>'+x+'</span><b>'+v.rounds[r][i]+' 票</b></div>').join('')+'</section>').join('')+'</div>'+flag)
 case 'result':return '<div class="center responses">'+s.rows.map(([at,i,line])=>'<div style="visibility:'+(t>=at?'visible':'hidden')+'"><b>'+v.rounds[1][i]+'</b> '+line+'</div>').join('')+'</div>'
 }
 return ''
}
export function draw(main,v,t,demo=false){
 const s=story.find(x=>x.id===v.scene)||{black:v.scene==='tie'?(v.rounds[0].some(Boolean)?'平手，由講者決定':'本輪零票，由講者決定'):'歸 零'}
 const ui=overlay(s,t,v,demo)
 if(ui!==previous){$('#ui').innerHTML=ui;previous=ui}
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
 show('#place',!!s.who);$('#place').textContent=s.place||'';show('#hint',!!s.hint);$('#hint').textContent=s.hint||''
 const mo=s.mon&&s.mon.filter(m=>m[0]<=t).pop();show('#mon',!!mo);if(mo&&$('#mon').dataset.h!==mo[1]){$('#mon').innerHTML=mo[1];$('#mon').dataset.h=mo[1]}
 const n=s.note&&t>=s.note[0];show('#note',n);if(n){$('#note span').textContent=s.note[1];const e=t-s.note[0];const buzz=e<1.6&&e%1<.58?5*Math.sin(e*150):0;$('#note').style.transform=`translate(${buzz.toFixed(2)}px,${(90*Math.exp(-e*13)*Math.cos(e*17)).toFixed(2)}px)`}
 show('#steps',!!s.steps&&t>=s.stepsFrom);if(s.steps)[...$('#steps').children].forEach((x,i)=>x.className=t>=s.steps[i]?'ok':'')
}

const http=require('node:http'),fs=require('node:fs'),os=require('node:os'),crypto=require('node:crypto'),path=require('node:path')
const {execFileSync,spawn}=require('node:child_process')
process.chdir(__dirname)
const cloud=!!process.env.K_SERVICE,test=process.argv.includes('--test')
let port=cloud?Number(process.env.PORT||8080):test?Number(process.env.QA_PORT||8194):8080
const key=process.env.CONTROL_KEY||(cloud?'':crypto.randomBytes(8).toString('hex'))
if(key.length<16)throw Error('雲端模式需要至少 16 字的 CONTROL_KEY')
const SITE=process.env.SITE_ORIGIN||''            // 放畫面的網站，例如 https://xxx.github.io
const MAX_PEOPLE=1000,END='compare'
const {scenes:story}=JSON.parse(fs.readFileSync('docs/story.json','utf8'))
const OPTIONS=[1,2].map(r=>story.find(x=>x.round===r).choices.length)   // 兩輪各有幾個選項
const types={js:'text/javascript',mjs:'text/javascript',html:'text/html; charset=utf-8',css:'text/css',json:'application/json',svg:'image/svg+xml',webp:'image/webp',png:'image/png',jpg:'image/jpeg',wav:'audio/wav'}
const files=new Map()
function load(dir,prefix){
 if(!fs.existsSync(dir))return
 for(const f of fs.readdirSync(dir,{recursive:true,withFileTypes:true}))if(f.isFile()){
 const full=path.join(f.parentPath,f.name)
 files.set(prefix+path.relative(dir,full).replaceAll('\\','/'),{type:types[f.name.split('.').pop()]||'application/octet-stream',body:fs.readFileSync(full)})
 }
}
load('docs','/')
load('cue','/c/'+key+'/')
for(const [name,to] of [['/','/index.html'],['/screen','/screen.html'],['/control','/control.html'],['/cue','/cue.html'],['/report/','/report/index.html'],['/c/'+key+'/','/c/'+key+'/index.html']])if(files.has(to))files.set(name,files.get(to))
const clients=new Set(),people=new Map()
let s,timer,manual
const item=id=>story.find(x=>x.id===id),at=id=>story.findIndex(x=>x.id===id)
const ended=()=>s.scene!=='ready'&&at(s.scene)>=at(END)
function reset(){
 clearTimeout(timer);people.clear();manual=null
 s={session:crypto.randomUUID(),scene:'ready',route:null,start:Date.now(),end:0,round:0,open:false}
}
reset()
function snapshot(){
 const rounds=OPTIONS.map(n=>Array(n).fill(0))
 for(const p of people.values())p.votes.forEach((v,k)=>{if(v!==null)rounds[k][v]++})
 return {...s,count:manual?.[0]??people.size,rounds:manual?[manual.slice(1,1+OPTIONS[0]),manual.slice(1+OPTIONS[0])]:rounds,manual:!!manual,real:people.size,now:Date.now()}
}
function publish(){
 const msg='data: '+JSON.stringify(snapshot())+'\n\n'
 for(const c of clients)c.write(msg)
}
function go(scene){
 clearTimeout(timer)
 const x=item(scene),start=Date.now()
 const round=x?.round??(story.indexOf(x)>=story.findIndex(y=>y.round===2)?2:scene==='ready'?0:1)
 Object.assign(s,{scene,start,round,open:!!x?.round,end:0})
 if(x?.branch!==undefined)s.route=x.branch
 if(x&&!x.hold){
 s.end=start+Math.round(x.seconds*1000)
 timer=setTimeout(next,s.end-start)
 }
 publish()
}
function next(){
 if(s.scene==='tie'||s.scene===story.at(-1).id)return
 if(s.open&&s.round===1){
 const v=snapshot().rounds[0],m=Math.max(...v)
 if(v.filter(x=>x===m).length!==1)return go('tie')
 s.route=v.indexOf(m)
 }
 const x=story.slice(at(s.scene)+1).find(x=>x.branch===undefined||x.branch===s.route)
 if(x)go(x.id)
}
function control({action,value,from}){
 // 帶 from 的指令只在畫面沒換時有效，避免連按或兩個視窗同時按而跳過一幕
 if(from!==undefined&&from!==s.scene)return true
 switch(action){
 case 'reset':reset();break
 case 'manual':if(!Array.isArray(value)||value.length!==1+OPTIONS[0]+OPTIONS[1]||!value.every(n=>Number.isInteger(n)&&n>=0&&n<=9999))return false
 manual=value;break
 case 'live':manual=null;break
 case 'route':if(![0,1,2].includes(value)||s.round!==1)return false
 go(story.find(x=>x.branch===value).id);return true
 case 'start':go(story.find(x=>x.round===(value===2?2:1)).id);return true
 case 'stop':if(!s.open)return false
 next();return true
 case 'next':next();return true
 case 'prev':if(s.scene==='tie')go(story.find(x=>x.round===1).id)
 else if(s.scene!=='ready')go(story.slice(0,at(s.scene)).reverse().find(x=>x.branch===undefined||x.branch===s.route)?.id??'ready')
 return true
 default:return false
 }
 publish();return true
}
const same=(a,b)=>typeof a==='string'&&a.length===b.length&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b))
const isLocal=req=>['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
const server=http.createServer(async(req,res)=>{
 const origin=req.headers.origin,host=req.headers.host
 const trusted=!origin||origin==='http://'+host||origin==='https://'+host||(SITE&&origin===SITE)
 const cors=SITE&&origin===SITE?{'Access-Control-Allow-Origin':SITE,Vary:'Origin'}:{}
 const guard={'Content-Security-Policy':"frame-ancestors 'self' "+SITE,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
 const send=(obj,status=200,type='application/json',cache='no-store')=>{
 res.writeHead(status,{'Content-Type':type,'Cache-Control':cache,...guard,...cors})
 res.end(type==='application/json'&&!Buffer.isBuffer(obj)?JSON.stringify(obj):obj)}
 try{
 if(req.method==='OPTIONS'){
 if(!cors['Access-Control-Allow-Origin'])return send({},403)
 res.writeHead(204,{...cors,'Access-Control-Allow-Methods':'GET, POST','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'7200'});return res.end()
 }
 if(req.method==='GET'){
 const p=decodeURIComponent(req.url.split('?')[0])
 if(p==='/events'){
 res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no',...cors})
 clients.add(res);res.on('close',()=>clients.delete(res))
 res.write('data: '+JSON.stringify(snapshot())+'\n\n');return
 }
 if(p==='/favicon.ico')return send('',204)
 const f=files.get(p)
 return f?send(f.body,200,f.type,/image\/(webp|png|jpeg)|audio/.test(f.type)?'public, max-age=3600':'no-cache'):send({},404)
 }
 if(req.method!=='POST'||req.headers['content-type']!=='application/json'||!trusted)return send({},403)
 let data=''
 for await(const part of req){data+=part;if(data.length>1024)return send({},413)}
 const b=JSON.parse(data)
 if(req.url==='/command'){
 if((!cloud&&!isLocal(req))||!same(b.key,key))return send({},403)
 return send({},control(b)?200:400)
 }
 if(!/^[a-f0-9]{32}$/.test(b.id)||b.session!==s.session)return send({},409)
 let p=people.get(b.id)
 if(req.url==='/join'){
 if(!p){
 if(ended()||people.size>=MAX_PEOPLE)return send({},409)
 p={number:people.size+1,votes:[null,null]};people.set(b.id,p);publish()
 }
 }else if(req.url==='/vote'&&p&&s.open&&s.round===b.round&&Date.now()<s.end&&!manual&&Number.isInteger(b.vote)&&b.vote>=0&&b.vote<OPTIONS[s.round-1]){
 p.votes[s.round-1]=b.vote;publish()
 }else return send({},409)
 send(p)
 }catch{send({},400)}
})
setInterval(()=>{for(const c of clients)c.write(': ping\n\n')},10000).unref()
function lanAddresses(){
 let physical=[]
 try{physical=execFileSync('powershell.exe',['-NoProfile','-Command',"[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-NetAdapter -Physical | Where-Object Status -eq Up | Select-Object -ExpandProperty Name"],{encoding:'utf8'}).trim().split(/\r?\n/).filter(Boolean)}catch{}
 return Object.entries(os.networkInterfaces()).filter(([name])=>
 (!physical.length||physical.includes(name))&&!/virtual|vethernet|vmware|vpn|tailscale|zerotier|wsl|docker|loopback|bluetooth|tunnel|hyper-v|虛擬/i.test(name))
 .flatMap(([name,list])=>list.filter(i=>!i.internal&&i.family==='IPv4'&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address)).map(i=>({name,ip:i.address})))
}
async function launch(){
 if(cloud)return server.listen(port,'0.0.0.0',()=>console.log('雲端收票程式已啟動'))
 const choices=test?[]:lanAddresses()
 let ip=choices[0]?.ip||'127.0.0.1'
 if(choices.length>1){
 choices.forEach((c,i)=>console.log(i+1,c.name,c.ip))
 const rl=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout})
 ip=choices[Number(await rl.question('請選網卡編號，直接按 Enter 選第一張 > '))-1]?.ip||ip;rl.close()
 }
 if(!test){
 for(;port<8090;port++){
 const free=async host=>new Promise(resolve=>{
 const probe=require('node:net').createServer()
 probe.once('error',()=>resolve(false))
 probe.listen(port,host,()=>probe.close(()=>resolve(true)))
 })
 if(await free('127.0.0.1')&&await free(ip))break
 }
 if(port===8090)throw Error('8080～8089 已占用，請先關閉先前的播放視窗。')
 }
 const local='http://127.0.0.1:'+port,url='http://'+ip+':'+port
 files.set('/qr.svg',{type:types.svg,body:require('./qr.cjs')(url)})
 server.listen(port,'127.0.0.1',()=>{
 if(ip!=='127.0.0.1')http.createServer(server.listeners('request')[0]).listen(port,ip)
 else console.log('僅供本機預覽，尚未連上私人區網。')
 console.log('手機',url,'\n大螢幕',local+'/screen#'+key,'\n控制頁',local+'/control#'+key,'\n提詞頁',local+'/cue#'+key,'\n通行碼',key,'\n按 Ctrl+C 關閉')
 if(!test&&!process.argv.includes('--no-open'))for(const link of ['/screen#','/control#'])spawn('rundll32.exe',['url.dll,FileProtocolHandler',local+link+key],{windowsHide:true})
 })
}
launch()

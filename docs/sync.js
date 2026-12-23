import {API} from './config.js'
export function connect(update,status){
 const stream=new EventSource(API+'/events')
 stream.onmessage=e=>update(JSON.parse(e.data))
 stream.onerror=()=>status(false)
 stream.onopen=()=>status(true)
}
async function post(path,body){
 // 斷線時自動重送。加入與投票重送不會重複計算；換頁指令帶 from 才重送
 const tries=path!=='command'||body.from!==undefined?4:1
 let r
 for(let i=1;!r;i++)try{r=await fetch(API+'/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})}
 catch(e){if(i>=tries)throw e;await new Promise(ok=>setTimeout(ok,400*i))}
 if(!r.ok)throw Error(r.status)
 return r.json()
}
export const command=(key,action,value,from)=>post('command',{key,action,value,from})
let id=localStorage.getItem('viewer')
if(!id){
 id=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
 localStorage.setItem('viewer',id)
}
export const join=session=>post('join',{session,id})
export const vote=(session,vote,round)=>post('vote',{session,id,vote,round})

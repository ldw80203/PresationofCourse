import {API} from './config.js'
export function connect(update,status){
 const stream=new EventSource(API+'/events')
 stream.onmessage=e=>update(JSON.parse(e.data))
 stream.onerror=()=>status(false)
 stream.onopen=()=>status(true)
}
async function post(path,body){
 const r=await fetch(API+'/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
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

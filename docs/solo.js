// 完整版預覽：流程與 server.js 相同，但只在自己的瀏覽器裡跑，不連線、不影響上台那場
import {story} from './film.js'
const at=id=>story.findIndex(x=>x.id===id),last=story.at(-1).id
let s={session:'solo',scene:'ready',route:0,start:Date.now(),end:0,round:0,open:false},votes=[null,null],timer,update
const count=(v,r)=>story.find(x=>x.round===r+1).choices.map((_,i)=>v===i?1:0)
const publish=()=>update({...s,count:1,real:1,manual:false,rounds:votes.map(count),now:Date.now()})
function go(id){
 clearTimeout(timer)
 const x=story[at(id)],start=Date.now()
 const round=x?.round??(at(id)>=story.findIndex(y=>y.round===2)?2:x?1:0)
 s={...s,scene:id,start,round,open:!!x?.round,end:0}
 if(x?.branch!==undefined)s.route=x.branch
 if(x&&!x.hold){s.end=start+Math.round(x.seconds*1000);timer=setTimeout(next,s.end-start)}
 publish()
}
function next(){
 if(s.scene===last)return
 if(s.open&&s.round===1)s.route=votes[0]??0   // 沒選就照第一個選項往下播
 go(story.slice(at(s.scene)+1).find(x=>x.branch===undefined||x.branch===s.route).id)
}
function prev(){
 if(s.scene==='ready')return
 go(story.slice(0,at(s.scene)).reverse().find(x=>x.branch===undefined||x.branch===s.route)?.id??'ready')
}
export function connect(onState,onStatus){update=onState;onStatus(true);publish()}
export async function command(key,action,value,from){
 if(from!==undefined&&from!==s.scene)return
 if(action==='next')next()
 else if(action==='prev')prev()
 else if(action==='go')go(value)
}
export const join=async()=>({number:1,votes})
export async function vote(session,value,round){
 if(!s.open||s.round!==round)return
 votes=votes.map((v,i)=>i===round-1?value:v);publish()
 return {number:1,votes}
}

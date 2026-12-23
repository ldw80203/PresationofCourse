export function clips(x){
 return [...(x.voice?[['voice/'+x.id+'.wav',x.vo[1]]]:[]),...x.sfx.map(([name,t])=>['fx/'+name+'.wav',t])]
}

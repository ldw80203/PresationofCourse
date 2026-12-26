// 從「歸零_新版報告」帶入最新的簡報與提詞。網頁簡報會公開，提詞只留在 cue，不進 GitHub。
const fs=require('fs'),from='../歸零_新版報告/'
const read=f=>fs.readFileSync(from+f,'utf8')
fs.mkdirSync('docs/report/img',{recursive:true});fs.mkdirSync('cue',{recursive:true})
fs.writeFileSync('docs/report/index.html',read('index.html').replaceAll('素材/','img/').replace('<style>','<script>/* 直接打開就看完整版；只看簡報用 ?slides */if(top===self&&!location.search.includes("slides"))location.replace("../full.html")</script><style>'))
for(const f of fs.readdirSync(from+'素材').filter(f=>f.endsWith('.jpg')))fs.copyFileSync(from+'素材/'+f,'docs/report/img/'+f)
fs.writeFileSync('cue/index.html',read('提詞.html').replace('素材/講稿.js','script.js').replace('素材/計時.js','timing.js'))
fs.writeFileSync('cue/script.js',read('素材/講稿.js'));fs.writeFileSync('cue/timing.js',read('素材/計時.js'))
console.log('簡報與提詞已更新')

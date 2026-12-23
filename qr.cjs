const QR=require('./QRCode')
module.exports=url=>{
 const code=new QR(0,0);code.addData(url);code.make()
 const n=code.moduleCount+8
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+n+' '+n+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="'+code.modules.map((row,y)=>row.map((on,x)=>on?'M'+(x+4)+' '+(y+4)+'h1v1h-1z':'').join('')).join('')+'"/></svg>'
}
if(require.main===module)require('fs').writeFileSync('docs/qr.svg',module.exports(process.argv[2]))

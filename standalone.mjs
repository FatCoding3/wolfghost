import {readdirSync,readFileSync,writeFileSync} from 'node:fs'
const html=readFileSync('dist/index.html','utf8')
const inline=file=>readFileSync('dist/'+file,'utf8')
let script=''
const page=html.replace(/(<link rel="icon" [^>]*href=")([^"]+)"/,(_,prefix,file)=>
  prefix+'data:image/svg+xml;base64,'+Buffer.from(inline(file)).toString('base64')+'"'
).replace(/<script [^>]*src="([^"]+)"[^>]*><\/script>/,(_,file)=>{
  script=inline(file);return ''
}).replace(/<link rel="stylesheet" [^>]*href="([^"]+)"[^>]*>/,(_,file)=>'<style>'+inline(file)+'</style>')
// Vite emits MP3 paths relative to the JS bundle. Embed them for file:// play.
for(const file of readdirSync('dist/assets').filter(name=>name.endsWith('.mp3'))){
  const ref=JSON.stringify(file)
  if(!script.includes(ref))throw new Error('Missing audio reference for '+file)
  const encoded=readFileSync('dist/assets/'+file,'base64')
  script=script.replaceAll(ref,JSON.stringify('data:audio/mpeg;base64,'+encoded))
}
writeFileSync('dist/Wolfghost.html',page.replace('</body>',()=>'<script type="module">'+script.replaceAll('</script','<\\/script')+'</script></body>'))

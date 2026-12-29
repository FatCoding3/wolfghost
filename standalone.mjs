import {readFileSync,writeFileSync} from 'node:fs'
const html=readFileSync('dist/index.html','utf8')
const inline=file=>readFileSync('dist/'+file,'utf8')
let script=''
const page=html.replace(/(<link rel="icon" [^>]*href=")([^"]+)"/,(_,prefix,file)=>
  prefix+'data:image/svg+xml;base64,'+Buffer.from(inline(file)).toString('base64')+'"'
).replace(/<script [^>]*src="([^"]+)"[^>]*><\/script>/,(_,file)=>{
  script=inline(file);return ''
}).replace(/<link rel="stylesheet" [^>]*href="([^"]+)"[^>]*>/,(_,file)=>'<style>'+inline(file)+'</style>')
writeFileSync('dist/Wolfghost.html',page.replace('</body>',()=>'<script type="module">'+script.replaceAll('</script','<\\/script')+'</script></body>'))

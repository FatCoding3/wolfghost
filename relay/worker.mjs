import {turnCredentials} from './turn.mjs'
export {InvitationRoom} from './room.mjs'

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const roomCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>alphabet[v%32]).join('')
const validCode=/^[A-HJ-NP-Z2-9]{6}$/

export default {
  async fetch(request,env){
    const origin=request.headers.get('Origin')
    const path=new URL(request.url).pathname
    const missing=['ROOMS','REQUESTS','GAME_ORIGIN','TURN_KEY_ID','TURN_KEY_API_TOKEN'].filter(name=>!env[name])
    if(!(env.GROUP_PASSWORD?.length>=24))missing.push('GROUP_PASSWORD')
    const ready=missing.length===0
    if(path==='/health'&&request.method==='GET'){
      return Response.json({protocol:1,ready,...(ready?{}:{missing})},{status:ready?200:503,headers:{'Cache-Control':'no-store'}})
    }
    if(!origin||origin!==env.GAME_ORIGIN)return new Response(null,{status:403})
    const headers={
      'Access-Control-Allow-Origin':origin,
      'Access-Control-Allow-Methods':'POST',
      'Access-Control-Allow-Headers':'Authorization',
      'Cache-Control':'no-store','Vary':'Origin'
    }
    const empty=status=>new Response(null,{status,headers})
    if(request.method==='OPTIONS')return empty(204)
    if(!ready)return empty(503)
    const ip=request.headers.get('CF-Connecting-IP')||'unknown'
    if(path==='/room'&&request.headers.get('Upgrade')?.toLowerCase()==='websocket'){
      const protocol=request.headers.get('Sec-WebSocket-Protocol')??''
      const match=protocol.match(/^wolfghost, *([A-HJ-NP-Z2-9]{6})\.([a-f0-9-]{36})$/)
      if(!match)return empty(403)
      if(!(await env.REQUESTS.limit({key:'ws:'+ip})).success)return empty(429)
      const stub=env.ROOMS.getByName(match[1])
      return stub.fetch('https://room/socket',{headers:{Upgrade:'websocket','X-Ticket':match[2],'Sec-WebSocket-Protocol':'wolfghost'}})
    }
    if(path!=='/ice')return empty(404)
    if(request.method!=='POST')return empty(405)
    if(!(await env.REQUESTS.limit({key:'ice:'+ip})).success)return empty(429)
    if(Number(request.headers.get('Content-Length'))>6)return empty(400)
    const action=await request.text()
    // Guests prove knowledge of an active code. Only hosts can create rooms.
    const guest=validCode.test(action)
    if(!guest&&request.headers.get('Authorization')!=='Bearer '+env.GROUP_PASSWORD)return empty(401)
    if(!guest&&action&&action!=='create')return empty(400)
    try{
      // Keep the previous release usable until Pages has deployed the new client.
      if(!action)return Response.json(await turnCredentials(env),{headers})
      for(let attempt=0;attempt<3;attempt++){
        const code=guest?action:roomCode()
        const result=await env.ROOMS.getByName(code).fetch('https://room/'+(guest?'join':'create'),{method:'POST'})
        if(!guest&&result.status===409)continue
        if(!result.ok)return empty(result.status)
        const ticket=await result.text()
        const credentials=guest?{}:await turnCredentials(env)
        return Response.json({...credentials,code,ticket},{headers})
      }
      return empty(409)
    }catch{return empty(502)}
  }
}

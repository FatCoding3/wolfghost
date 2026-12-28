// Dashboard-only deployments must explicitly opt in to this per-instance cap.
// Instances do not share counters. Use the REQUESTS binding for production.
let minute=-1,issued=0
function allowLocalRequest(){
  const now=Math.floor(Date.now()/60000)
  if(now!==minute){minute=now;issued=0}
  return ++issued<=30
}

export default {
  async fetch(request,env){
    const origin=request.headers.get('Origin')
    if(!origin||origin!==env.GAME_ORIGIN||new URL(request.url).pathname!=='/ice')
      return new Response(null,{status:403})
    const headers={
      'Access-Control-Allow-Origin':origin,
      'Access-Control-Allow-Methods':'POST',
      'Access-Control-Allow-Headers':'Authorization',
      'Cache-Control':'no-store','Vary':'Origin'
    }
    const empty=status=>new Response(null,{status,headers})
    if(request.method==='OPTIONS')return empty(204)
    if(request.method!=='POST')return empty(405)
    if(!env.TURN_KEY_ID||!env.TURN_KEY_API_TOKEN||!env.GROUP_PASSWORD||env.GROUP_PASSWORD.length<24)return empty(503)
    if(env.REQUESTS){
      const {success}=await env.REQUESTS.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'})
      if(!success)return empty(429)
    }else if(env.RATE_LIMIT_MODE!=='instance')return empty(503)
    if(request.headers.get('Authorization')!=='Bearer '+env.GROUP_PASSWORD)return empty(401)
    if(!env.REQUESTS&&!allowLocalRequest())return empty(429)
    try{
      const response=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(env.TURN_KEY_ID)+'/credentials/generate-ice-servers',{
        method:'POST',redirect:'error',headers:{
          Authorization:'Bearer '+env.TURN_KEY_API_TOKEN,'Content-Type':'application/json'
        },body:JSON.stringify({ttl:14400})
      })
      if(!response.ok)return empty(502)
      const {iceServers}=await response.json()
      const turn=iceServers.find(s=>typeof s.username==='string'&&s.username&&typeof s.credential==='string'&&s.credential)
      if(!turn)return empty(502)
      return Response.json({username:turn.username,credential:turn.credential},{headers})
    }catch{return empty(502)}
  }
}

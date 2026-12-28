export async function turnCredentials(env){
  const response=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(env.TURN_KEY_ID)+'/credentials/generate-ice-servers',{
    method:'POST',redirect:'manual',headers:{
      Authorization:'Bearer '+env.TURN_KEY_API_TOKEN,'Content-Type':'application/json'
    },body:JSON.stringify({ttl:14400})
  })
  if(!response.ok)throw Error('TURN unavailable')
  const {iceServers}=await response.json()
  const turn=iceServers.find(s=>typeof s.username==='string'&&s.username&&typeof s.credential==='string'&&s.credential)
  if(!turn)throw Error('No TURN credentials')
  return {username:turn.username,credential:turn.credential}
}

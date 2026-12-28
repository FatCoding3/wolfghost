// Keep PeerJS's TURN servers available for builds without a private relay.
export function defaultIce(servers:RTCIceServer[]):RTCConfiguration{
  const iceServers=servers.map(server=>({
    ...server,urls:[server.urls].flat().filter(url=>/^turns?:/i.test(url))
  })).filter(server=>server.urls.length)
  return {iceTransportPolicy:'relay',iceServers}
}

export class RelayError extends Error {
  status:number
  constructor(status:number){
    super('Relay unavailable')
    this.status=status
  }
}

export async function privateIce(endpoint:string,password:string,signal:AbortSignal):Promise<RTCConfiguration>{
  const url=new URL(endpoint)
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('Invalid relay URL')
  const response=await fetch(url,{
    method:'POST',headers:{Authorization:'Bearer '+password},credentials:'omit',
    cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal
  })
  if(!response.ok)throw new RelayError(response.status)
  const {username,credential}=await response.json()
  if(typeof username!=='string'||!username||typeof credential!=='string'||!credential)throw Error('Invalid relay credentials')
  return {iceTransportPolicy:'relay',iceServers:[
    {username,credential,urls:[
      'turn:turn.cloudflare.com:3478?transport=udp',
      'turn:turn.cloudflare.com:443?transport=udp',
      'turns:turn.cloudflare.com:443?transport=tcp',
      'turn:turn.cloudflare.com:3478?transport=tcp',
      'turns:turn.cloudflare.com:5349?transport=tcp'
    ]}
  ]}
}

// A PeerJS ID only confirms signaling. Verify TURN before advertising a room.
export async function checkRelay(config:RTCConfiguration,signal:AbortSignal){
  signal.throwIfAborted()
  const pc=new RTCPeerConnection(config)
  try{
    await new Promise<void>((resolve,reject)=>{
      signal.addEventListener('abort',()=>reject(signal.reason),{once:true})
      pc.onicecandidate=({candidate})=>{
        if(candidate?.type==='relay')resolve()
        else if(!candidate)reject(Error('No TURN candidate'))
      }
      pc.createDataChannel('probe')
      void pc.setLocalDescription().catch(reject)
    })
  }finally{pc.close()}
}

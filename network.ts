// Manual, non-trickle ICE. No STUN, TURN or signaling service.
export class Link {
  pc=new RTCPeerConnection({iceServers:[]})
  reliable:RTCDataChannel
  motion:RTCDataChannel
  onopen=()=>{}
  onclose=()=>{}
  onmessage=(_data:unknown)=>{}
  onmotion=(_frame:Uint8Array)=>{}
  closed=false
  constructor(stream:MediaStream,remote:(s:MediaStream)=>void){
    const pc=this.pc
    this.reliable=pc.createDataChannel('room',{negotiated:true,id:0})
    this.motion=pc.createDataChannel('motion',{negotiated:true,id:2,ordered:false,maxRetransmits:0})
    this.motion.binaryType='arraybuffer'
    this.reliable.onopen=()=>this.onopen()
    this.reliable.onclose=()=>this.close()
    this.reliable.onmessage=e=>{
      if(typeof e.data!=='string'||e.data.length>8192)return
      try{this.onmessage(JSON.parse(e.data))}catch{console.warn('Ignored invalid message')}
    }
    this.motion.onmessage=e=>{
      if(e.data instanceof ArrayBuffer)this.onmotion(new Uint8Array(e.data))
    }
    pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')this.close()}
    pc.ontrack=e=>remote(new MediaStream([e.track]))
    pc.addTrack(stream.getAudioTracks()[0],stream)
  }
  send(data:unknown){
    if(this.reliable.readyState==='open')this.reliable.send(JSON.stringify(data))
  }
  fast(data:Uint8Array<ArrayBuffer>){
    if(this.motion.readyState==='open'&&this.motion.bufferedAmount<4096)this.motion.send(data)
  }
  async accept(code:string,host:boolean){
    const desc=JSON.parse(atob(code.trim()))
    if(desc.type!==(host?'answer':'offer'))throw Error('Wrong code')
    await this.pc.setRemoteDescription(desc)
  }
  async code(){
    const pc=this.pc
    await pc.setLocalDescription()
    if(pc.iceGatheringState!=='complete')await new Promise<void>(resolve=>{
      pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')resolve()}
      setTimeout(resolve,5000)
    })
    const {type,sdp}=pc.localDescription!
    const opus=sdp.match(/a=rtpmap:(\d+) opus\//i)?.[1]
    const stereo=opus?sdp.replace(new RegExp('a=fmtp:'+opus+' [^\\r\\n]+'),line=>line+';stereo=1;usedtx=1'):sdp
    return btoa(JSON.stringify({type,sdp:stereo}))
  }
  close(){
    if(this.closed)return
    this.closed=true;this.pc.close();this.onclose()
  }
}

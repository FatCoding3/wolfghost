// The game link outlives the temporary invitation socket.
export class Link {
  pc:RTCPeerConnection
  reliable:RTCDataChannel
  motion:RTCDataChannel
  onopen=()=>{}
  onclose=()=>{}
  onmessage=(_data:unknown)=>{}
  onmotion=(_frame:Uint8Array)=>{}
  closed=false
  constructor(config:RTCConfiguration,stream:MediaStream,remote:(s:MediaStream)=>void){
    const pc=this.pc=new RTCPeerConnection({...config,iceTransportPolicy:'relay'})
    this.reliable=pc.createDataChannel('room',{negotiated:true,id:0})
    this.motion=pc.createDataChannel('motion',{negotiated:true,id:2,ordered:false,maxRetransmits:0})
    this.motion.binaryType='arraybuffer'
    this.reliable.onopen=()=>{pc.onicecandidate=null;this.onopen()}
    this.reliable.onclose=()=>this.close()
    this.reliable.onmessage=e=>{
      if(typeof e.data!=='string'||e.data.length>8192)return
      try{this.onmessage(JSON.parse(e.data))}catch{console.warn('Ignored invalid message')}
    }
    this.motion.onmessage=e=>{
      if(e.data instanceof ArrayBuffer)this.onmotion(new Uint8Array(e.data))
    }
    pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed'||pc.connectionState==='disconnected')this.close()}
    pc.ontrack=e=>remote(new MediaStream([e.track]))
    pc.addTrack(stream.getAudioTracks()[0],stream)
  }
  send(data:unknown){
    if(this.reliable.readyState==='open')this.reliable.send(JSON.stringify(data))
  }
  fast(data:Uint8Array<ArrayBuffer>){
    if(this.motion.readyState==='open'&&this.motion.bufferedAmount<4096)this.motion.send(data)
  }
  private received=0
  async signal(raw:unknown,host:boolean,send:(data:unknown)=>void){
    const pc=this.pc
    if(++this.received>130)throw Error('Too many signals')
    if(this.received===1){
      const desc=raw as RTCSessionDescriptionInit
      if(desc?.type!==(host?'answer':'offer')||typeof desc.sdp!=='string'||desc.sdp.length>65536)throw Error('Invalid description')
      await pc.setRemoteDescription({type:desc.type,sdp:desc.sdp})
      if(!host)await this.negotiate(send)
    }else{
      const ice=raw as RTCIceCandidateInit
      if(typeof ice?.candidate!=='string'||ice.candidate.length>4096||!/ typ relay( |$)/.test(ice.candidate))return
      await pc.addIceCandidate(ice)
    }
  }
  async negotiate(send:(data:unknown)=>void){
    const pc=this.pc
    pc.onicecandidate=e=>{
      if(e.candidate?.type==='relay')send(e.candidate.toJSON())
    }
    await pc.setLocalDescription()
    const {type,sdp}=pc.localDescription!
    const opus=sdp.match(/a=rtpmap:(\d+) opus\//i)?.[1]
    const stereo=opus?sdp.replace(new RegExp('a=fmtp:'+opus+' [^\\r\\n]+'),line=>line+';stereo=1;usedtx=1'):sdp
    send({type,sdp:stereo})
  }
  close(){
    if(this.closed)return
    this.closed=true;this.pc.close();this.onclose()
  }
}

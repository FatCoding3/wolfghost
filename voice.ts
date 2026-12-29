import {maskOfficer,prepareOfficerVoice} from './officerVoice.ts'
import {speakerGain,validMix,type ListenerMix} from './mixer.ts'
import {roomCanHear,pendingSeat} from './waiting.ts'
import {bearing} from './controls.ts'
import {count, type View, type Match} from './match.ts'
const stride=pendingSeat+1
type Source={node:AudioNode,meter:AnalyserNode,element?:HTMLAudioElement,level:number}
export class Voice {
  context?:AudioContext
  sources=new Map<number,Source>()
  outputs=new Map<number,MediaStreamAudioDestinationNode>()
  paths=new Map<number,{gain:GainNode,pan:StereoPannerNode,stopMask?:()=>void}>()
  private mixes=new Map<number,ListenerMix>()
  private micGain?:GainNode
  private micVolume=1
  setMix(listener:number,mix:unknown){
    if(validMix(mix))this.mixes.set(listener,mix)
  }
  setMicVolume(value:number){
    this.micVolume=value
    if(this.micGain)this.micGain.gain.setTargetAtTime(value,this.micGain.context.currentTime,.01)
  }
  buses=new Map<number,DynamicsCompressorNode>()
  private quietUntil=0
  private wasNight=false
  private token?:number
  mic?:MediaStreamTrack
  push=false
  pressed=false
  muted=true
  limit=false
  self=0
  allowed=false
  samples=new Float32Array(512)
  private playback?:GainNode
  private volume=1
  setVolume(volume:number){
    this.volume=volume
    if(this.playback)this.playback.gain.setTargetAtTime(volume,this.playback.context.currentTime,.015)
  }
  unlock(){
    this.context??=new AudioContext({latencyHint:'interactive'})
    if(!this.playback){
      void prepareOfficerVoice(this.context)
      this.playback=this.context.createGain()
      this.playback.gain.value=this.volume
      this.playback.connect(this.context.destination)
    }
    void this.context.resume()
  }
  private bus(id:number){
    let compressor=this.buses.get(id)
    if(!compressor){
      compressor=this.context!.createDynamicsCompressor()
      compressor.threshold.value=-9
      compressor.knee.value=8
      compressor.ratio.value=12
      compressor.connect(id===this.self?this.playback!:this.outputs.get(id)!)
      this.buses.set(id,compressor)
    }
    return compressor
  }
  output(id:number){
    const dest=this.context!.createMediaStreamDestination()
    this.outputs.set(id,dest)
    return dest.stream
  }
  source(id:number,stream:MediaStream,remote=true){
    if(this.sources.has(id))this.removeSource(id)
    const ctx=this.context!
    // Keep the WebRTC receiver playing in Chromium. Only Web Audio is audible.
    let element
    if(remote){
      element=new Audio()
      element.muted=true; element.srcObject=stream;void element.play().catch(()=>{})
    }
    const input=ctx.createMediaStreamSource(stream),meter=ctx.createAnalyser()
    let node:AudioNode=input
    if(!remote){
      const gain=ctx.createGain()
      gain.gain.value=this.micVolume
      input.connect(gain)
      node=this.micGain=gain
    }
    meter.fftSize=512;node.connect(meter)
    this.sources.set(id,{node,meter,element,level:0})
  }
  async enable(id:number){
    this.unlock()
    const stream=await navigator.mediaDevices.getUserMedia({audio:{
      channelCount:1,noiseSuppression:true,autoGainControl:true,echoCancellation:true
    }})
    this.mic=stream.getAudioTracks()[0]
    this.mic.enabled=false
    this.source(id,stream,false)
  }
  stopMic(){
    this.pressed=false
    if(this.mic)this.removeSource(this.self)
    this.mic?.stop();this.mic=undefined;this.micGain=undefined;this.muted=true
  }
  private removePath(key:number){
    const path=this.paths.get(key)!
    this.sources.get(Math.floor(key/stride))?.node.disconnect(path.gain)
    path.stopMask?.()
    path.gain.disconnect()
    path.pan.disconnect()
    this.paths.delete(key)
  }
  removeSource(id:number){
    const src=this.sources.get(id)
    if(src?.element)src.element.srcObject=null
    for(const key of this.paths.keys())if(Math.floor(key/stride)===id)this.removePath(key)
    src?.node.disconnect();this.sources.delete(id)
  }
  // Reassign a live WebRTC link without retaining paths from its former channel.
  move(id:number,next:number){
    const source=this.sources.get(id),output=this.outputs.get(id)
    for(const key of this.paths.keys()){
      const from=Math.floor(key/stride)
      if(from!==id&&key%stride!==id)continue
      this.removePath(key)
    }
    this.buses.get(id)?.disconnect();this.buses.delete(id)
    this.mixes.delete(id)
    if(id<count)for(const mix of this.mixes.values())mix.players[id]=100
    this.sources.delete(id);this.outputs.delete(id)
    if(source)this.sources.set(next,source)
    if(output)this.outputs.set(next,output)
  }
  remove(id:number){
    this.removeSource(id)
    this.mixes.delete(id)
    if(id<count)for(const mix of this.mixes.values())mix.players[id]=100
    this.outputs.get(id)?.stream.getTracks().forEach(t=>t.stop())
    this.outputs.delete(id)
    this.buses.get(id)?.disconnect();this.buses.delete(id)
    for(const key of this.paths.keys())if(key%stride===id)this.removePath(key)
  }
  gate(view:Pick<View,'id'|'allowed'|'token'|'isNight'>){
    if(!view.allowed)this.pressed=false
    // Each night step has its own token, even for players who stay in the
    // same channel. Pause routing while audio from the old channel drains.
    if(this.token!==undefined&&this.token!==view.token){
      const pause=this.wasNight||view.isNight?1000:650
      this.quietUntil=Math.max(this.quietUntil,performance.now()+pause)
    }
    this.wasNight=view.isNight
    this.token=view.token
    this.self=view.id;this.allowed=view.allowed
    if(this.mic)this.mic.enabled=this.allowed&&(this.push?this.pressed:!this.muted)
  }
  // A guest sends only their mic. The host builds a separate mix for each listener.
  update(match:Match|null,yaws:number[]){
    const ctx=this.context
    if(!ctx)return []
    const active:number[]=[]
    if(performance.now()<this.quietUntil){
      for(const key of this.paths.keys())this.removePath(key)
      for(const src of this.sources.values())src.level=0
      return active
    }
    for(const [i,src] of this.sources){
      src.meter.getFloatTimeDomainData(this.samples)
      let power=0
      for(const v of this.samples)power+=v*v
      src.level=Math.max(Math.sqrt(power/this.samples.length),src.level*.65)
      if(src.level>.018&&(!match||i>=count||match.allowed(i)))active.push(i)
    }
    if(match&&this.limit)active.sort((a,b)=>this.sources.get(b)!.level-this.sources.get(a)!.level)
    const paths=new Set<number>()
    // Guests receive one pre-mixed stream. Only the host applies listener preferences.
    for(const j of [this.self,...this.outputs.keys()]){
      const mix=match?this.mixes.get(j):undefined
      let mixed=0
      // Keep the pitch history through pauses. Each interrogation has only one other speaker.
      const interrogation=match&&j<count&&match.channel(j)==='Interrogation'
      const candidates=match&&this.limit&&!interrogation?active:this.sources.keys()
      for(const i of candidates){
        if(i===j||match&&!roomCanHear(match,j,i))continue
        const level=match&&i<count&&j<count?speakerGain(mix,i,match.alive[i],match.alive[j]):1
        if(!level)continue
        const key=i*stride+j
        paths.add(key)
        let path=this.paths.get(key)
        const masked=!!match&&i<count&&j<count&&match.masksVoice(i,j)
        if(path&&!!path.stopMask!==masked){
          this.removePath(key)
          path=undefined
        }
        if(!path){
          const gain=ctx.createGain(),pan=ctx.createStereoPanner()
          gain.gain.value=level
          this.sources.get(i)!.node.connect(gain)
          const stopMask=masked?maskOfficer(gain,pan):undefined
          if(!masked)gain.connect(pan)
          pan.connect(this.bus(j))
          path={gain,pan,stopMask}
          this.paths.set(key,path)
        }else if(path.gain.gain.value!==level){
          path.gain.gain.setTargetAtTime(level,ctx.currentTime,.015)
        }
        if(match){
          const pan=i<count&&j<count&&match.seesMotion(j,i) ? .7*Math.sin(bearing(j,i,match.roster)-(yaws[j]||0)) : 0
          path.pan.pan.setTargetAtTime(pan,ctx.currentTime,.04)
          if(this.limit&&++mixed===4)break
        }
      }
    }
    for(const key of this.paths.keys())if(!paths.has(key))this.removePath(key)
    return active
  }
}

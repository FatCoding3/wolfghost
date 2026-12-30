import {maskOfficer,prepareOfficerVoice} from './officerVoice.ts'
import {voiceGroups,voiceGroup,type Volumes} from './mixer.ts'
import {roomCanHear,pendingSeat} from './waiting.ts'
import {bearing} from './controls.ts'
import {count, type View, type Match} from './match.ts'
const stride=pendingSeat+1
type Source={node:GainNode,meter:AnalyserNode,element?:HTMLAudioElement,level:number}
export class Voice {
  context?:AudioContext
  sources=new Map<number,Source>()
  outputs=new Map<number,MediaStreamAudioDestinationNode[]>()
  paths=new Map<number,{group:number,input:AudioNode,pan:StereoPannerNode,stopMask?:()=>void}>()
  private playerLevels:number[]=[]
  private micGain?:GainNode
  private micVolume=1
  // Adjust each incoming microphone once, before metering and routing to listeners.
  setPlayerLevels(levels:number[]){
    this.playerLevels=levels
    for(const [id,src] of this.sources){
      if(!src.element)continue
      const level=(levels[id]??100)/100
      if(level===0)src.node.gain.setValueAtTime(0,src.node.context.currentTime)
      else src.node.gain.setTargetAtTime(level,src.node.context.currentTime,.015)
    }
  }
  setMicVolume(value:number){
    this.micVolume=value
    if(this.micGain)this.micGain.gain.setTargetAtTime(value,this.micGain.context.currentTime,.01)
  }
  private groupVolumes=voiceGroups.map(()=>1)
  private groupGains:GainNode[]=[]
  private received=new Map<number,{node:AudioNode,element:HTMLAudioElement}>()
  setGroupVolumes(prefs:Volumes){
    this.groupVolumes=voiceGroups.map(key=>prefs[key]/100)
    this.groupGains.forEach((gain,i)=>gain.gain.setTargetAtTime(this.groupVolumes[i],gain.context.currentTime,.015))
  }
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
      const limiter=this.compressor(this.playback)
      this.groupGains=this.groupVolumes.map(level=>{
        const gain=this.context!.createGain()
        gain.gain.value=level
        gain.connect(limiter)
        return gain
      })
    }
    void this.context.resume()
  }
  private compressor(output:AudioNode){
    const compressor=this.context!.createDynamicsCompressor()
    compressor.threshold.value=-9
    compressor.knee.value=8
    compressor.ratio.value=12
    compressor.connect(output)
    return compressor
  }
  private buses=new Map<number,DynamicsCompressorNode[]>()
  private bus(id:number,group:number){
    if(id===this.self)return this.groupGains[group]
    let buses=this.buses.get(id)
    if(!buses)this.buses.set(id,buses=[])
    return buses[group]??=this.compressor(this.outputs.get(id)![group])
  }
  output(id:number){
    // Guests send a single microphone. Hosts offer one track per group.
    const outputs=Array.from({length:id===0?1:voiceGroups.length},()=>this.context!.createMediaStreamDestination())
    this.outputs.set(id,outputs)
    return outputs.map(output=>output.stream)
  }
  private receiver(stream:MediaStream){
    // Keep WebRTC receiving in Chromium. Only Web Audio is audible.
    const element=new Audio()
    element.muted=true; element.srcObject=stream;void element.play().catch(()=>{})
    return element
  }
  // Received groups only connect to local playback, never to the outgoing microphone.
  receiveGroup(group:number,stream:MediaStream){
    const target=this.groupGains[group]
    if(!target)return
    const old=this.received.get(group)
    if(old){old.node.disconnect();old.element.srcObject=null}
    const node=this.context!.createMediaStreamSource(stream)
    node.connect(target)
    this.received.set(group,{node,element:this.receiver(stream)})
  }
  source(id:number,stream:MediaStream,remote=true){
    if(this.sources.has(id))this.removeSource(id)
    const ctx=this.context!
    const element=remote?this.receiver(stream):undefined
    const input=ctx.createMediaStreamSource(stream),meter=ctx.createAnalyser()
    const node=ctx.createGain()
    node.gain.value=remote?(this.playerLevels[id]??100)/100:this.micVolume
    if(!remote)this.micGain=node
    input.connect(node)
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
    this.sources.get(Math.floor(key/stride))?.node.disconnect(path.input)
    path.stopMask?.()
    if(path.stopMask)path.input.disconnect()
    path.pan.disconnect()
    this.paths.delete(key)
  }
  removeSource(id:number){
    const src=this.sources.get(id)
    if(src?.element)src.element.srcObject=null
    for(const key of this.paths.keys())if(Math.floor(key/stride)===id)this.removePath(key)
    src?.node.disconnect();this.sources.delete(id)
  }
  private resetRouting(id:number){
    for(const key of this.paths.keys()){
      if(Math.floor(key/stride)===id||key%stride===id)this.removePath(key)
    }
    this.buses.get(id)?.forEach(bus=>bus.disconnect())
    this.buses.delete(id)
  }
  // Reassign a live WebRTC link without retaining paths from its former channel.
  move(id:number,next:number){
    const source=this.sources.get(id),output=this.outputs.get(id)
    this.resetRouting(id)
    this.sources.delete(id);this.outputs.delete(id)
    if(source){
      source.node.gain.value=(this.playerLevels[next]??100)/100
      this.sources.set(next,source)
    }
    if(output)this.outputs.set(next,output)
  }
  remove(id:number){
    this.resetRouting(id)
    this.removeSource(id)
    if(id===0){
      for(const {node,element} of this.received.values()){node.disconnect();element.srcObject=null}
      this.received.clear()
    }
    this.outputs.get(id)?.forEach(output=>output.stream.getTracks().forEach(t=>t.stop()))
    this.outputs.delete(id)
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
    const listeners=match?[this.self,...this.outputs.keys()]:this.outputs.keys()
    for(const j of listeners){
      let mixed=0
      // Keep the pitch history through pauses. Each interrogation has only one other speaker.
      const interrogation=match&&j<count&&match.channel(j)==='Interrogation'
      const candidates=match&&this.limit&&!interrogation?active:this.sources.keys()
      for(const i of candidates){
        if(i===j||match&&!roomCanHear(match,j,i))continue
        const group=match?voiceGroup(i,match.alive[i]):0
        if(match&&this.playerLevels[i]===0)continue
        const key=i*stride+j
        paths.add(key)
        let path=this.paths.get(key)
        const masked=!!match&&i<count&&match.masksVoice(i,j)
        if(path&&(path.group!==group||!!path.stopMask!==masked)){
          this.removePath(key)
          path=undefined
        }
        if(!path){
          const pan=ctx.createStereoPanner()
          const input=masked?ctx.createGain():pan
          this.sources.get(i)!.node.connect(input)
          const stopMask=masked?maskOfficer(input,pan):undefined
          pan.connect(this.bus(j,group))
          path={group,input,pan,stopMask}
          this.paths.set(key,path)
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

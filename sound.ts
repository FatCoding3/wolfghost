import type {Volumes} from './mixer'
import type {Phase} from './match'

// Local sounds only. None of these nodes feed a WebRTC destination.
export function soundscape(ctx:AudioContext,prefs:Volumes){
  const master=ctx.createGain()
  master.connect(ctx.destination)
  function bus(){
    const node=ctx.createGain()
    node.connect(master)
    return node
  }
  const music=bus(),ambience=bus(),effects=bus(),interfaceVolume=bus()
  const channels={master,music,ambience,effects,interfaceVolume}
  function configure(levels:Volumes,initial=false){
    for(const name of Object.keys(channels) as (keyof typeof channels)[]){
      const gain=channels[name].gain
      if(initial)gain.value=levels[name]/100
      else gain.setTargetAtTime(levels[name]/100,ctx.currentTime,.015)
    }
  }
  configure(prefs,true)
  function note(output:GainNode,hz:number,offset:number,duration:number,peak:number,attack=.01,endHz=hz){
    const start=ctx.currentTime+offset
    const oscillator=ctx.createOscillator(),envelope=ctx.createGain()
    oscillator.frequency.setValueAtTime(hz,start)
    oscillator.frequency.exponentialRampToValueAtTime(endHz,start+duration)
    envelope.gain.setValueAtTime(0,start)
    envelope.gain.linearRampToValueAtTime(peak,start+attack)
    envelope.gain.exponentialRampToValueAtTime(.00001,start+duration)
    oscillator.connect(envelope).connect(output)
    oscillator.start(start)
    oscillator.stop(start+duration)
  }
  // Filtered wind and short fireplace crackles share a seamless noise bed.
  const buffer=ctx.createBuffer(1,ctx.sampleRate*6,ctx.sampleRate)
  const samples=buffer.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  const wind=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
  const breeze=ctx.createOscillator(),depth=ctx.createGain(),air=ctx.createGain()
  wind.buffer=buffer;wind.loop=true
  filter.type='lowpass';filter.frequency.value=420
  breeze.frequency.value=.09;depth.gain.value=165
  breeze.connect(depth).connect(filter.frequency)
  air.gain.value=.19
  wind.connect(filter).connect(air).connect(ambience)
  const fire=ctx.createGain()
  fire.gain.value=0
  wind.connect(fire).connect(ambience)
  breeze.start();wind.start()

  let night=false,bar=0
  const chords=[[146.83,220,349.23,440],[116.54,174.61,293.66,392],[130.81,196,329.63,440],[110,164.81,293.66,329.63]]
  function playBar(){
    if(ctx.state!=='running')return
    const chord=chords[bar++%chords.length]
    for(const [i,freq] of chord.entries()){
      note(music,freq,i*.81,i<2?6.8:3.4,i<2?.085:.055,i<2?.75:.03)
    }
    note(music,chord[2],3.24,2.8,.04,.05)
    for(let i=0;i<13;i++){
      const start=ctx.currentTime+(i+Math.random()*.7)*4.8/13
      fire.gain.setValueAtTime(0,start)
      fire.gain.linearRampToValueAtTime(.01+Math.random()*.035,start+.002)
      fire.gain.exponentialRampToValueAtTime(.00001,start+.025+Math.random()*.06)
    }
    if(night){
      for(let i=0;i<4;i++)note(ambience,3250,1.4+i*.14,.1,.009,.02,3540)
    }else if(bar%2)note(ambience,1860,2.1,.42,.012,.05,2670)
  }
  if(ctx.state==='running')playBar()
  else ctx.addEventListener('statechange',playBar,{once:true})
  const timer=window.setInterval(playBar,4800)
  function transition(phase:Phase){
    if(phase==='Hunter shot')return
    night=phase==='Night'
    const tones=night?[294,196,147]:phase==='Wolves win'?[220,174,110]:phase==='Village wins'?[294,370,440,587]:[294,440]
    tones.forEach((hz,i)=>note(effects,hz,i*.16,1.3,.14))
  }
  return {
    configure,transition,
    click:()=>note(interfaceVolume,850,0,.085,.08,.004,440),
    confirm:()=>note(effects,440,0,.26,.1,.01,660),
    dispose(){window.clearInterval(timer);wind.stop();breeze.stop();master.disconnect()}
  }
}

import lobbyMusic from './dark-forest.mp3'
import dayMusic from './creepy-piano-1.mp3'
import nightMusic from './creepy-piano-2.mp3'
import roosterUrl from './rooster-cry.mp3?url&inline'
import flipUrl from './card-flip.mp3?url&inline'
import nightHowlUrl from './night-howl.mp3?url&inline'
import type {Volumes} from './mixer'
import type {View} from './match'

type SoundState=Pick<View,'phase'|'isNight'>

// Local sounds only. None of these nodes feed a WebRTC destination.
export function soundscape(ctx:AudioContext,prefs:Volumes,initial:SoundState){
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
  // Separate media elements keep each piano's playhead while the other plays.
  const fadeSeconds=2
  function createTrack(url:string){
    const audio=new Audio(url)
    audio.loop=true
    const source=ctx.createMediaElementSource(audio)
    const level=ctx.createGain()
    level.gain.value=0
    source.connect(level).connect(music)
    return {audio,source,level,restart:false}
  }
  const lobby=createTrack(lobbyMusic),day=createTrack(dayMusic),nightTrack=createTrack(nightMusic)
  const tracks=[lobby,day,nightTrack]
  function selectTrack({phase,isNight}:SoundState){
    return phase==='Lobby'?lobby:isNight?nightTrack:day
  }
  let selected=selectTrack(initial)
  let active=selected
  let pauseTimer:number|undefined
  let disposed=false
  selected.level.gain.value=1
  function crossfade(){
    if(disposed||active===selected)return
    active=selected
    window.clearTimeout(pauseTimer)
    const now=ctx.currentTime
    for(const track of tracks){
      const gain=track.level.gain
      // A quick second transition starts at the current mix, without a jump.
      const value=gain.value
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(value,now)
      gain.linearRampToValueAtTime(track===active?1:0,now+fadeSeconds)
    }
    pauseTimer=window.setTimeout(()=>{
      for(const track of tracks){
        if(track===active||track===selected)continue
        track.audio.pause()
      }
    },fadeSeconds*1000)
  }
  function playTrack(track:typeof selected){
    // Wait for actual playback before fading the old track out.
    void track.audio.play().then(()=>{
      if(disposed)return
      if(track===selected)crossfade()
      else if(track!==active&&track.level.gain.value===0)track.audio.pause()
    }).catch(()=>{/* Retry on the next user gesture. */})
  }
  function setMusic(state:SoundState){
    const next=selectTrack(state)
    if(selected===next)return
    if(next===lobby)day.restart=nightTrack.restart=true
    if(selected===lobby)lobby.restart=true
    if(next.restart){
      next.audio.currentTime=0
      next.restart=false
    }
    selected=next
    playTrack(next)
  }
  function resumeMusic(){
    if(selected.audio.paused)playTrack(selected)
  }
  // Unlock all three elements during the first gesture on mobile.
  for(const track of tracks)playTrack(track)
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

  // Short cues are embedded for offline play and decoded once per session.
  function loadCue(url:string){
    return fetch(url)
      .then(response=>response.arrayBuffer())
      .then(data=>ctx.decodeAudioData(data))
      .catch(()=>null)
  }
  const howl=loadCue(nightHowlUrl),rooster=loadCue(roosterUrl),flip=loadCue(flipUrl)
  // Trim the lead-in of each take so the paper rustle starts with the turn.
  const flipOffsets=[.14,2.04,3.84]
  let revealing=initial.phase==='Reveal'
  let night=initial.isNight,bar=0
  let cue:AudioBufferSourceNode|undefined
  function stopCue(){
    if(cue?.buffer)cue.stop()
    cue=undefined
  }
  function playCue(clip:Promise<AudioBuffer|null>,delay=0,offset=0,duration?:number){
    stopCue()
    const source=ctx.createBufferSource()
    const start=ctx.currentTime+delay
    cue=source
    void clip.then(buffer=>{
      if(!buffer||cue!==source)return
      source.buffer=buffer
      source.connect(effects)
      source.start(Math.max(start,ctx.currentTime),offset,duration)
    })
  }
  function playAmbience(){
    if(ctx.state!=='running')return
    bar++
    if(night){
      for(let i=0;i<4;i++)note(ambience,3250,1.4+i*.14,.1,.009,.02,3540)
    }else if(bar%2)note(ambience,1860,2.1,.42,.012,.05,2670)
  }
  if(ctx.state==='running')playAmbience()
  else ctx.addEventListener('statechange',playAmbience,{once:true})
  const timer=window.setInterval(playAmbience,4800)
  function transition(state:SoundState,announce=true){
    setMusic(state)
    const {phase}=state
    const wasRevealing=revealing
    revealing=phase==='Reveal'
    const wasNight=night
    night=state.isNight
    if(!announce){
      stopCue()
      return
    }
    if(phase==='Hunter shot')return
    if(phase==='Night'){
      // Pairing, Lovers and Hunt can all occur during the same night.
      if(!wasNight)playCue(howl)
      return
    }
    if(phase==='Discussion'&&wasNight){
      playCue(rooster)
      return
    }
    if(phase==='Reveal'){
      if(wasRevealing)return
      const offset=flipOffsets[Math.floor(Math.random()*flipOffsets.length)]
      // RoleReveal starts turning the card at 32% of its 1.25s animation.
      playCue(flip,window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:.4,offset,1)
      return
    }
    stopCue()
    const tones=phase==='Wolves win'?[220,174,110]:phase==='Village wins'?[294,370,440,587]:[294,440]
    tones.forEach((hz,i)=>note(effects,hz,i*.16,1.3,.14))
  }
  return {
    configure,transition,resumeMusic,
    click:()=>note(interfaceVolume,850,0,.085,.08,.004,440),
    confirm:()=>note(effects,440,0,.26,.1,.01,660),
    dispose(){
      disposed=true
      window.clearTimeout(pauseTimer)
      for(const {audio,source,level} of tracks){
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
        source.disconnect()
        level.disconnect()
      }
      stopCue()
      window.clearInterval(timer)
      ctx.removeEventListener('statechange',playAmbience)
      master.disconnect()
    }
  }
}

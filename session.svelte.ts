import type {Profile} from './profiles'
import {defaultDurations,setupError,type Setup} from './deck'
import {Match,count,seats,openRoom,type View} from './match'
import {normalPeriod,fastestPeriod,type Gesture} from './controls'
import {posePacket,roomPacket,readMotion} from './poses'
import {createScene} from './scene'
import {soundscape} from './sound'
import {Voice} from './voice'
import {loadSettings,saveSettings} from './settings'
import {Link} from './network'
import {translate,type TextKey} from './i18n'


type Panel='dayAction'|'profile'|'confirm'|'heal'|'ballot'|'deck'|'setup'|'settings'|'help'|'connect'|'room'|'disconnected'|null
type Step='input'|'preparing'|'output'|'connecting'|'failed'
type Signal={kind:Gesture,period:number}
type Input={dayAction?:number,profile?:Profile,skip?:boolean,heal?:boolean,mix?:unknown,point?:number,vote?:number,chat?:string,token:number,signal?:Signal}

let game=new Match()
const voice=new Voice(),peers=new Map<number,Link>()
let guest:Link|undefined,pending:Link|undefined
let sounds:ReturnType<typeof soundscape>|undefined
let scene:ReturnType<typeof createScene>
let deadline=0
const speechLevels=new Uint8Array(count)
const yaws=seats.map(()=>0),pitches=[...yaws]
const humans=()=>[0,...peers.keys()]

// Only UI snapshots are reactive. The render loop, audio graph and peer links
// retain their own mutable data, including high-frequency pose updates.
class Interface {
  settings=$state(loadSettings())
  playerVolumes=$state(seats.map(()=>100))
  playerMuted=$state(seats.map(()=>false))
  saved=$state(true)
  menu=$state(true)
  view=$state.raw<View>(game.view(0,[0],false))
  hosting=$state(false)
  settingsTab=$state<'General'|'Sound'|'Player volumes'>('General')
  panel=$state<Panel>(null)
  locked=$state(false)
  target=$state(-1)
  confirmTarget=$state(-1)
  gesture=$state<Signal|null>(null)
  seconds=$state(0)
  messages=$state.raw<string[]>([])
  chatOpen=$state(false)
  unread=$state(0)
  mic=$state({enabled:false,connected:false,limit:false,busy:false})
  error=$state<TextKey|''>('')
  step=$state<Step>('input')
  code=$state('')
  fatal=$state(false)
}
export const ui=new Interface()
export function t(key:TextKey,name?:string){
  return translate(ui.settings.language,key,name)
}
export function applySettings(){
  const prefs=$state.snapshot(ui.settings)
  document.documentElement.lang=prefs.language
  document.title=prefs.language==='vi'?'Wolfghost · Ma sói bên đống lửa':'Wolfghost · The Hollow'
  ui.saved=saveSettings(prefs)
  if(prefs.pushToTalk!==voice.push){
    voice.push=prefs.pushToTalk
    voice.muted=true
    press(false)
  }
  voice.setVolume(prefs.master*prefs.volume/10000)
  voice.setMicVolume(prefs.micVolume/100)
  sounds?.configure(prefs)
  scene?.configure(prefs)
}
export function applyMix(){
  const mix={
    living:ui.settings.livingVolume,ghosts:ui.settings.ghostVolume,
    players:ui.playerVolumes.map((level,i)=>ui.playerMuted[i]?0:level)
  }
  if(guest)guest.send({mix})
  else voice.setMix(0,mix)
}
function enableSounds(){
  if(!window.AudioContext)return
  try{
    if(voice.context?.state!=='running')voice.unlock()
    sounds??=soundscape(voice.context!,ui.settings)
  }catch{/* Audio can be unavailable on restricted devices. */}
}
function buttonSound(e:MouseEvent){
  if(e.target instanceof Element&&e.target.closest('button'))sounds?.click()
}
export function closePanel(){
  const link=pending
  pending=undefined
  link?.close()
  ui.panel=null;ui.confirmTarget=-1;ui.code='';ui.error=''
  press(false)
}
export function show(panel:Panel){
  if(voice.pressed)press(false)
  ui.chatOpen=false
  if(panel==='settings')ui.settingsTab='General'
  ui.error='';ui.panel=panel
}
export function start(lobby=false){
  if(guest||pending||!openRoom(ui.view.phase))return
  closePanel()
  if(ui.menu||game.phase!=='Lobby'){
    if(ui.menu&&lobby){voice.unlock();ui.hosting=true}
    const setup=ui.menu
      ? {durations:{...defaultDurations},bots:lobby?0:4,custom:null}
      : game.setup
    const previous=game
    game=new Match()
    game.configure(humans(),setup)
    if(!ui.menu){
      game.names=[...previous.names]
      game.looks=[...previous.looks]
      for(const id of previous.roster){
        if(!previous.bots.includes(id)&&!game.roster.includes(id))game.resetProfile(id)
      }
    }
  }else if(!game.start())return
  publish()
}
export function saveProfile(profile:Profile){
  if(ui.view.phase!=='Lobby')return
  submit({profile,token:ui.view.token})
}
export function saveSetup(setup:Setup){
  const ids=humans()
  if(guest||game.phase!=='Lobby'||setupError(setup,ids.length))return
  game.configure(ids,setup)
  closePanel()
  publish()
}
function publish(){
  const ids=humans()
  receive(game.view(0,ids,ui.hosting))
  for(const [id,link] of peers)link.send({view:game.view(id,ids,true)})
}
function receive(view:View){
  const old=ui.view
  if(ui.menu||view.token!==old.token)sounds?.transition(view.phase)
  else if((old.choice==null&&view.choice!=null)||view.couple.length>old.couple.length)sounds?.confirm()
  for(const id of old.humans)if(!view.humans.includes(id)){
    ui.playerVolumes[id]=100
    ui.playerMuted[id]=false
  }
  const moved=old.roster.join()!==view.roster.join()
  if(ui.menu||moved||view.token!==old.token||view.phase!==old.phase){
    if(ui.menu||view.phase!==old.phase&&(view.phase==='Lobby'||old.phase==='Lobby')){
      ui.messages=[];ui.unread=0;ui.chatOpen=false
    }
    if(ui.menu||moved||view.phase==='Night'||old.phase==='Night'||old.id!==view.id){
      ui.gesture=null;scene.reset(view);yaws.fill(0);pitches.fill(0)
    }
    if(old.phase==='Lobby'&&view.phase!=='Lobby'&&ui.panel)closePanel()
    speechLevels.fill(0)
  }
  if(old.channel!==view.channel)ui.chatOpen=false
  if(ui.panel==='confirm'&&(old.token!==view.token||view.choice!=null||!view.targets.includes(ui.confirmTarget)))closePanel()
  if(ui.panel==='dayAction'&&(old.token!==view.token||!view.dayTargets.includes(ui.confirmTarget)))closePanel()
  if(ui.panel==='heal'&&(old.token!==view.token||!view.potions?.askHeal))closePanel()
  if(ui.panel==='ballot'&&(old.token!==view.token||view.choice!=null||!view.targets.includes(view.accused)))closePanel()
  scene.customize(view)
  ui.view=view;ui.menu=false
  deadline=view.remaining?Date.now()+view.remaining:0
  ui.seconds=Math.ceil(view.remaining/1000)
  voice.gate(view);voice.update(guest?null:game,yaws);syncMic()
}
let gestureTimer:number
export function arrows(key:string){
  const view=ui.view
  const ballotAim=ui.panel==='ballot'&&view.dayTargets.length&&(key==='ArrowLeft'||key==='ArrowRight')
  if(ui.menu||ui.fatal||(ui.panel&&!ballotAim))return
  if(key==='ArrowLeft'||key==='ArrowRight'){
    scene.step(view,key==='ArrowLeft'?-1:1)
    return
  }
  if(!view.alive[view.id]&&view.phase!=='Night')return
  const kind:Gesture=key==='ArrowUp'?'nod':'shake'
  const period=scene.gesture(view.id,kind)
  const signal={kind,period}
  ui.gesture=signal
  clearTimeout(gestureTimer)
  gestureTimer=window.setTimeout(()=>ui.gesture=null,Math.max(450,period))
  if(view.online&&view.channel!=='Silent')submit({token:view.token,signal})
}
function validSignal(signal?:Signal):signal is Signal{
  return !!signal&&(signal.kind==='nod'||signal.kind==='shake')&&
    Number.isFinite(signal.period)&&signal.period>=fastestPeriod&&signal.period<=normalPeriod
}
export function aimDayAction(){
  if(ui.menu||(ui.panel&&ui.panel!=='ballot')||!ui.seconds||!ui.view.dayTargets.includes(ui.target))return
  ui.confirmTarget=ui.target
  show('dayAction')
}
export function useDayAction(){
  const target=ui.confirmTarget
  const view=ui.view
  if(ui.panel!=='dayAction'||!view.dayTargets.includes(target)||!ui.seconds)return
  closePanel()
  submit({dayAction:target,token:view.token})
}
export function decideHeal(save:boolean){
  if(ui.panel!=='heal'||!ui.view.potions?.askHeal||!ui.seconds)return
  submit({heal:save,token:ui.view.token})
}
export function toggleSkip(){
  const view=ui.view
  if(!ui.menu&&view.canSkip&&ui.seconds>0)submit({skip:!view.skipping,token:view.token})
}
export function point(target:number){
  if(ui.menu||ui.panel)return
  submit({point:target,token:ui.view.token})
}
export function actionLabel(target:number){
  const s=ui.view
  return t(s.phase==='Nomination'?'Nominate {name}':s.nightStep==='Pairing'?'Pair {name}':
    s.phase==='Hunter shot'?'Shoot {name}':s.role==='Enchanter'?'Silence {name}':s.role==='Missionary'?'Recruit {name}':
    s.role==='Officer'?'Execute {name}':s.role==='Medium'?'Revive {name}':
    s.role==='Serial Killer'?'Kill {name}':s.role==='Witch'?'Poison {name}':s.role==='Seer'?'Inspect {name}':s.role==='Guardian'?'Protect {name}':'Hunt {name}',s.names[target])
}
export function choose(value:number){
  const view=ui.view
  if(ui.menu||view.choice!=null||!ui.seconds)return
  if(view.phase==='Voting'){
    if(ui.panel!=='ballot'||!view.targets.includes(view.accused))return
  }else if(ui.panel!=='confirm'||value!==ui.confirmTarget||!view.targets.includes(value))return
  closePanel()
  submit({vote:value,token:view.token})
}
export function chat(text:string){
  if(text.trim())submit({chat:text.trim(),token:ui.view.token})
}
function addLine(line:string){
  ui.messages=[...ui.messages.slice(-79),line]
  if(!ui.chatOpen)ui.unread++
}
function submit(data:Input){guest?guest.send(data):handle(0,data)}
function publishAction(actor:number,token:number){
  if(game.token!==token){publish();return}
  const ids=humans()
  if(game.seesMotion(0,actor))receive(game.view(0,ids,ui.hosting))
  for(const [id,peer] of peers)if(game.seesMotion(id,actor))peer.send({view:game.view(id,ids,true)})
}
function handle(i:number,data:Input){
  if(data.mix!==undefined){voice.setMix(i,data.mix);return}
  if(data.token!==game.token)return
  if(data.profile!==undefined){
    const ok=game.setProfile(i,data.profile)
    if(ok)publish()
    if(i===0){
      if(ok)closePanel()
      else ui.error='Name already in use'
    }else peers.get(i)?.send({profileSaved:ok})
    return
  }
  if(data.dayAction!==undefined){
    if(game.roles[i]==='Officer'){
      if(game.scheduleDetention(i,data.dayAction,data.token)){
        const view=game.view(i,humans(),ui.hosting)
        if(i===0)receive(view)
        else peers.get(i)?.send({view})
      }
    }else if(game.throwWater(i,data.dayAction,data.token,humans()))publish()
    return
  }
  if(data.heal!==undefined){
    if(game.decideHeal(i,data.heal,data.token,humans()))publishAction(i,data.token)
    return
  }
  if(data.skip!==undefined){
    if(game.setSkip(i,data.skip,data.token,humans()))publishAction(i,data.token)
    return
  }
  if(validSignal(data.signal)&&(game.alive[i]||game.phase==='Night')){
    const {kind,period}=data.signal
    if(i!==0&&game.seesMotion(0,i))scene.gesture(i,kind,period)
    for(const [id,peer] of peers)if(id!==i&&game.seesMotion(id,i))peer.send({id,token:game.token,signal:{kind,period}})
  }else if(data.point!=null?game.point(i,data.point,data.token):data.vote!=null&&game.choose(i,data.vote,data.token,humans())){
    publishAction(i,data.token)
  }else if(typeof data.chat==='string'&&game.allowed(i)){
    const channel=game.channel(i)
    const line='['+channel+'] '+game.names[i]+': '+data.chat.slice(0,200)
    if(game.sameChannel(0,i))addLine(line)
    for(const [id,peer] of peers)if(game.sameChannel(id,i))peer.send({line})
  }
}
function syncMic(){
  ui.mic.enabled=!!voice.mic?.enabled
  ui.mic.connected=!!voice.mic
}
export function press(down:boolean){
  if(down&&(!voice.push||!ui.view.online||!ui.view.allowed||ui.panel))return
  voice.pressed=down
  if(down&&!voice.mic)void toggleMic()
  voice.gate(ui.view);syncMic()
}
export function limit(enabled:boolean){
  voice.limit=ui.mic.limit=enabled
}
export function disconnectMic(){
  voice.stopMic();syncMic()
}
export async function toggleMic(){
  if(!ui.view.online||ui.mic.busy)return
  if(!ui.view.allowed){show('settings');ui.settingsTab='Sound';return}
  ui.mic.busy=true;ui.error=''
  try{
    if(!voice.mic){
      const id=ui.view.id
      voice.muted=voice.push
      await voice.enable(id)
      if(id!==ui.view.id||!ui.view.online){voice.removeSource(id);voice.stopMic();return}
    }else if(!voice.push)voice.muted=!voice.muted
    voice.gate(ui.view);syncMic()
  }catch{
    press(false)
    show('settings');ui.settingsTab='Sound'
    ui.error='Microphone unavailable. Check browser permission and use HTTPS or localhost. You can still listen and type.'
  }finally{ui.mic.busy=false}
}

export function connect(){
  if(pending||guest||(!ui.menu&&(!ui.hosting||game.phase!=='Lobby')))return
  const host=ui.hosting
  if(host&&game.roster.length>=count)return
  const id=host?seats.find(i=>!game.roster.includes(i)):0
  if(id===undefined)return
  show('connect')
  ui.code='';ui.step='input'
  let link:Link
  try{
    voice.unlock()
    link=new Link(voice.output(id),s=>voice.source(id,s))
  }catch{
    voice.remove(id);ui.step='failed';ui.error='This browser could not open WebRTC audio.'
    return
  }
  pending=link
  link.onopen=()=>{
    if(link!==pending)return link.close()
    if(host){
      if(game.phase!=='Lobby'||game.roster.includes(id)||game.roster.length>=count)return link.close()
      peers.set(id,link);game.configure(humans(),game.setup);pending=undefined;closePanel();publish()
    }else ui.step='connecting'
  }
  link.onmessage=raw=>{
    const data=raw as {profileSaved?:boolean,view?:View,line?:string,id:number,token:number,signal?:Signal}
    if(host){if(peers.get(id)===link)handle(id,raw as Input)}
    else if(data.view){
      if(pending===link){guest=link;pending=undefined;closePanel();applyMix()}
      if(guest===link)receive(data.view)
    }else if(guest===link&&ui.panel==='profile'&&typeof data.profileSaved==='boolean'){
      if(data.profileSaved)closePanel()
      else ui.error='Name already in use'
    }else if(guest===link&&typeof data.line==='string')addLine(data.line)
    else if(guest===link&&validSignal(data.signal)&&ui.view.token===data.token&&
      ui.view.humans.includes(data.id)&&ui.view.visibleMotion.includes(data.id)){
      scene.gesture(data.id,data.signal.kind,data.signal.period)
    }
  }
  link.onmotion=packet=>{
    if(host){
      if(peers.get(id)!==link||game.channel(id)==='Silent'||(!game.alive[id]&&game.phase!=='Night'))return
      const pose=readMotion(packet,game.token,2)
      if(pose)decode(pose,id,0)
    }else if(guest===link){
      const frame=readMotion(packet,ui.view.token,count*3)
      if(!frame)return
      speechLevels.fill(0)
      for(const i of ui.view.humans){
        if(!ui.view.visibleMotion.includes(i))continue
        if(i!==ui.view.id)decode(frame,i,i*3)
        speechLevels[i]=frame[i*3+2]
      }
    }
  }
  link.onclose=()=>{
    voice.remove(id)
    if(host&&peers.get(id)===link){
      peers.delete(id);game.disconnect(id,humans());publish()
    }else if(guest===link){
      guest=undefined;disconnectMic();voice.remove(ui.view.id)
      ui.playerVolumes.fill(100);ui.playerMuted.fill(false);applyMix()
      game=new Match();ui.view=game.view(0,[0],false)
      ui.menu=true;scene.reset();scene.customize();show('disconnected')
    }else if(pending===link){
      pending=undefined;ui.step='failed'
      ui.error='Connection closed. Try a new invitation on the same local network.'
    }
  }
  if(host)void output(link)
}
async function output(link:Link){
  ui.step='preparing'
  try{
    const code=await link.code()
    if(link!==pending)return
    ui.code=code;ui.step='output'
  }catch{
    if(link!==pending)return
    ui.step='failed';ui.error='Unable to prepare a connection. Close and try again.'
  }
}
export async function accept(){
  const link=pending
  if(!link||ui.step!=='input'||!ui.code.trim())return
  ui.error='';ui.step='connecting'
  try{
    await link.accept(ui.code,ui.hosting)
    if(link===pending&&!ui.hosting)await output(link)
  }catch{
    if(link!==pending)return
    ui.step='input';ui.error='Invalid or expired code. Check the full code and try again.'
  }
}
function decode(frame:Uint8Array,i:number,k:number){
  yaws[i]=(frame[k]-128)*Math.PI/127
  pitches[i]=(frame[k+1]-128)*.68/127
}
function tick(){
  if(ui.menu)return
  if(!guest&&game.tick(humans()))publish()
  ui.seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000))
  const state=ui.view
  if(!state.online)return
  const active=voice.update(guest?null:game,yaws)
  if(guest){
    if(state.channel!=='Silent'&&(state.phase==='Night'||state.alive[state.id]))
      guest.fast(posePacket(state.token,yaws[state.id],pitches[state.id]))
  }else{
    // Reuse the speaking byte in each seat's pose for the mic level.
    speechLevels.fill(0)
    for(const i of active){
      const rms=voice.sources.get(i)!.level
      speechLevels[i]=Math.min(255,Math.round(570*Math.sqrt(rms)))
    }
    for(const [id,link] of peers)
      link.fast(roomPacket(game,id,state.humans,yaws,pitches,speechLevels))
    for(const i of active)if(!game.canHear(0,i))speechLevels[i]=0
  }
}
export function initialize(canvas:HTMLCanvasElement){
  try{scene=createScene(canvas,i=>ui.target=i)}
  catch{ui.fatal=true;return}
  window.addEventListener('pointerdown',enableSounds,true)
  window.addEventListener('keydown',enableSounds,true)
  window.addEventListener('click',buttonSound,true)
  let frame=0,previous=0
  function render(ms:number){
    if(!ui.menu||ms-previous>=32){
      previous=ms
      scene.render(ms,ui.view,yaws,pitches,speechLevels,ui.menu,ui.panel==='confirm'?ui.confirmTarget:-1)
    }
    frame=requestAnimationFrame(render)
  }
  frame=requestAnimationFrame(render)
  const interval=setInterval(tick,1000/15)
  return ()=>{
    clearTimeout(gestureTimer);cancelAnimationFrame(frame);clearInterval(interval)
    for(const link of [pending,guest,...peers.values()]){
      if(link){link.onclose=()=>{};link.close()}
    }
    window.removeEventListener('pointerdown',enableSounds,true)
    window.removeEventListener('keydown',enableSounds,true)
    window.removeEventListener('click',buttonSound,true)
    sounds?.dispose()
    voice.mic?.stop();void voice.context?.close()
    scene.dispose()
  }
}

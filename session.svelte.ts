import {appendChat,chatStage,playerChat,type ChatGroup,type ChatStage} from './chat'
import {ReconnectSeats,graceMs} from './reconnect'
import {eventSeconds} from './nightEvents'
import {hunterNotice,newPartner,publicReports,type PublicReport,updateHistory,type HistoryRow} from './history'
import {guestSeat,hostWaitingSeat,pendingSeat,waitingCanReceive,waitingSeat,waitingTable,type WaitingSeat,type WaitingView} from './waiting'
import {availableProfile,defaultProfile,loadProfile,readProfile,sameName,storeProfile,type Profile} from './profiles'
import {comparesPair,defaultDurations,setupError,type Setup,type Role} from './deck'
import {Match,count,seats,openRoom,type View} from './match'
import {normalPeriod,fastestPeriod,type Gesture} from './controls'
import {motionHz,posePacket,roomPacket,spectatorPacket,readMotion} from './poses'
import {createScene,type LobbyName,type ResultStage} from './scene'
import {soundscape} from './sound'
import {Voice} from './voice'
import {loadSettings,saveSettings} from './settings'
import {Link} from './network'
import {translate,roleCard,type TextKey} from './i18n'


type Panel='results'|'history'|'role'|'partnerRole'|'secondaryAction'|'profile'|'confirm'|'heal'|'ballot'|'deck'|'setup'|'settings'|'help'|'connect'|'disconnected'|null
export const panelKeys:Partial<Record<NonNullable<Panel>,string>>={
  history:'J',settings:'G',help:'K',deck:'D',ballot:'E',confirm:'E',secondaryAction:'R'
}
type Notification=
  | {type:'public',report:PublicReport,index:number,total:number,readToken?:number}
  | {type:'prediction',role:View['role'],night:number,secret:string}
  | {type:'couple',name:string,night:number}
  | {type:'hunter'}
type Signal={kind:Gesture,period:number}
type Input={readReport?:boolean,ready?:boolean,dayAction?:number,detect?:number,profile?:Profile,skip?:boolean,heal?:boolean,point?:number,vote?:number,chat?:string,toMedium?:boolean,token:number,signal?:Signal}

let game=new Match()
const voice=new Voice(),peers=new Map<number,Link>()
const waiting=new Map<number,{link:Link,profile:WaitingSeat,queued:boolean}>()
const seatOf=new Map<Link,number>()
const reconnectSeats=new ReconnectSeats()
type ConnectionEvent='playerOffline'|'playerBack'|'playerLeft'
type ConnectionNotice={id:number,message:ConnectionEvent,name:string}
let resumeKey='',retryAt=0,retryUntil=0
type Recovery={retry:()=>void,stop:()=>void}
let recovery:Recovery|undefined
let lastWaiting=''
let guest:Link|undefined,pending:Link|undefined
let sounds:ReturnType<typeof soundscape>|undefined
let scene:ReturnType<typeof createScene>
let deadline=0
const speechLevels=new Uint8Array(count),outgoingLevels=new Uint8Array(count)
const yaws=seats.map(()=>0),pitches=[...yaws]
let localWaiting:WaitingSeat|undefined
const humans=()=>[...(localWaiting?[]:[0]),...peers.keys(),...reconnectSeats.waiting]

// Only UI snapshots are reactive. The render loop, audio graph and peer links
// retain their own mutable data, including high-frequency pose updates.
class Interface {
  settings=$state(loadSettings())
  profile=$state.raw<Profile>(loadProfile()??{...defaultProfile,name:translate(this.settings.language,'defaultName')})
  profileSaved=$state(true)
  resultStage?:ResultStage
  lobbyName?:LobbyName
  playerVolumes=$state(Array<number>(hostWaitingSeat).fill(100))
  playerMuted=$state(Array<boolean>(hostWaitingSeat).fill(false))
  saved=$state(true)
  menu=$state(true)
  view=$state.raw<View>(game.view(0,[0],false))
  hosting=$state(false)
  reconnecting=$state(false)
  connectionNotices=$state.raw<ConnectionNotice[]>([])
  watch=$state.raw<WaitingView|null>(null)
  follow=$state(-1)
  front=$state(false)
  outside=$state.raw<WaitingSeat[]>([])
  settingsTab=$state<'General'|'Sound'|'Room'>('General')
  notifications=$state.raw<Notification[]>([])
  get notificationOpen(){
    // Give the Hunter control after the prompt. Resume queued cards after the shot.
    return this.notifications.length>0&&(this.view.hunter<0||this.notifications[0].type==='hunter')
  }
  panel=$state<Panel>(null)
  locked=$state(false)
  target=$state(-1)
  confirmTarget=$state(-1)
  gesture=$state<Signal|null>(null)
  seconds=$state(0)
  history=$state.raw<HistoryRow[]>([])
  get ghostChat(){return !this.watch&&this.view.channel==='Ghosts'&&!this.view.alive[this.view.id]}
  ghostMessages=$state<ChatGroup[]>([])
  tableMessages=$state<ChatGroup[]>([])
  messages=$state<ChatGroup[]>([])
  chatOpen=$state(false)
  unread=$state(0)
  mic=$state({enabled:false,connected:false,limit:false,busy:false})
  error=$state<TextKey|''>('')
  fatal=$state(false)
}
export const ui=new Interface()
export function cardText(role:Role,inLoversTeam=false){
  return roleCard(ui.settings.language,role,inLoversTeam)
}
export function t(key:TextKey,name?:string){
  return translate(ui.settings.language,key,name)
}
export function applySettings(){
  const prefs=$state.snapshot(ui.settings)
  document.documentElement.lang=prefs.language
  document.title=translate(prefs.language,'appTitle')
  ui.saved=saveSettings(prefs)
  if(prefs.pushToTalk!==voice.push){
    voice.push=prefs.pushToTalk
    voice.muted=true
    press(false)
  }
  voice.setVolume(prefs.master*prefs.volume/10000)
  voice.setGroupVolumes(prefs)
  voice.setMicVolume(prefs.micVolume/100)
  sounds?.configure(prefs)
  scene?.configure(prefs)
}
export function applyPlayerLevels(){
  if(ui.hosting)voice.setPlayerLevels(ui.playerVolumes.map((level,i)=>ui.playerMuted[i]?0:level))
}
function enableSounds(){
  if(!window.AudioContext)return
  try{
    if(voice.context?.state!=='running')voice.unlock()
    if(sounds)sounds.resumeMusic()
    else sounds=soundscape(voice.context!,ui.settings,ui.view)
  }catch{/* Audio can be unavailable on restricted devices. */}
}
function buttonSound(e:MouseEvent){
  if(e.target instanceof Element&&e.target.closest('button'))sounds?.click()
}
export function closePanel(){
  if(!ui.hosting&&!ui.reconnecting){
    const link=pending
    pending=undefined
    link?.close()
  }
  ui.panel=null;ui.confirmTarget=-1;ui.error=''
  press(false)
}
export function dismissPanel(){
  const cancel=ui.panel==='confirm'
  closePanel()
  if(cancel)point(-1)
}
export function show(panel:Panel,keepChat=false){
  if(voice.pressed)press(false)
  if(!keepChat)ui.chatOpen=false
  if(panel==='settings')ui.settingsTab='General'
  ui.error='';ui.panel=panel
}
export function start(lobby=false){
  if(guest||pending||ui.watch||!openRoom(ui.view.phase))return
  if(ui.menu||game.phase!=='Lobby'){
    closePanel()
    if(ui.menu&&lobby){voice.unlock();ui.hosting=true}
    const setup=ui.menu
      ? {durations:{...defaultDurations},bots:lobby?0:4,custom:null}
      : game.setup
    for(const id of reconnectSeats.waiting)reconnectSeats.release(id)
    const previous=game
    game=new Match()
    game.configure(humans(),setup)
    if(ui.menu)game.setProfile(0,availableProfile(ui.profile,game.bots.map(i=>game.names[i])))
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
function remember(profile:Profile){
  ui.profile=profile
  ui.profileSaved=storeProfile(profile)
  closePanel()
}
export function saveProfile(profile:Profile){
  if(ui.menu&&!ui.watch){
    remember(profile)
    scene.customize(undefined,profile)
    return
  }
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
function assign(link:Link,id:number,resuming=false){
  const old=seatOf.get(link)??pendingSeat
  // Follow the person across seats and preserve their level on reconnect.
  if(!resuming){
    ui.playerVolumes[id]=ui.playerVolumes[old]??100
    ui.playerMuted[id]=ui.playerMuted[old]??false
    applyPlayerLevels()
  }
  voice.move(old,id)
  seatOf.set(link,id)
  if(id<count&&!resuming)link.send({seatKey:reconnectSeats.reserve(id)})
}
function roomProfile(profile:Profile,except?:number){
  const names=game.roster.filter(i=>i!==except).map(i=>game.names[i])
  if(localWaiting&&!game.roster.includes(0))names.push(localWaiting.name)
  for(const p of waiting.values())names.push(p.profile.name)
  return availableProfile(profile,names)
}
function takeSeat(id:number){
  const seat=guestSeat(game)
  if(seat===undefined)return
  const person=waiting.get(id)!
  waiting.delete(id)
  assign(person.link,seat)
  peers.set(seat,person.link)
  game.configure(humans(),game.setup)
  game.setProfile(seat,roomProfile(person.profile,seat))
}
function sitOutside(link:Link,queued:boolean,profile?:Profile,previous?:number){
  let id=count
  while(waiting.has(id))id++
  if(id>=hostWaitingSeat)return false
  assign(link,id)
  const choice=roomProfile(profile??waitingSeat(id),previous)
  waiting.set(id,{link,queued,profile:waitingSeat(id,choice)})
  return true
}
function leaveLocalWaiting(){
  disconnectMic()
  localWaiting=undefined
  ui.watch=null
  closePanel()
  scene.reset()
}
function publish(){
  if(game.phase==='Lobby')for(const [id,person] of waiting)if(person.queued)takeSeat(id)
  const ids=humans()
  const previous=ui.view
  if((game.phase==='Discussion'&&!previous.nightEvents.length&&previous.phase!=='Discussion')||
     (game.phase==='Night'&&!previous.dayEvents.length&&previous.phase!=='Night'))game.beginReport(ids)
  if(!localWaiting)receive(game.view(0,ids,ui.hosting))
  publishWaiting()
  for(const [id,link] of peers)link.send({view:game.view(id,ids,true)})
}
function publishWaiting(){
  const outside=Array.from(waiting.values(),p=>p.profile)
  if(localWaiting)outside.push(localWaiting)
  const table=waitingTable(game)
  const snapshot=JSON.stringify([table,game.deadline,outside,Array.from(waiting.values(),p=>p.queued)])
  if(lastWaiting===snapshot)return
  if(!lastWaiting||JSON.stringify(ui.outside)!==JSON.stringify(outside)){
    ui.outside=outside
    for(const link of peers.values())link.send({outside})
    for(const p of waiting.values())p.link.send({outside})
  }
  lastWaiting=snapshot
  const remaining=Math.max(0,game.deadline-Date.now())
  if(localWaiting)enterWaiting({...table,remaining,id:localWaiting.id,queued:false})
  for(const [id,p] of waiting)p.link.send({watch:{...table,remaining,id,queued:p.queued}})
}
function receive(view:View){
  const old=ui.view
  notifyChanges(old,view)
  if(ui.menu||view.token!==old.token||view.phase!==old.phase)sounds?.transition(view)
  else if((old.choice==null&&view.choice!=null)||view.couple.length>old.couple.length)sounds?.confirm()
  const moved=old.roster.join()!==view.roster.join()
  if(ui.menu||moved||view.token!==old.token||view.phase!==old.phase){
    if(ui.menu||view.phase!==old.phase&&view.phase==='Lobby'){
      if(!ui.menu&&view.phase==='Lobby')disconnectMic()
      ui.messages=[];ui.ghostMessages=[];ui.unread=0;ui.chatOpen=false
    }
    if(ui.menu||moved||view.phase==='Night'||view.isNight!==old.isNight||old.id!==view.id){
      ui.gesture=null;scene.reset(view);yaws.fill(0);pitches.fill(0)
    }
    if(old.phase==='Lobby'&&view.phase!=='Lobby'&&(ui.panel==='profile'||ui.panel==='setup'))closePanel()
    speechLevels.fill(0);outgoingLevels.fill(0)
  }
  if(ui.panel==='confirm'&&(old.token!==view.token||view.choice!=null||!view.targets.includes(ui.confirmTarget)))closePanel()
  if(ui.panel==='secondaryAction'&&(old.token!==view.token||!secondaryTargets(view).includes(ui.confirmTarget)))closePanel()
  if(ui.panel==='heal'&&(old.token!==view.token||!view.potions?.askHeal))closePanel()
  if(ui.panel==='ballot'&&(old.token!==view.token||view.choice!=null||!view.targets.includes(view.accused)))closePanel()
  if(ui.panel==='partnerRole'&&!view.partner)closePanel()
  if(ui.panel==='results'&&!view.results)closePanel()
  if(view.results&&!old.results&&!ui.notifications.length&&!ui.panel)show('results',true)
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
  const kind:Gesture=key==='ArrowUp'?'nod':'shake'
  const period=scene.gesture(view.id,kind)
  const signal={kind,period}
  ui.gesture=signal
  clearTimeout(gestureTimer)
  gestureTimer=window.setTimeout(()=>ui.gesture=null,Math.max(450,period))
  if(view.online)submit({token:view.token,signal})
}
function validSignal(signal?:Signal):signal is Signal{
  return !!signal&&(signal.kind==='nod'||signal.kind==='shake')&&
    Number.isFinite(signal.period)&&signal.period>=fastestPeriod&&signal.period<=normalPeriod
}
export function secondaryTargets(view:View){
  return view.mageTargets??view.dayTargets
}
export function secondaryLabel(view:View):TextKey{
  return view.role==='Wolf Mage'?'detectSnoop':view.role==='Officer'?'Detention':'holyWater'
}
export function aimSecondaryAction(){
  if(ui.menu||(ui.panel&&ui.panel!=='ballot')||!ui.seconds||!secondaryTargets(ui.view).includes(ui.target))return
  ui.confirmTarget=ui.target
  show('secondaryAction')
}
export function useSecondaryAction(){
  const target=ui.confirmTarget
  const view=ui.view
  if(ui.panel!=='secondaryAction'||!secondaryTargets(view).includes(target)||!ui.seconds)return
  closePanel()
  if(view.role==='Wolf Mage')submit({detect:target,token:view.token})
  else submit({dayAction:target,token:view.token})
}
export function decideHeal(save:boolean){
  if(ui.panel!=='heal'||!ui.view.potions?.askHeal||!ui.seconds)return
  submit({heal:save,token:ui.view.token})
}
// Keep reports independent of the active dialog. Snapshot each card so a phase
// change cannot replace an unread death or reset its countdown.
function notifyChanges(old:View,view:View){
  const reports=publicReports(old,view)
  ui.history=updateHistory(ui.history,old,view,reports)
  if(view.phase==='Lobby'){ui.notifications=[];return}
  const queue=ui.notifications.filter(n=>n.type==='hunter'?view.shotByHunter||view.hunter>=0:
    n.type!=='couple'||view.channel==='Lovers')
  const partner=newPartner(old,view)
  if(partner)queue.push({type:'couple',night:view.day,name:view.names[partner.id]})
  if(hunterNotice(old,view))queue.unshift({type:'hunter'})
  if(view.secret&&view.inspectedNight!==old.inspectedNight)
    queue.push({type:'prediction',role:view.role,night:view.inspectedNight,secret:view.secret})
  reports.forEach((report,index)=>{
    const readToken=!report.instant&&index===reports.length-1&&!ui.watch&&
      (view.phase==='Discussion'||view.phase==='Night')?view.token:undefined
    queue.push({type:'public',report,index:index+1,total:reports.length,readToken})
  })
  if(queue.length&&voice.pressed)press(false)
  ui.notifications=queue
}
export function finishReport(){
  const [card,...remaining]=ui.notifications
  if(!card)return
  ui.notifications=remaining
  if(card.type==='public'&&card.readToken===ui.view.token)submit({readReport:true,token:card.readToken})
  if(!ui.notifications.length&&ui.view.results&&!ui.panel)show('results',true)
}
export function confirmReady(){
  if(ui.view.waitingForReady?.includes(ui.view.id))submit({ready:true,token:ui.view.token})
}
export function toggleSkip(){
  const view=ui.view
  if(!ui.menu&&view.canSkip&&ui.seconds>0)submit({skip:!view.skipping,token:view.token})
}
export function point(target:number){
  if(ui.menu||ui.panel)return
  submit({point:target,token:ui.view.token})
}
export function actionKey():TextKey{
  const s=ui.view
  return s.phase==='Nomination'?'nominateName':s.nightStep==='Pairing'?'pairName':
    s.phase==='Hunter shot'?'shootName':s.role==='Enchanter'?'silenceName':s.role==='Missionary'?'recruitName':
    comparesPair(s.role)?(s.firstComparison==null?'firstComparisonName':'secondComparisonName'):
    s.role==='Officer'?'executeName':s.role==='Medium'?'reviveName':
    s.role==='Serial Killer'?'killName':s.role==='Witch'?'poisonName':s.role==='Seer'?'inspectName':s.role==='Guardian'?'protectName':'huntName'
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
export function changeCircle(){
  if(ui.watch){
    if(guest)guest.send({queue:!ui.watch.queued})
    else if(localWaiting&&game.phase==='Lobby'){
      leaveLocalWaiting()
      game.configure(humans(),game.setup)
      publish()
    }
    return
  }
  if(ui.view.phase!=='Lobby')return
  if(guest){
    disconnectMic()
    guest.send({leaveTable:true})
    return
  }
  localWaiting=waitingSeat(hostWaitingSeat,{...game.looks[0],name:game.names[0]})
  game.configure(humans(),game.setup)
  publish()
}
export function chat(text:string,toMedium=false){
  if(ui.watch){
    if(!text.trim())return
    if(guest)guest.send({chat:text.trim(),lobby:ui.watch.lobby})
    else if(localWaiting&&ui.hosting)waitingChat(localWaiting,text)
    return
  }
  if(text.trim())submit({chat:text.trim(),toMedium,token:ui.view.token})
}
function addLine(line:string,stage?:ChatStage){
  const log=ui.watch&&stage?ui.tableMessages:stage?.title==='Ghosts'?ui.ghostMessages:ui.messages
  appendChat(log,stage??chatStage(ui.view,ui.watch),line)
  if(!ui.chatOpen)ui.unread++
}
function submit(data:Input){guest?guest.send(data):handle(0,data)}
function publishAction(actor:number,token:number){
  if(game.token!==token){publish();return}
  const ids=humans()
  if(!game.isNight&&(waiting.size||localWaiting))publishWaiting()
  if(!localWaiting&&game.seesMotion(0,actor))receive(game.view(0,ids,ui.hosting))
  for(const [id,peer] of peers)if(game.seesMotion(id,actor))peer.send({view:game.view(id,ids,true)})
}
function handle(i:number,data:Input){
  if(data.token!==game.token)return
  if(game.phase==='Reveal'){
    if(data.ready===true&&game.confirmReady(i,data.token))publish()
    return
  }
  if(data.readReport===true){
    if(game.finishReport(i,data.token))publish()
    return
  }
  if(data.profile!==undefined){
    const profile=readProfile(data.profile)
    const ok=!!profile&&!(localWaiting&&sameName(localWaiting.name,profile.name))&&![...waiting.values()].some(p=>sameName(p.profile.name,profile.name))&&game.setProfile(i,profile)
    if(ok)publish()
    if(i===0){
      if(ok)remember(profile)
      else ui.error='nameAlreadyInUse'
    }else peers.get(i)?.send({profileSaved:ok})
    return
  }
  if(data.detect!==undefined||data.dayAction!==undefined){
    if(data.detect!==undefined){
      if(!game.detectSnoop(i,data.detect,data.token))return
    }else if(data.dayAction!==undefined){
      if(game.roles[i]!=='Officer'){
        if(game.throwWater(i,data.dayAction,data.token,humans()))publish()
        return
      }
      if(!game.scheduleDetention(i,data.dayAction,data.token))return
    }
    const view=game.view(i,humans(),ui.hosting)
    if(i===0)receive(view)
    else peers.get(i)?.send({view})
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
  if(validSignal(data.signal)){
    const {kind,period}=data.signal
    const publicMotion=!game.isNight&&game.alive[i]
    if(publicMotion)for(const {link} of waiting.values())link.send({id:i,signal:{kind,period}})
    if(i!==0&&(localWaiting?publicMotion:game.seesMotion(0,i)))scene.gesture(i,kind,period)
    for(const [viewer,peer] of peers)if(viewer!==i&&game.seesMotion(viewer,i))peer.send({id:i,token:game.token,signal:{kind,period}})
  }else if(data.point!=null?game.point(i,data.point,data.token):data.vote!=null&&game.choose(i,data.vote,data.token,humans())){
    publishAction(i,data.token)
  }else if(typeof data.chat==='string'){
    const delivery=playerChat(game,i,data.chat,data.toMedium===true)
    if(!delivery)return
    const {line,stage,recipients}=delivery
    if(waitingCanReceive(game,i)){
      const tableStage=game.phase==='Lobby'?undefined:stage
      for(const p of waiting.values())p.link.send({line,stage:tableStage})
      if(localWaiting)addLine(line,tableStage)
    }
    for(const id of recipients){
      if(id===0&&!localWaiting)addLine(line,stage)
      else peers.get(id)?.send({line,stage})
    }
  }
}
function audioView(){
  const watch=ui.watch
  if(!watch)return ui.view
  // A spectating host still routes the players' voice channels at every night step.
  return {allowed:!!guest||ui.hosting,online:!!guest||ui.hosting,id:watch.id,
    token:guest?(watch.lobby?0:1):game.token,isNight:watch.night,channel:'Everyone' as const}
}
function syncMic(){
  ui.mic.enabled=!!voice.mic?.enabled
  ui.mic.connected=!!voice.mic
}
export function press(down:boolean){
  if(down&&(!voice.push||!audioView().online||!audioView().allowed||ui.panel||ui.notificationOpen))return
  voice.pressed=down
  if(down&&!voice.mic)void toggleMic()
  voice.gate(audioView());syncMic()
}
export function limit(enabled:boolean){
  voice.limit=ui.mic.limit=enabled
}
export function disconnectMic(){
  voice.stopMic();syncMic()
}
export async function toggleMic(){
  if(!audioView().online||ui.mic.busy)return
  if(!audioView().allowed){show('settings');ui.settingsTab='Sound';return}
  ui.mic.busy=true;ui.error=''
  try{
    if(!voice.mic){
      const id=audioView().id
      voice.muted=voice.push
      await voice.enable(id)
      if(id!==audioView().id||!audioView().online){voice.removeSource(id);voice.stopMic();return}
    }else if(!voice.push)voice.muted=!voice.muted
    voice.gate(audioView());syncMic()
  }catch{
    press(false)
    show('settings');ui.settingsTab='Sound'
    ui.error='microphoneUnavailable'
  }finally{ui.mic.busy=false}
}

export function connect(){
  if(guest||(!ui.hosting&&(pending||!ui.menu)))return
  voice.unlock()
  show('connect')
}
function handleWaiting(id:number,data:{queue?:boolean,chat?:string,lobby?:boolean}){
  const person=waiting.get(id)!
  if(typeof data.queue==='boolean'){
    person.queued=data.queue
    publish()
  }else if(typeof data.chat==='string'&&data.lobby===(game.phase==='Lobby')){
    waitingChat(person.profile,data.chat)
  }
}
function waitingChat(profile:WaitingSeat,text:string){
  const lobby=game.phase==='Lobby'
  const line='['+(lobby?'Everyone':'Waiting room')+'] '+profile.name+': '+text.slice(0,200)
  for(const p of waiting.values())p.link.send({line})
  if(lobby||localWaiting)addLine(line)
  if(lobby)for(const peer of peers.values())peer.send({line})
}
function enterWaiting(watch:WaitingView){
  const old=ui.view,joining=!ui.watch
  if(!ui.watch||watch.lobby!==ui.watch.lobby){
    ui.tableMessages=[]
    disconnectMic()
    if(!ui.watch||watch.lobby){ui.messages=[];ui.ghostMessages=[];ui.unread=0;ui.chatOpen=false}
    ui.gesture=null
    closePanel()
    scene.reset()
  }
  if(!ui.watch||!watch.table.some(p=>p.id===ui.follow)){
    ui.follow=-1;ui.front=false
  }
  if(!ui.watch||ui.watch.night!==watch.night){
    yaws.fill(0);pitches.fill(0);speechLevels.fill(0)
  }
  ui.watch=watch
  ui.menu=true
  // Build the scene locally from the spectator roster, never a participant's private view.
  const view=new Match().view(0,[],false)
  view.id=-1
  Object.assign(view,watch.state)
  view.remaining=watch.remaining
  view.allowed=false
  view.alive.fill(false)
  view.isNight=watch.night
  view.roster=watch.table.map(p=>p.id)
  for(const p of watch.table){
    view.names[p.id]=p.name
    view.looks[p.id]={animal:p.animal,color:p.color}
    view.alive[p.id]=p.alive
    if(!p.bot)view.humans.push(p.id)
  }
  if(joining){ui.history=[];ui.notifications=[]}
  notifyChanges(joining?{...view,nightEvents:[],dayEvents:[],news:''}:old,view)
  if(joining||old.token!==view.token||old.phase!==view.phase){
    speechLevels.fill(0)
    sounds?.transition(view,!joining)
  }
  ui.view=view
  deadline=Date.now()+view.remaining
  ui.seconds=Math.ceil(view.remaining/1000)
  scene.customize(view)
  voice.gate(audioView());voice.update(guest?null:game,yaws);syncMic()
}
function displayConnection(notice:ConnectionNotice){
  ui.connectionNotices=[...ui.connectionNotices.filter(n=>n.id!==notice.id),notice]
  const {day,isNight:night}=ui.view
  if(!openRoom(ui.view.phase))
    ui.history=[{day,night,kind:notice.message==='playerOffline'?'disconnected':undefined,text:notice.message,name:notice.name},...ui.history]
  window.setTimeout(()=>ui.connectionNotices=ui.connectionNotices.filter(n=>n!==notice),eventSeconds*1000)
}
function announceConnection(id:number,message:ConnectionEvent){
  const notice={id,message,name:game.names[id]}
  displayConnection(notice)
  for(const peer of peers.values())peer.send({notice})
  for(const person of waiting.values())person.link.send({notice})
}
function returnToMenu(){
  recovery=undefined
  ui.notifications=[]
  ui.reconnecting=false
  resumeKey=''
  guest=undefined;disconnectMic();ui.watch=null;ui.outside=[]
  game=new Match();ui.view=game.view(0,[0],false)
  sounds?.transition(ui.view,false)
  ui.menu=true;scene.reset();scene.customize(undefined,ui.profile);show('disconnected')
}
export function createLink(config:RTCConfiguration,done:(success:boolean)=>void,preferWaiting=false,rejoin?:Recovery){
  if(pending||(!ui.reconnecting&&((!ui.hosting&&ui.panel!=='connect')||guest)))return
  const host=ui.hosting
  let link:Link
  try{
    link=new Link(config,voice.output(host?pendingSeat:0),(stream,group)=>{
      if(link.closed)return
      if(host)voice.source(seatOf.get(link)??pendingSeat,stream)
      else voice.receiveGroup(group,stream)
    })
  }catch{
    voice.remove(host?pendingSeat:0);ui.error='webRtcUnavailable'
    return
  }
  pending=link
  link.onopen=()=>{
    if(link!==pending)return link.close()
    if(!host)link.send({enter:true,resume:ui.reconnecting?resumeKey:undefined,wait:preferWaiting,profile:ui.profile})
  }
  link.onmessage=raw=>{
    const data=raw as {enter?:boolean,resume?:string,seatKey?:string,notice?:ConnectionNotice,profile?:unknown,leaveTable?:boolean,wait?:boolean,watch?:WaitingView,outside?:WaitingSeat[],profileSaved?:boolean,view?:View,line?:string,stage?:ChatStage,id:number,token:number,signal?:Signal}
    if(host){
      if(pending===link&&data.enter===true){
        if(data.resume!==undefined){
          const id=reconnectSeats.resume(data.resume)
          if(id===undefined)return link.close()
          const old=peers.get(id)
          if(old){
            peers.delete(id)
            old.close()
          }
          assign(link,id,true)
          peers.set(id,link)
          pending=undefined
          lastWaiting=''
          publish();done(true)
          announceConnection(id,'playerBack')
          return
        }
        const profile=readProfile(data.profile)
        const free=guestSeat(game)
        if(!data.wait&&free!==undefined){
          assign(link,free);peers.set(free,link);game.configure(humans(),game.setup)
          const choice=profile??{name:game.names[free],...game.looks[free]}
          game.setProfile(free,roomProfile(choice,free))
        }else if(!sitOutside(link,!data.wait,profile))return link.close()
        pending=undefined
        lastWaiting=''
        publish();done(true)
        return
      }
      const id=seatOf.get(link)
      if(id===undefined)return
      if(id>=count)handleWaiting(id,raw as Input)
      else if(data.leaveTable===true){
        if(game.phase!=='Lobby')return
        if(!sitOutside(link,false,{...game.looks[id],name:game.names[id]},id))return
        reconnectSeats.release(id)
        peers.delete(id);game.disconnect(id,humans());publish()
      }else handle(id,raw as Input)
      return
    }
    if(link.closed||pending!==link&&guest!==link)return
    if(data.seatKey)resumeKey=data.seatKey
    if(data.notice)displayConnection(data.notice)
    if(data.outside){
      ui.outside=data.outside
    }
    if((data.watch||data.view)&&pending===link){
      guest=link;pending=undefined;done(true)
      if(ui.reconnecting){
        ui.reconnecting=false
        recovery=undefined
        ui.error=''
      }else closePanel()
    }
    if(guest!==link)return
    if(data.watch){resumeKey='';enterWaiting(data.watch)}
    else if(data.view){
      if(ui.watch){disconnectMic();ui.watch=null;closePanel();scene.reset()}
      receive(data.view)
    }else if(ui.panel==='profile'&&typeof data.profileSaved==='boolean'){
      if(data.profileSaved)remember({name:ui.view.names[ui.view.id],...ui.view.looks[ui.view.id]})
      else ui.error='nameAlreadyInUse'
    }else if(typeof data.line==='string')addLine(data.line,data.stage)
    else if(validSignal(data.signal)&&(ui.watch||ui.view.token===data.token)&&
      ui.view.humans.includes(data.id)&&ui.view.visibleMotion.includes(data.id)){
      scene.gesture(data.id,data.signal.kind,data.signal.period)
    }
  }
  const motionCursor={}
  link.onmotion=packet=>{
    if(host){
      const id=seatOf.get(link)
      if(id===undefined||peers.get(id)!==link)return
      const pose=readMotion(packet,game.token,2,motionCursor)
      if(pose)decode(pose,id,0)
    }else if(guest===link){
      const token=ui.watch?~ui.view.token:ui.view.token
      const frame=readMotion(packet,token,count*3,motionCursor)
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
    const id=host?seatOf.get(link)??pendingSeat:0
    seatOf.delete(link)
    voice.remove(id)
    if(host&&waiting.delete(id)){publish();return}
    if(host&&peers.get(id)===link){
      peers.delete(id)
      if(!openRoom(game.phase)){
        reconnectSeats.offline(id)
        announceConnection(id,'playerOffline')
      }else{
        reconnectSeats.release(id)
        announceConnection(id,'playerLeft')
        game.disconnect(id,humans())
      }
      publish()
    }else if(guest===link){
      if(!rejoin||!resumeKey||ui.watch||openRoom(ui.view.phase))return returnToMenu()
      // Keep the closed guest as a guard against local host actions during recovery.
      ui.reconnecting=true
      retryUntil=Date.now()+graceMs
      retryAt=0
      recovery=rejoin
      press(false)
    }else if(pending===link){
      pending=undefined;done(false)
    }
  }
  return link
}
function decode(frame:Uint8Array,i:number,k:number){
  yaws[i]=(frame[k]-128)*Math.PI/127
  pitches[i]=(frame[k+1]-128)*.68/127
}
function tick(){
  if(ui.reconnecting){
    const now=Date.now()
    if(now>=retryUntil){
      recovery?.stop()
      returnToMenu()
    }else if(!pending&&now>=retryAt){
      retryAt=now+2000
      recovery?.retry()
    }
    return
  }
  if(ui.hosting){
    for(const id of reconnectSeats.expired()){
      if(!game.alive[id]||openRoom(game.phase))announceConnection(id,'playerLeft')
      game.disconnect(id,humans())
      publish()
    }
  }
  if(ui.menu&&!ui.watch)return
  if(!guest&&game.tick(humans()))publish()
  ui.seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000))
  const state=ui.view
  if(!state.online&&!ui.hosting&&!ui.watch)return
  const active=voice.update(guest?null:game,yaws)
  if(guest)return
  outgoingLevels.fill(0)
  for(const i of active){
    const rms=voice.sources.get(i)!.level
    if(i>=count)continue
    outgoingLevels[i]=Math.min(255,Math.round(570*Math.sqrt(rms)))
  }
  speechLevels.set(outgoingLevels)
  for(const i of active)if(i<count&&!(localWaiting?waitingCanReceive(game,i):game.canHear(0,i)))speechLevels[i]=0
}

// Reuse the 15 Hz voice levels between head updates.
function sendMotion(){
  const state=ui.view
  if(!localWaiting&&(ui.menu||!state.online))return
  if(guest){
    guest.fast(posePacket(state.token,yaws[state.id],pitches[state.id]))
  }else{
    if(waiting.size){
      const frame=spectatorPacket(game,state.humans,yaws,pitches,outgoingLevels)
      if(frame)for(const {link} of waiting.values())link.fast(frame)
    }
    for(const [id,link] of peers)
      link.fast(roomPacket(game,id,state.humans,yaws,pitches,outgoingLevels))
  }
}
export function initialize(canvas:HTMLCanvasElement){
  try{scene=createScene(canvas,i=>ui.target=i)}
  catch{ui.fatal=true;return}
  scene.customize(undefined,ui.profile)
  window.addEventListener('pointerdown',enableSounds,true)
  window.addEventListener('keydown',enableSounds,true)
  window.addEventListener('click',buttonSound,true)
  let frame=0,previous=0
  function render(ms:number){
    if(!ui.menu||ui.watch||ms-previous>=32){
      previous=ms
      scene.render(ms,ui.view,yaws,pitches,speechLevels,ui.menu,ui.panel==='confirm'?ui.confirmTarget:-1,ui.watch?ui.follow:null,ui.front,ui.lobbyName,ui.notificationOpen&&ui.notifications[0]?.type==='public',ui.resultStage)
    }
    frame=requestAnimationFrame(render)
  }
  frame=requestAnimationFrame(render)
  const interval=setInterval(tick,1000/15)
  const motionInterval=setInterval(sendMotion,1000/motionHz)
  return ()=>{
    clearTimeout(gestureTimer);cancelAnimationFrame(frame);clearInterval(interval);clearInterval(motionInterval)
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

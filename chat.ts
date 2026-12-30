import type {Match,View} from './match.ts'
import type {TextKey} from './i18n.ts'

export type ChatStage={
  period:'dayName'|'nightName'|null
  day:number
  title:TextKey
}
export type ChatGroup={stage:ChatStage,lines:string[]}

export function chatStage(view:Pick<View,'phase'|'channel'|'day'|'isNight'|'nightStep'>,watch:{lobby:boolean}|null):ChatStage{
  const {phase,channel,day,isNight,nightStep}=view
  if(watch||channel==='Everyone'||phase==='Reveal'){
    return {period:null,day:0,title:watch?(watch.lobby?'Lobby':'Waiting room'):phase}
  }
  let title:TextKey=phase
  if(channel==='Pack')title='Wolf team'
  else if(channel==='Ghosts')title='mediumAndGhosts'
  else if(channel==='Interrogation'||channel==='Lovers')title=channel
  else if(phase==='Night')title=nightStep==='Hunt'?'Silent':nightStep
  return {period:isNight?'nightName':'dayName',day,title}
}

export function sameStage(a:ChatStage|undefined,b:ChatStage){
  return a?.period===b.period&&a.day===b.day&&a.title===b.title
}

export function appendChat(groups:ChatGroup[],stage:ChatStage,line:string){
  const last=groups.at(-1)
  if(last&&sameStage(last.stage,stage))last.lines.push(line)
  else groups.push({stage,lines:[line]})
}

// Text sent from the ghost pane is private even while voice is shared with Mediums.
export function playerChat(game:Match,speaker:number,text:string,toMedium=false){
  if(!game.allowed(speaker)||!text.trim())return
  const channel=game.channel(speaker)
  const ghost=channel==='Ghosts'&&!game.alive[speaker]
  if(toMedium&&(!ghost||!game.mediumChatOpen))return
  const privateGhost=ghost&&!toMedium
  const {phase,day,isNight,nightStep}=game
  const stage:ChatStage=privateGhost?{period:null,day:0,title:'Ghosts'}:
    chatStage({phase,day,isNight,nightStep,channel},null)
  const recipients=game.roster.filter(id=>privateGhost?!game.alive[id]:game.canHear(id,speaker))
  return {line:game.chatMessage(speaker,text.trim()),stage,recipients}
}

import type {View} from './match.ts'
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
  else if(channel==='Ghosts'||channel==='Interrogation'||channel==='Lovers')title=channel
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

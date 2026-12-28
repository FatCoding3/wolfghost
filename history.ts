import type {View} from './match.ts'
import type {TextKey} from './i18n.ts'
import {outcomes,reportCards,reportMessage,type NightEvent} from './nightEvents.ts'

export type HistoryRow={
  day:number
  night:boolean
  kind?:NightEvent['kind']
  kinds?:NightEvent['kind'][]
  role?:NightEvent['role']
  private?:boolean
  text:TextKey
  causes?:TextKey[]
  name?:string
  secret?:string
}

export function hunterNotice(old:View,view:View){
  return (view.shotByHunter&&!old.shotByHunter)||(view.hunter>=0&&old.hunter<0&&!old.shotByHunter)
}

// The log stays on the receiving client. A repeated snapshot is not a new notice.
export function updateHistory(rows:HistoryRow[],old:View,v:View):HistoryRow[]{
  if(v.phase==='Lobby'||v.phase==='Reveal'||old.id!==v.id)return []
  const added:HistoryRow[]=[]
  const now={day:v.day,night:v.isNight}
  const day=v.day-(v.phase==='Night'?1:0)
  const dawn=v.nightEvents.length&&!old.nightEvents.length
  const dusk=v.dayEvents.length&&!old.dayEvents.length
  if(dawn||dusk){
    for(const {kinds,target,role} of reportCards(dawn?v.nightEvents:v.dayEvents)){
      const kind=kinds[0]
      const {message,causes}=reportMessage(kinds)
      added.push({day:dawn?v.day:day,night:!!dawn,kind,kinds,role,text:message,causes,name:v.names[target]})
    }
  }
  if(v.news==='No majority. Nobody was exiled.'&&v.news!==old.news)
    added.push({day,night:false,text:v.news})
  if(v.waterResult&&v.waterResult.victim!==old.waterResult?.victim){
    const {wolf,victim}=v.waterResult
    added.push({...now,text:wolf?'{name} was a wolf and died from holy water.':'{name} threw holy water at the wrong person and died of shame.',name:v.names[victim]})
  }
  if(v.linkedDeath>=0&&v.linkedDeath!==old.linkedDeath&&!dawn&&!dusk)
    added.push({...now,kind:'heartbreak',text:outcomes.heartbreak.message,name:v.names[v.linkedDeath]})
  if(hunterNotice(old,v))
    added.push({...now,private:true,kind:'shot',text:v.shotByHunter?'You were shot by another Hunter.':'Your final shot'})
  if(v.detained&&!old.detained)
    added.push({...now,private:true,kind:'detained',text:'Detained · Your abilities are blocked.'})
  if(v.scheduled!=null&&v.scheduled!==old.scheduled)
    added.push({...now,private:true,kind:'detained',text:'Tonight’s prisoner · {name}',name:v.names[v.scheduled]})
  if(v.secret&&v.inspectedNight!==old.inspectedNight)
    added.push({day:v.inspectedNight,night:true,private:true,text:'Seer',secret:v.secret})
  if(v.recruited&&!old.recruited)
    added.push({day:v.day,night:true,private:true,text:'You have joined a cult.'})
  return added.length?[...added,...rows]:rows
}

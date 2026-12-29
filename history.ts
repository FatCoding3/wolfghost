import {inspectionIcon,type StatusIcon} from './skillIcons.ts'
import type {View} from './match.ts'
import {translate,type TextKey} from './i18n.ts'
import {outcomes,reportCards,reportMessage,type NightEvent} from './nightEvents.ts'

export type HistoryRow={
  day:number
  night:boolean
  kind?:StatusIcon
  kinds?:NightEvent['kind'][]
  private?:boolean
  text:TextKey
  causes?:TextKey[]
  name?:string
  secret?:string
}

export function newPartner(old:View,view:View){
  if(view.phase==='Night'&&view.nightStep==='Lovers'&&view.day===1&&view.channel==='Lovers'&&
    (old.phase!=='Night'||old.nightStep!=='Lovers'||old.id!==view.id))return view.partner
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
    for(const {kinds,target} of reportCards(dawn?v.nightEvents:v.dayEvents)){
      const kind=kinds[0]
      const {message,causes}=reportMessage(kinds)
      added.push({day:dawn?v.day:day,night:!!dawn,kind,kinds,text:message,causes,name:v.names[target]})
    }
  }
  if(v.news===translate('en','noMajority')&&v.news!==old.news)
    added.push({day,night:false,text:'noMajority'})
  if(v.waterResult&&v.waterResult.victim!==old.waterResult?.victim){
    const {wolf,victim}=v.waterResult
    added.push({...now,text:wolf?'holyWaterSuccess':'holyWaterFailure',name:v.names[victim]})
  }
  if(v.linkedDeath>=0&&v.linkedDeath!==old.linkedDeath&&!dawn&&!dusk)
    added.push({...now,kind:'heartbreak',text:outcomes.heartbreak.message,name:v.names[v.linkedDeath]})
  const partner=newPartner(old,v)
  if(partner)added.push({...now,private:true,kind:'couple',text:'fellInLove',name:v.names[partner.id]})
  if(hunterNotice(old,v))
    added.push({...now,private:true,kind:'shot',text:v.shotByHunter?'youWereShotByAnotherHunter':'yourFinalShot'})
  if(v.detained&&!old.detained)
    added.push({...now,private:true,kind:'detained',text:'detainedYourAbilitiesAreBlocked'})
  if(v.scheduled!=null&&v.scheduled!==old.scheduled)
    added.push({...now,private:true,kind:'detained',text:'scheduledPrisoner',name:v.names[v.scheduled]})
  if(v.secret&&v.inspectedNight!==old.inspectedNight)
    added.push({day:v.inspectedNight,night:true,private:true,kind:inspectionIcon(v.role),text:v.role,secret:v.secret})
  if(v.recruited&&!old.recruited)
    added.push({day:v.day,night:true,private:true,text:'youHaveJoinedACult'})
  return added.length?[...added,...rows]:rows
}

import {inspectionIcon,type StatusIcon} from './skillIcons.ts'
import type {View} from './match.ts'
import {translate,type TextKey} from './i18n.ts'
import {outcomes,reportCards,reportTitle,reportMessage,type NightEvent} from './nightEvents.ts'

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

export type PublicReport=HistoryRow & {title:TextKey,color:string,kind:StatusIcon,instant?:boolean}
export function publicReports(old:View,v:View){
  const reports:PublicReport[]=[]
  for(const {day,night,target,kind,wolf} of v.instantDeaths.slice(old.instantDeaths.length)){
    const outcome=kind==='holy-water'
      ? {title:'holyWater',message:wolf?'holyWaterSuccess':'holyWaterFailure',color:'#92ddff'} as const
      : kind==='disconnected'
        ? {title:'connectionLost',message:'playerTimedOut',color:'#ff9587'} as const
        : outcomes[kind]
    reports.push({day,night,kind,instant:true,title:outcome.title,color:outcome.color,text:outcome.message,name:v.names[target]})
  }
  for(const night of [true,false]){
    const key=night?'nightEvents':'dayEvents'
    if(!v[key].length||old[key].length&&old.day===v.day)continue
    for(const {kinds,target} of reportCards(v[key])){
      const kind=kinds[0]
      const {message,causes}=reportMessage(kinds)
      reports.push({day:v.day-(!night&&v.phase==='Night'?1:0),night,kind,kinds,text:message,causes,
        title:reportTitle(kinds),color:outcomes[kind].color,name:v.names[target]})
    }
  }
  return reports
}

// The log stays on the receiving client. A repeated snapshot is not a new notice.
export function updateHistory(rows:HistoryRow[],old:View,v:View,reports=publicReports(old,v)):HistoryRow[]{
  if(v.phase==='Lobby'||old.id!==v.id)return []
  const added:HistoryRow[]=[...reports]
  if(v.phase==='Reveal')return [...added,...(old.phase==='Reveal'?rows:[])]
  const now={day:v.day,night:v.isNight}
  const day=v.day-(v.phase==='Night'?1:0)
  if(v.news===translate('en','noMajority')&&v.news!==old.news)
    added.push({day,night:false,text:'noMajority'})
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

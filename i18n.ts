import * as en from './en.ts'
import * as vi from './vi.ts'
import {roles,type Role} from './deck.ts'

export type Language='en'|'vi'

const languages={en,vi}
export type TextKey=keyof typeof en.messages
export function roleCard(lang:Language,role:Role,inLoversTeam=false){
  const {cards,messages}=languages[lang]
  const card=cards[role]
  if(!inLoversTeam)return card
  // Replace instructions that would still direct a lover toward the old victory.
  const detail=role==='Jester'?messages.pairedJester:
    role==='Missionary'?messages.pairedMissionary:
    role==='Serial Killer'?messages.pairedKiller:
    role==='Villager'?messages.pairedVillager:card.detail
  return {summary:messages.loversSummary,detail:detail+' '+messages.loversGoal}
}

export function translate(lang:Language,key:TextKey,name='',role=''){
  const text=languages[lang].messages[key]
  return text.replace('{name}',()=>name).replace('{role}',()=>role)
}
export const resultTone={
  Good:'Good',Evil:'Evil',Unknown:'Unknown',
  sameTeam:'Good',differentTeams:'Evil',
  trailFound:'Good',noTrail:'Evil',
  snoopFound:'Good',snoopAbsent:'Evil'
} as const
export type InspectionResult=keyof typeof resultTone
export function inspectionResult(name:string,result:InspectionResult){
  return translate('en','nameRole',name,translate('en',result))
}
// Older peers send announcements as English text. Map only complete, known
// game messages, never player-authored chat or connection codes.
const englishKeys=new Map<string,TextKey>(
  (Object.keys(en.messages) as TextKey[]).map(key=>[en.messages[key],key])
)
const notices:{key:TextKey,prefix:string,suffix:string,role?:TextKey}[]=[]
function notice(key:TextKey,role?:TextKey){
  const [prefix,suffix]=translate('en',key,'{name}',role&&translate('en',role)).split('{name}')
  notices.push({key,prefix,suffix,role})
}
notice('exileNameOrLetThemStay')
notice('nameWasShot')
notice('deathsLastNightName')
notice('nameWasSpared')
notice('nameWasTakenByThePack')
for(const result of Object.keys(resultTone) as InspectionResult[])notice('nameRole',result)
notice('theVillageVotedToHangName')
for(const role of roles)notice('nameIsRole',role)
// Split the translated template, not the player's name, which may also occur in the prose.
export function noticeParts(lang:Language,key:TextKey,name='',role?:TextKey,causes?:TextKey[]){
  let template=translate(lang,key,'{name}',role&&translate(lang,role))
  if(causes)template=template.replace('{causes}',new Intl.ListFormat(lang).format(causes.map(c=>translate(lang,c))))
  const [before,after]=template.split('{name}')
  return {before,name:after===undefined?'':name,after:after??''}
}
export function announcementParts(lang:Language,line:string){
  const exact=englishKeys.get(line)
  if(exact)return noticeParts(lang,exact)
  for(const {key,prefix,suffix,role} of notices){
    if(line.startsWith(prefix)&&line.endsWith(suffix)){
      const name=line.slice(prefix.length,line.length-suffix.length)
      if(name){
        const parts=noticeParts(lang,key,name,role)
        if(key==='nameRole'&&role)return {...parts,reading:role as InspectionResult}
        return parts
      }
    }
  }
  return {before:line,name:'',after:''}
}
export function announcement(lang:Language,line:string){
  const {before,name,after}=announcementParts(lang,line)
  return before+name+after
}
export function chatLine(lang:Language,line:string){
  if(line.startsWith('[Interrogation]: '))return '['+translate(lang,'Interrogation')+'] '+translate(lang,'Officer')+line.slice('[Interrogation]'.length)
  return line.replace(/^\[(Waiting room|Everyone|Ghosts|Pack|Village|Lovers|Interrogation)\] /,(_,channel:TextKey)=>'['+translate(lang,channel)+'] ')
}

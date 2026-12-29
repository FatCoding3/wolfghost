import type {Role} from './deck.ts'
import type {TextKey} from './i18n.ts'

// Only outcomes are public. Never include who acted or why a bite failed.
export const outcomes={
  sparedBite:{title:'survivedTheBite',message:'nameSurvivedAWolfBite',color:'#76ead6'},
  bite:{title:'fatalBite',message:'nameWasKilledByTheWolves',color:'#ff9587'},
  sparedPoison:{title:'survivedPoisoning',message:'nameSurvivedThePoison',color:'#76ead6'},
  sparedStab:{title:'escapedTheSerialKiller',message:'survivedKnifeMessage',color:'#76ead6'},
  poison:{title:'Poison',message:'poisonDeathMessage',color:'#d6a2ff'},
  stab:{title:'knifeAttack',message:'knifeDeathMessage',color:'#ff9587'},
  detained:{title:'Detained',message:'nameIsDetainedTonight',color:'#a7caff'},
  hanged:{title:'Hanged',message:'theVillageVotedToHangName',color:'#ffb482'},
  execution:{title:'Execution',message:'nameWasExecutedInDetention',color:'#ffb482'},
  heartbreak:{title:'Heartbreak',message:'nameDiedOfHeartbreak',color:'#ff97c3'},
  shot:{title:'hunterShotTitle',message:'nameWasShotByAHunter',color:'#ffb482'},
  revived:{title:'Revival',message:'nameReturnedToLife',color:'#76ead6'},
  silence:{title:'Silenced',message:'nameCannotSpeakOrSendMessages',color:'#a7caff'},
  quiet:{title:'quietNight',message:'nobodyDiedLastNight',color:'#ffda9d'}
} as const satisfies Record<string,{title:TextKey,message:TextKey,color:string}>
export type NightEvent={kind:keyof typeof outcomes,target:number,role?:Role}
export const eventSeconds=5

const deathCauses:Partial<Record<NightEvent['kind'],TextKey>>={
  bite:'aWolfBite',stab:'knifeCause',poison:'poisonCause',
  execution:'executionInDetention',shot:'shotCause',heartbreak:'heartbreak',hanged:'hanging'
}

const survivedAttacks:Partial<Record<NightEvent['kind'],TextKey>>={
  sparedBite:'beingBittenByWolves',sparedStab:'beingAttackedByTheSerialKiller',sparedPoison:'beingPoisonedByTheWitch'
}

type ReportCard={target:number,kinds:NightEvent['kind'][],role?:Role}
export function reportCards(events:NightEvent[]){
  const cards:ReportCard[]=[]
  const deaths=new Map<number,ReportCard>()
  const escapes=new Map<number,ReportCard>()
  for(const {target,kind,role} of events){
    const group=survivedAttacks[kind]?escapes:deathCauses[kind]?deaths:undefined
    const existing=group?.get(target)
    if(existing){
      if(!existing.kinds.includes(kind))existing.kinds.push(kind)
      if(role)existing.role=role
      continue
    }
    const card={target,kinds:[kind],role}
    cards.push(card)
    group?.set(target,card)
  }
  return cards
}

export function reportTitle(kinds:NightEvent['kind'][]):TextKey{
  if(kinds.length===1)return outcomes[kinds[0]].title
  return survivedAttacks[kinds[0]]?'Survived':'causesOfDeath'
}

export function reportMessage(kinds:NightEvent['kind'][]){
  if(kinds.length===1)return {message:outcomes[kinds[0]].message}
  if(survivedAttacks[kinds[0]])return {
    message:'nameSurvivedCauses' as const,causes:kinds.map(kind=>survivedAttacks[kind]!)
  }
  return {message:'nameDiedFromCauses' as const,causes:kinds.map(kind=>deathCauses[kind]!)}
}

// Keep report order and show each distinct outcome once per player.
export function nightBadges(events:NightEvent[],prisoner?:number){
  const badges:Record<number,NightEvent['kind'][]>={}
  function add(target:number,kind:NightEvent['kind']){
    const kinds=badges[target]??=[]
    if(!kinds.includes(kind))kinds.push(kind)
  }
  for(const {target,kind} of events)if(target>=0)add(target,kind)
  if(prisoner!=null)add(prisoner,'detained')
  return badges
}

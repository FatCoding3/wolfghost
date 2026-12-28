import type {Role} from './deck.ts'
import type {TextKey} from './i18n.ts'

// Only outcomes are public. Never include who acted or why a bite failed.
export const outcomes={
  sparedBite:{title:'Survived the bite',message:'{name} survived a wolf bite.',color:'#76ead6'},
  bite:{title:'Fatal bite',message:'{name} was killed by the wolves.',color:'#ff9587'},
  sparedPoison:{title:'Survived poisoning',message:'{name} survived the poison.',color:'#76ead6'},
  sparedStab:{title:'Escaped the Serial Killer',message:'{name} survived the Serial Killer’s attack.',color:'#76ead6'},
  poison:{title:'Poison',message:'{name} died from the Witch’s poison.',color:'#d6a2ff'},
  stab:{title:'Knife attack',message:'{name} was killed by the Serial Killer.',color:'#ff9587'},
  detained:{title:'Detained',message:'{name} is detained tonight.',color:'#a7caff'},
  hanged:{title:'Hanged',message:'The village voted to hang {name}.',color:'#ffb482'},
  execution:{title:'Execution',message:'{name} was executed in detention.',color:'#ffb482'},
  heartbreak:{title:'Heartbreak',message:'{name} died of heartbreak.',color:'#ff97c3'},
  shot:{title:'Hunter’s shot',message:'{name} was shot by a Hunter.',color:'#ffb482'},
  revived:{title:'Revival',message:'{name} returned to life.',color:'#76ead6'},
  silence:{title:'Silenced',message:'{name} cannot speak or send messages today.',color:'#a7caff'},
  quiet:{title:'Quiet night',message:'Nobody died last night.',color:'#ffda9d'}
} as const satisfies Record<string,{title:TextKey,message:TextKey,color:string}>
export type NightEvent={kind:keyof typeof outcomes,target:number,role?:Role}
export const eventSeconds=5

const deathCauses:Partial<Record<NightEvent['kind'],TextKey>>={
  bite:'a wolf bite',stab:'the Serial Killer’s knife',poison:'the Witch’s poison',
  execution:'execution in detention',shot:'a Hunter’s shot',heartbreak:'heartbreak',hanged:'hanging'
}

const survivedAttacks:Partial<Record<NightEvent['kind'],TextKey>>={
  sparedBite:'being bitten by wolves',sparedStab:'being attacked by the Serial Killer',sparedPoison:'being poisoned by the Witch'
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
  return survivedAttacks[kinds[0]]?'Survived':'Causes of death'
}

export function reportMessage(kinds:NightEvent['kind'][]){
  if(kinds.length===1)return {message:outcomes[kinds[0]].message}
  if(survivedAttacks[kinds[0]])return {
    message:'{name} survived {causes}.' as const,causes:kinds.map(kind=>survivedAttacks[kind]!)
  }
  return {message:'{name} died from {causes}.' as const,causes:kinds.map(kind=>deathCauses[kind]!)}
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

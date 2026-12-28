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
  detained:{title:'Detained',message:'{name} was detained overnight.',color:'#a7caff'},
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

// A death takes precedence over a blocked attack or silence.
export function nightBadges(events:NightEvent[]){
  const badges:Record<number,NightEvent['kind']>={}
  for(const {target,kind} of events){
    if(target>=0&&(!badges[target]||kind!=='silence'))badges[target]=kind
  }
  return badges
}

import type {Role} from './deck.ts'
import type {NightEvent} from './nightEvents.ts'

export function inspectionIcon(role:Role|'Undealt'){
  switch(role){
    case 'Seer':return 'prediction'
    case 'Fortune Teller':return 'fortune'
    case 'Wolf Mage':return 'wolfMage'
    case 'Hound':return 'hound'
    default:return 'notice'
  }
}
export type StatusIcon=NightEvent['kind']|ReturnType<typeof inspectionIcon>|'holy-water'|'disconnected'|'ballot'|'remedy'|'couple'

export function actionIcon(role:Role|'Undealt'):StatusIcon{
  switch(role){
    case 'Wolf Mage':
    case 'Alpha Wolf':
    case 'Werewolf':return 'bite'
    case 'Guardian':return 'sparedBite'
    case 'Priest':return 'holy-water'
    case 'Witch':return 'poison'
    case 'Hunter':return 'shot'
    case 'Serial Killer':return 'stab'
    case 'Officer':return 'execution'
    case 'Medium':return 'revived'
    case 'Enchanter':return 'silence'
    default:return inspectionIcon(role)
  }
}

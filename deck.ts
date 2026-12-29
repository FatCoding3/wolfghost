export const roles=['Werewolf','Wolf Mage','Villager','Seer','Guardian','Witch','Mayor','Jester','Cupid','Medium','Hunter','Enchanter','Missionary','Alpha Wolf','Serial Killer','Officer','Priest','Fortune Teller','Hound'] as const
export type Role=typeof roles[number]
export type Deck=Record<Role,number>
export function comparesPair(role:Role|'Undealt'){return role==='Fortune Teller'||role==='Hound'}
export function isWolf(role:Role){return role==='Werewolf'||role==='Wolf Mage'||role==='Alpha Wolf'}
function originalTeam(role:Role):'Wolf team'|'Independent'|'Village team'{
  return isWolf(role)?'Wolf team':role==='Jester'||role==='Missionary'||role==='Serial Killer'?'Independent':'Village team'
}
// Independent is a display category. Each independent player starts alone.
export function team(role:Role,partner?:Role):ReturnType<typeof originalTeam>|'Lovers team'{
  const side=originalTeam(role)
  if(partner&&(side==='Independent'||side!==originalTeam(partner)))return 'Lovers team'
  return side
}
export const readings=['Good','Evil','Unknown'] as const
export function seerResult(role:Role,partner?:Role):typeof readings[number]{
  const side=team(role,partner)
  if(side==='Independent'||side==='Lovers team')return 'Unknown'
  if(role==='Wolf Mage')return 'Unknown'
  if(isWolf(role))return 'Evil'
  return ['Witch','Hunter','Officer'].includes(role)?'Unknown':'Good'
}
export function emptyDeck():Deck{
  return {Werewolf:0,'Wolf Mage':0,Seer:0,Villager:0,Guardian:0,Witch:0,Mayor:0,Jester:0,Cupid:0,Medium:0,Hunter:0,Enchanter:0,Missionary:0,'Alpha Wolf':0,'Serial Killer':0,Officer:0,Priest:0,'Fortune Teller':0,Hound:0}
}
export const minimum=5, maximum=16
export const defaultDurations={Pairing:30,Lovers:30,Hunt:60,Discussion:300,Nomination:30,Voting:30,Shot:30}
export const maxSeconds=3600
export type Setup={bots:number,custom:Deck|null,durations:typeof defaultDurations}


export function plannedSize(setup:Setup,humans:number){
  return Math.max(minimum,humans+setup.bots)
}
export function recommend(n:number):Deck{
  // One hunt per night, even when several wolves survive.
  const wolves=n<=7?1:n<=11?2:3
  return {...emptyDeck(),Werewolf:wolves,Seer:1,Villager:n-wolves-1}
}
export function total(deck:Deck){
  return roles.reduce((sum,role)=>sum+deck[role],0)
}
export function deckError(deck:Deck,n:number){
  if(roles.some(role=>!Number.isInteger(deck[role])||deck[role]<0)||total(deck)!==n)
    return 'invalidDeckSize' as const
  if(deck.Cupid>1)return 'tooManyCupids' as const
  const wolves=roles.filter(isWolf).reduce((sum,role)=>sum+deck[role],0)
  if(wolves<1||wolves*2>=n)return 'invalidWolfCount' as const
  return null
}
export function setupError(setup:Setup,humans:number){
  const n=plannedSize(setup,humans)
  if(!Number.isInteger(n)||n<minimum||n>maximum||!Number.isInteger(setup.bots)||setup.bots<0||humans+setup.bots>n)
    return 'tooManyPlayers' as const
  for(const key of Object.keys(defaultDurations) as (keyof typeof defaultDurations)[]){
    const value=setup.durations?.[key]
    if(!Number.isInteger(value)||value<1||value>maxSeconds)return 'invalidDuration' as const
  }
  return deckError(setup.custom??recommend(n),n)
}
export function ready(setup:Setup,humans:number){
  return !setupError(setup,humans)&&humans+setup.bots===plannedSize(setup,humans)
}

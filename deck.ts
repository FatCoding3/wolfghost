export const roles=['Werewolf','Wolf Mage','Villager','Seer','Guardian','Witch','Mayor','Jester','Cupid','Medium','Hunter','Enchanter','Missionary','Alpha Wolf','Serial Killer','Officer','Priest'] as const
export type Role=typeof roles[number]
export type Deck=Record<Role,number>
export const descriptions={
  Werewolf:'Each night, vote to bite any living player, including yourself or another wolf.',
  'Wolf Mage':'Vote to bite any living player, including yourself or another wolf. The Seer sees you as Unknown.',
  Villager:'Find wolves through discussion and voting.',
  Seer:'Inspect one other player each night. You immediately see Good, Evil or Unknown.',
  Guardian:'Protect yourself or another player from wolf bites, poison and the Serial Killer. Choose a different player the next night.',
  Witch:'Choose whether to heal at the start of the shared night turn. One potion saves one player from bites, knife attacks or poison, in that order of priority. It is spent only on a rescue. Poison yourself or another player, even on the same night. One of each per game.',
  Hunter:'If you die at night or are hanged by day, you may shoot a survivor before the results are announced. No shot if you die in detention.',
  Enchanter:'Silence yourself or another player for the next day, blocking voice and text chat.',
  Missionary:'Recruit yourself or another player each night. Win alone if you survive and all other survivors have joined. Members keep their roles and win conditions.',
  'Alpha Wolf':'Vote to bite any living player, including yourself or another wolf. Your vote counts twice. Daytime votes count once.',
  'Serial Killer':'Kill one player each night. You cannot target yourself. Wolf bites cannot kill you. Win alone as the last survivor.',
  Mayor:'Your exile vote counts twice.',
  Cupid:'On the first night, pair two players, including yourself if you wish.',

  Medium:'Talk to ghosts during the shared night turn. Once per game, revive a ghost at dawn. You cannot revive yourself.',
  Priest:'Once per game during discussion, nomination or voting, throw holy water at a player. You cannot target yourself. A wolf dies. Otherwise you die of shame.',
  Officer:'During discussion, nomination or voting, choose tonight’s prisoner. You cannot detain yourself. Two uses per game, never the same person on consecutive nights. Question them privately during the shared turn. They cannot act and only you can kill them.',
  Jester:'Win alone if the village votes you out on any day. Other deaths do not count.'
} as const satisfies Record<Role,string>
export function isWolf(role:Role){return role==='Werewolf'||role==='Wolf Mage'||role==='Alpha Wolf'}
export function team(role:Role):'Wolf team'|'Independent'|'Village team'{
  return isWolf(role)?'Wolf team':role==='Jester'||role==='Missionary'||role==='Serial Killer'?'Independent':'Village team'
}
export const readings=['Good','Evil','Unknown'] as const
export function seerResult(role:Role,partner?:Role):typeof readings[number]{
  if(team(role)==='Independent'||(partner&&team(role)!==team(partner)))return 'Unknown'
  if(role==='Wolf Mage')return 'Unknown'
  if(isWolf(role))return 'Evil'
  return ['Witch','Hunter','Officer'].includes(role)?'Unknown':'Good'
}
export function emptyDeck():Deck{
  return {Werewolf:0,'Wolf Mage':0,Seer:0,Villager:0,Guardian:0,Witch:0,Mayor:0,Jester:0,Cupid:0,Medium:0,Hunter:0,Enchanter:0,Missionary:0,'Alpha Wolf':0,'Serial Killer':0,Officer:0,Priest:0}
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
    return 'Deal exactly one card per player.' as const
  if(deck.Cupid>1)return 'Only one Cupid can pair the lovers.' as const
  const wolves=roles.filter(isWolf).reduce((sum,role)=>sum+deck[role],0)
  if(wolves<1||wolves*2>=n)return 'Wolves must have at least one card and fewer than half the seats.' as const
  return null
}
export function setupError(setup:Setup,humans:number){
  const n=plannedSize(setup,humans)
  if(!Number.isInteger(n)||n<minimum||n>maximum||!Number.isInteger(setup.bots)||setup.bots<0||humans+setup.bots>n)
    return 'Too many players for this game size.' as const
  for(const key of Object.keys(defaultDurations) as (keyof typeof defaultDurations)[]){
    const value=setup.durations?.[key]
    if(!Number.isInteger(value)||value<1||value>maxSeconds)return 'Enter whole seconds from 1 to 3600.' as const
  }
  return deckError(setup.custom??recommend(n),n)
}
export function ready(setup:Setup,humans:number){
  return !setupError(setup,humans)&&humans+setup.bots===plannedSize(setup,humans)
}

import {inspectionResult,translate} from './i18n.ts'
import {eventSeconds,reportCards,type NightEvent} from './nightEvents.ts'
import {sameName,validProfile,type Animal} from './profiles.ts'
import {defaultDurations,emptyDeck,isWolf,comparesPair,team,seerResult,deckError,plannedSize,ready,recommend,roles as cardTypes, type Role,type Setup} from './deck.ts'
export const names = ['Rowan','Ash','Willow','Briar','Sage','Hazel','Flint','Ivy','Ember','Rune','Fern','Atlas','Luna','Pine','Vale','Echo']
export const seats = names.map((_,i)=>i)
export const spare=-1
export const count = seats.length
export type Phase = 'Lobby'|'Reveal'|'Night'|'Discussion'|'Nomination'|'Voting'|'Village wins'|'Wolves win'|'Jester wins'|'Hunter shot'|'Missionary wins'|'Serial Killer wins'|'Lovers win'|'Draw'
// Seat pairs are unordered. Only the host keeps these traces.
const pairKey=(a:number,b:number)=>Math.min(a,b)*count+Math.max(a,b)
const pick = (a:number[]) => a[Math.floor(Math.random()*a.length)]

// Fisher–Yates. Reject the incomplete range so every swap is equally likely.
function shuffle<T>(items:T[]){
  const random=new Uint32Array(1)
  const range=2**32
  for(let size=items.length;size>1;size--){
    const limit=range-range%size
    do{crypto.getRandomValues(random)}while(random[0]>=limit)
    const j=random[0]%size
    const last=items[size-1]
    items[size-1]=items[j]
    items[j]=last
  }
}

export function finished(p:Phase){return p==='Wolves win'||p==='Village wins'||p==='Jester wins'||p==='Missionary wins'||p==='Serial Killer wins'||p==='Lovers win'||p==='Draw'}
export function openRoom(p:Phase){return p==='Lobby'||finished(p)}
type NightStep='Pairing'|'Lovers'|'Hunt'
export type Channel='Interrogation'|'Everyone'|'Ghosts'|'Pack'|'Lovers'|'Silent'|'Village'

export class Match {
  phase:Phase='Lobby'
  names=[...names]
  looks=seats.map(color=>({animal:'Fox' as Animal,color}))
  resetProfile(id:number){
    this.names[id]=names.find(n=>!this.names.some((v,i)=>i!==id&&sameName(n,v)))!
    this.looks[id]={animal:'Fox',color:id}
  }
  setProfile(id:number,profile:unknown){
    if(this.phase!=='Lobby'||!this.roster.includes(id)||this.bots.includes(id)||!validProfile(profile))return false
    const {name,animal,color}=profile
    const taken=this.names.findIndex(n=>sameName(n,name))
    if(taken!==-1&&taken!==id){
      if(this.roster.includes(taken))return false
      this.names[taken]=this.names[id]
    }
    this.names[id]=name
    this.looks[id]={animal,color}
    return true
  }
  roster=[...seats]
  bots:number[]=[]
  setup:Setup={durations:{...defaultDurations},bots:0,custom:null}
  deck=recommend(count)
  roles:Role[]=seats.map(()=>'Villager')
  alive=seats.map(()=>true)
  secrets=seats.map(()=>'')
  private traces=new Set<number>()
  private previousTraces=new Set<number>()
  private lastTrail=new Map<number,number>()
  private firstComparison=new Map<number,number>()
  private inspectedNight=seats.map(()=>-1)
  protectedLastNight=new Map<number,number>()
  private healing=new Map<number,boolean>()
  private spentHeal=new Set<number>()
  private spentPoison=new Set<number>()
  private absent=new Set<number>()
  private revived:number[]=[]
  private nightEvents:NightEvent[]=[]
  private dayEvents:NightEvent[]=[]
  private readers=new Set<number>()
  private spentWater=new Set<number>()
  // These deaths are public immediately, independently of the dawn/dusk reports.
  private instantDeaths:{day:number,night:boolean,target:number,kind:'holy-water'|'disconnected'|'heartbreak'|'shot',wolf?:boolean}[]=[]
  private waterResult?:{victim:number,wolf:boolean}
  private interrupted?:{phase:Phase,remaining:number,news:string,choices:Map<number,number>,skips:Set<number>,humans:number[]}
  private spentRevive=new Set<number>()
  private scheduled=new Map<number,number>()
  private arrests=new Map<number,{day:number,target:number,used:number}>()
  private prisoners=new Map<number,number>()
  private officers=new Map<number,number>()
  private silenced=new Set<number>()
  private recruits=new Map<number,Set<number>>()
  private hunters:number[]=[]
  private shotHunters=new Set<number>()
  private afterShots:'Discussion'|'Night'='Discussion'
  private winner=-1
  day=1
  nightStep:NightStep='Hunt'
  lovers:number[]=[]
  linkedDeath=-1
  exileVotes=new Map<number,Set<number>>()
  nominees:number[]=[]
  accused=-1
  choices=new Map<number,number>()
  pointing=new Map<number,number>()
  private skips=new Set<number>()
  private waitingForReady=new Set<number>()
  news=translate('en','inviteFriendsToTheLobby')
  deadline=0
  token=Date.now()
  // A final shot has its own controls, but stays in the period of death.
  // Holy water interrupts daytime even though it also resumes Discussion.
  get isNight(){
    return this.phase==='Night'||(this.phase==='Hunter shot'&&this.afterShots==='Discussion'&&!this.interrupted)
  }
  get living(){return this.roster.filter(i=>this.alive[i])}
  wolf(i:number){return isWolf(this.roles[i])}
  channel(i:number):Channel{
    if(this.phase==='Reveal')return 'Silent'
    if(openRoom(this.phase))return 'Everyone'
    if(!this.alive[i])return 'Ghosts'
    if(!this.isNight)return 'Village'
    if(this.phase==='Hunter shot')return 'Silent'
    if(this.nightStep==='Lovers'&&this.lovers.includes(i))return 'Lovers'
    if(this.nightStep!=='Hunt')return 'Silent'
    if(this.partner(i)!=null)return 'Interrogation'
    if(this.roles[i]==='Medium')return 'Ghosts'
    return this.wolf(i)?'Pack':'Silent'
  }
  private partner(i:number){return this.prisoners.get(i)??this.officers.get(i)}
  get mediumChatOpen(){
    return this.phase==='Night'&&this.nightStep==='Hunt'&&this.living.some(i=>this.channel(i)==='Ghosts')
  }
  sameChannel(a:number,b:number){
    const channel=this.channel(a)
    return channel===this.channel(b)&&(channel!=='Interrogation'||a===b||this.partner(a)===b)
  }
  canHear(listener:number,speaker:number){
    if(!this.allowed(speaker))return false
    const source=this.channel(speaker)
    // Ghosts can listen to the village without broadcasting back to it.
    return this.sameChannel(listener,speaker)||(source==='Village'&&!this.alive[listener])
  }
  masksVoice(speaker:number,listener:number){
    return this.channel(speaker)==='Interrogation'&&this.prisoners.get(speaker)===listener
  }
  chatMessage(i:number,text:string){
    const channel=this.channel(i)
    // A nameless prefix lets each client localize the Officer label.
    const sender=channel==='Interrogation'&&this.prisoners.has(i)?'':' '+this.names[i]
    return '['+channel+']'+sender+': '+text.slice(0,200)
  }
  seesMotion(viewer:number,actor:number){
    if(viewer===actor)return true
    if(!this.isNight)return this.alive[actor]||!this.alive[viewer]
    if(this.officers.get(viewer)===actor)return false
    const group=this.channel(viewer)
    return group!=='Silent'&&this.sameChannel(viewer,actor)
  }
  allowed(i:number){
    if(!this.alive[i])return true
    if(this.phase==='Hunter shot'||this.isSilenced(i))return false
    if(this.phase==='Voting')return this.accused===i
    return this.phase!=='Nomination'&&this.channel(i)!=='Silent'
  }
  configure(humans:number[],setup:Setup){
    if(this.phase!=='Lobby')return
    this.setup=setup.custom?{...setup,custom:{...emptyDeck(),...setup.custom}}:setup
    this.bots=seats.filter(i=>!humans.includes(i)).reverse().slice(0,setup.bots)
    this.roster=[...humans,...this.bots]
    this.alive=seats.map(i=>this.roster.includes(i))
    this.deck=this.setup.custom??recommend(plannedSize(setup,humans.length))
  }
  start(){
    const n=this.roster.length
    if(this.phase!=='Lobby'||!ready(this.setup,n-this.bots.length)||deckError(this.deck,n))return false
    const players=[...this.roster]
    const cards=cardTypes.flatMap(role=>Array<Role>(this.deck[role]).fill(role))
    shuffle(players)
    shuffle(cards)
    for(let i=0;i<n;i++)this.roles[players[i]]=cards[i]
    this.waitingForReady=new Set(this.roster.filter(id=>!this.bots.includes(id)))
    this.enter('Reveal','',0)
    this.beginIfReady()
    return true
  }
  confirmReady(id:number,token:number){
    if(this.phase!=='Reveal'||token!==this.token||!this.waitingForReady.delete(id))return false
    this.beginIfReady()
    return true
  }
  private beginIfReady(){
    if(this.waitingForReady.size)return
    // A player leaving after the deal can decide the match or remove Cupid.
    if(this.absent.size&&this.checkWinner())return
    if(this.living.some(id=>this.roles[id]==='Cupid'))this.night('Pairing')
    else this.beforeHunt()
  }
  private night(step:NightStep,news=''){
    this.nightStep=step
    this.enter('Night',news,this.setup.durations[step])
    // Sharing a private channel leaves a trace even if nobody speaks.
    for(const a of this.roster){
      if(this.channel(a)==='Silent')continue
      for(const b of this.roster)if(a<b&&this.sameChannel(a,b))this.traces.add(pairKey(a,b))
    }
  }
  private nightTurns(news=''){
    // Resolve overlaps at dusk, before the private Lovers turn. Interrogation
    // and the charge still start with the shared hunt.
    const paired=new Set<number>()
    for(const [id,target] of this.scheduled){
      if(!this.alive[id]||!this.alive[target]||paired.has(id)||paired.has(target)){
        this.scheduled.delete(id)
        continue
      }
      paired.add(id)
      paired.add(target)
      this.dayEvents.push({kind:'detained',target})
    }
    const together=this.lovers.length===2&&this.lovers.every(id=>this.alive[id])
    if(together)this.night('Lovers',news)
    else this.beforeHunt(news)
  }
  private daytime(){
    return this.phase==='Discussion'||this.phase==='Nomination'||this.phase==='Voting'
  }
  private dayTargets(id:number){
    if(!this.daytime()||!this.alive[id])return []
    if(this.canThrow(id))return this.living.filter(i=>i!==id)
    const last=this.arrests.get(id)
    if(this.roles[id]!=='Officer'||this.scheduled.has(id)||(last?.used??0)>=2)return []
    return this.living.filter(i=>i!==id&&(last?.day!==this.day||last.target!==i))
  }
  scheduleDetention(id:number,target:number,token:number){
    if(token!==this.token||Date.now()>=this.deadline||this.roles[id]!=='Officer'||!this.dayTargets(id).includes(target))return false
    this.scheduled.set(id,target)
    return true
  }
  private beforeHunt(news=''){
    for(const [id,target] of this.scheduled){
      this.traces.add(pairKey(id,target))
      this.prisoners.set(id,target)
      this.officers.set(target,id)
      this.arrests.set(id,{day:this.day,target,used:(this.arrests.get(id)?.used??0)+1})
    }
    this.scheduled.clear()
    this.night('Hunt',news)
  }
  private isSilenced(i:number){
    return this.alive[i]&&this.silenced.has(i)&&['Discussion','Nomination','Voting'].includes(this.phase)
  }
  private eliminateNow(target:number,kind:'holy-water'|'disconnected'|'shot',wolf?:boolean){
    const period={day:this.day,night:this.isNight}
    this.linkedDeath=-1
    this.eliminate(target,kind==='disconnected')
    this.instantDeaths.push({...period,target,kind,wolf})
    if(this.linkedDeath>=0)this.instantDeaths.push({...period,target:this.linkedDeath,kind:'heartbreak'})
  }
  private eliminate(id:number,disconnect=false){
    if(!disconnect&&!this.officers.has(id)&&this.roles[id]==='Hunter')this.hunters.push(id)
    this.alive[id]=false
    for(const [officer,target] of this.scheduled){
      if(id===officer||id===target)this.scheduled.delete(officer)
    }
    if(this.lovers.length===2&&this.lovers.includes(id)&&!(this.phase==='Night'&&this.nightStep==='Pairing')){
      const other=this.lovers.find(j=>this.alive[j])
      if(other!=null&&(disconnect||!this.officers.has(other))){this.linkedDeath=other;this.eliminate(other,disconnect)}
    }
  }
  disconnect(id:number,humans:number[]){
    if(this.phase==='Lobby'){
      this.resetProfile(id)
      this.configure(humans,this.setup)
      return
    }
    this.skips.delete(id)
    this.finishReport(id,this.token)
    this.absent.add(id)
    if(this.phase==='Reveal'){
      this.waitingForReady.delete(id)
      this.eliminateNow(id,'disconnected')
      this.beginIfReady()
      return
    }
    for(const [actor,target] of this.choices){
      if(target===id){this.choices.delete(actor);this.pointing.delete(actor)}
    }
    if(finished(this.phase))return
    if(this.phase==='Hunter shot'){
      const active=this.hunters[0]
      this.hunters=this.hunters.filter(h=>h!==id)
      if(this.alive[id])this.eliminateNow(id,'disconnected')
      if(active===id||!this.living.length)this.resolveDeaths(this.afterShots,this.news)
      return
    }
    if(!this.alive[id]){
      this.advanceIfReady(humans)
      return
    }
    this.eliminateNow(id,'disconnected')
    for(const [officer,prisoner] of this.prisoners){
      if(!this.alive[officer]||!this.alive[prisoner]){
        this.prisoners.delete(officer)
        this.officers.delete(prisoner)
      }
    }
    for(const [actor,target] of this.firstComparison){
      if(!this.alive[actor]||!this.alive[target])this.firstComparison.delete(actor)
    }
    for(const [i,target] of this.choices){
      if(!this.alive[i]||(target!==spare&&!this.alive[target]&&!this.targets(i).includes(target)))this.choices.delete(i)
    }
    for(const [actor,target] of this.pointing){
      if(!this.alive[actor]||!this.alive[target]&&!this.targets(actor).includes(target))this.pointing.delete(actor)
    }
    if(this.checkWinner())return
    if(this.phase==='Night'&&this.nightStep==='Pairing'){
      this.lovers=this.lovers.filter(j=>this.alive[j])
      if(this.roles[id]==='Cupid'){this.lovers=[];this.beforeHunt()}
    }else if(this.phase==='Night'&&this.nightStep==='Lovers'&&this.lovers.includes(id)){
      this.beforeHunt()
    }else if(this.phase==='Voting'&&!this.alive[this.accused])this.nextBallot()
    this.advanceIfReady(humans)
  }
  private canThrow(id:number){
    return this.daytime()&&
      this.alive[id]&&this.roles[id]==='Priest'&&!this.spentWater.has(id)
  }
  throwWater(id:number,target:number,token:number,humans=this.roster){
    if(token!==this.token||Date.now()>=this.deadline||!this.canThrow(id)||
       !Number.isInteger(target)||id===target||!this.alive[target])return false
    this.spentWater.add(id)
    const wolf=this.wolf(target)
    const victim=wolf?target:id
    this.eliminateNow(victim,'holy-water',wolf)
    if(this.hunters.length){
      // A linked Hunter gets a shot before the interrupted daytime turn resumes.
      this.interrupted={phase:this.phase,remaining:Math.max(1,this.deadline-Date.now()),news:this.news,
        choices:new Map(this.choices),skips:new Set(this.skips),humans}
      this.resolveDeaths('Discussion',this.news)
    }else if(!this.checkWinner())this.continueDay(humans)
    this.waterResult={victim,wolf}
    return true
  }
  private continueDay(humans:number[]){
    for(const [actor,target] of this.choices){
      if(!this.alive[actor]||target!==spare&&!this.alive[target])this.choices.delete(actor)
    }
    for(const [actor,target] of this.pointing){
      if(!this.alive[actor]||!this.alive[target])this.pointing.delete(actor)
    }
    for(const id of this.skips)if(!this.alive[id])this.skips.delete(id)
    if(this.phase==='Voting'&&!this.alive[this.accused])this.nextBallot()
    else this.advanceIfReady(humans)
  }
  private resolveDeaths(next:'Discussion'|'Night',news:string){
    this.news=news
    if(this.hunters.length&&this.living.length){
      this.afterShots=next
      this.enter('Hunter shot',news,this.bots.includes(this.hunters[0])?1:this.setup.durations.Shot)
      return
    }
    if(this.checkWinner())return
    if(this.interrupted){
      const saved=this.interrupted
      this.interrupted=undefined
      this.enter(saved.phase,saved.news,saved.remaining/1000)
      this.choices=saved.choices
      this.skips=saved.skips
      this.continueDay(saved.humans.filter(i=>!this.absent.has(i)))
      return
    }
    if(next==='Discussion')this.enter(next,news,this.setup.durations.Discussion)
    else{
      this.previousTraces=this.traces
      this.traces=new Set()
      this.day++
      this.nightTurns(news)
    }
  }
  private shoot(target?:number){
    const hunter=this.hunters.shift()!
    if(target!=null){
      if(this.isNight)this.traces.add(pairKey(hunter,target))
      if(this.interrupted)this.eliminateNow(target,'shot')
      else{
        const priorLinkedDeath=this.linkedDeath
        this.eliminate(target)
        const events=this.afterShots==='Night'?this.dayEvents:this.nightEvents
        events.push({kind:'shot',target})
        if(this.linkedDeath>=0&&this.linkedDeath!==priorLinkedDeath)
          events.push({kind:'heartbreak',target:this.linkedDeath})
      }
      if(this.hunters.includes(target))this.shotHunters.add(target)
      this.news=translate('en','nameWasShot',this.names[target])
    }
    this.resolveDeaths(this.afterShots,this.news)
  }
  private inLoversTeam(id:number){
    // Cupid can still lose a tentative target during pairing.
    if(this.phase==='Night'&&this.nightStep==='Pairing')return false
    return team(this.roles[id],this.loverRole(id))==='Lovers team'
  }
  private checkWinner(){
    const living=this.living
    // Lovers keep their abilities, but only outsiders can win through their original roles.
    const outsiders=living.filter(id=>!this.inLoversTeam(id))
    const bothAlive=living.length-outsiders.length===2
    if(bothAlive&&living.length===2){
      this.enter('Lovers win',this.news,0)
      return true
    }
    // Detention or revival can leave one lover alive without the other.
    if(!outsiders.length){
      this.enter('Draw',this.news,0)
      return true
    }
    for(const id of outsiders){
      if(this.roles[id]==='Missionary'&&living.every(j=>j===id||this.recruits.get(id)?.has(j))){
        this.winner=id
        this.enter('Missionary wins',this.news,0)
        return true
      }
    }
    const killer=outsiders.find(i=>this.roles[i]==='Serial Killer')
    if(killer!=null){
      if(living.length>1)return false
      this.winner=killer
      this.enter('Serial Killer wins',this.news,0)
      return true
    }
    const wolves=outsiders.filter(i=>this.wolf(i)).length
    if(wolves?wolves*2<living.length:bothAlive)return false
    this.enter(wolves?'Wolves win':'Village wins',this.news,0)
    return true
  }
  enter(p:Phase,news:string,seconds:number){
    this.firstComparison.clear()
    this.skips.clear()
    this.readers.clear()
    if(p!=='Hunter shot')this.shotHunters.clear()
    this.healing.clear()
    if(!this.interrupted)this.waterResult=undefined
    if(p!=='Night'||this.nightStep!=='Hunt'){
      this.officers.clear()
      this.prisoners.clear()
    }
    if(p==='Night')this.nightEvents=[]
    if(p==='Night'||p==='Nomination')this.revived=[]
    this.phase=p; this.news=news;this.choices.clear();this.pointing.clear();this.token++
    this.deadline=seconds?Date.now()+seconds*1000:0
  }
  // Reserve reading time when the host presents the report. The timeout
  // keeps a backgrounded client from holding the table indefinitely.
  beginReport(humans:number[]){
    const events=this.phase==='Discussion'?this.nightEvents:this.phase==='Night'?this.dayEvents:[]
    if(!events.length||this.readers.size)return
    this.readers=new Set(humans.filter(id=>this.roster.includes(id)&&!this.bots.includes(id)))
    if(this.readers.size)this.deadline+=reportCards(events).length*eventSeconds*1000
  }
  finishReport(id:number,token:number){
    if(token!==this.token||!this.readers.delete(id)||this.readers.size)return false
    const duration=this.phase==='Night'?this.nightStep:'Discussion'
    this.deadline=Math.min(this.deadline,Date.now()+this.setup.durations[duration]*1000)
    return true
  }
  private witchTurn(id:number){
    return this.phase==='Night'&&this.nightStep==='Hunt'&&this.alive[id]&&!this.officers.has(id)&&this.roles[id]==='Witch'
  }
  decideHeal(id:number,save:boolean,token:number,humans=this.roster){
    if(token!==this.token||Date.now()>=this.deadline||typeof save!=='boolean'||
      !this.witchTurn(id)||this.spentHeal.has(id)||this.healing.has(id))return false
    this.healing.set(id,save)
    this.advanceIfReady(humans)
    return true
  }
  private skipParticipants(humans:number[]){
    if(!this.deadline||this.phase==='Voting')return []
    const mediumAlive=this.living.some(id=>this.roles[id]==='Medium'&&!this.officers.has(id))
    return humans.filter(id=>{
      if(!this.roster.includes(id)||this.bots.includes(id))return false
      if(this.phase==='Night'){
        if(this.nightStep==='Pairing')return this.alive[id]&&this.roles[id]==='Cupid'&&this.lovers.length<2
        if(this.nightStep==='Lovers')return this.alive[id]&&this.lovers.includes(id)
        if(!this.alive[id])return mediumAlive
        if(this.partner(id)!=null)return true
        if(this.roles[id]==='Medium'||this.wolf(id))return true
        if(this.witchTurn(id)&&!this.spentHeal.has(id)&&!this.healing.has(id))return true
      }else if(this.phase==='Discussion'){
        return this.alive[id]
      }
      return !this.choices.has(id)&&this.targets(id).length>0
    })
  }
  setSkip(id:number,enabled:boolean,token:number,humans:number[]){
    if(token!==this.token||Date.now()>=this.deadline||typeof enabled!=='boolean'||
       this.skips.has(id)===enabled||!this.skipParticipants(humans).includes(id))return false
    if(enabled)this.skips.add(id)
    else this.skips.delete(id)
    this.advanceIfReady(humans)
    return true
  }
  private advanceIfReady(humans:number[]){
    if(!this.deadline)return
    if(this.phase==='Voting'){
      // finishTurn casts any pending bot votes before tallying the ballot.
      if(this.living.every(i=>this.choices.has(i)||this.bots.includes(i)))this.finishTurn()
      return
    }
    if(!this.skips.size)return
    const participants=this.skipParticipants(humans)
    for(const id of this.skips)if(!participants.includes(id))this.skips.delete(id)
    if(this.skips.size&&participants.every(id=>this.skips.has(id)))this.finishTurn()
  }
  eligible(i:number){
    if(this.phase==='Hunter shot')return this.hunters[0]===i
    if(!this.alive[i])return false
    switch(this.phase){
      case 'Voting':return this.alive[this.accused]
      case 'Nomination':return true
      case 'Night':
        if(this.nightStep==='Pairing')return this.roles[i]==='Cupid'&&this.lovers.length<2
        if(this.nightStep!=='Hunt'||this.officers.has(i))return false
        if(this.roles[i]==='Officer')return this.prisoners.has(i)
        if(this.roles[i]==='Medium')return !this.spentRevive.has(i)
        if(this.witchTurn(i))return !this.spentPoison.has(i)
        // A disconnected target can clear the choice after the result was seen.
        if(this.roles[i]==='Hound'&&this.day===1)return false
        if(this.roles[i]==='Seer'||comparesPair(this.roles[i]))return this.inspectedNight[i]!==this.day
        return this.wolf(i)||['Guardian','Enchanter','Missionary','Serial Killer'].includes(this.roles[i])
      default:return false
    }
  }
  targets(i:number){
    if(!this.eligible(i))return []
    if(this.phase==='Voting')return [this.accused]
    if(this.phase==='Night'&&this.nightStep==='Hunt'){
      if(comparesPair(this.roles[i])){
        const first=this.firstComparison.get(i)
        const blocked=this.inspectedNight[i]===this.day-1?this.lastTrail.get(i):undefined
        const players=this.living.filter(j=>j!==i)
        const valid=(a:number,b:number)=>a!==b&&pairKey(a,b)!==blocked
        return players.filter(j=>first==null?players.some(k=>valid(j,k)):valid(first,j))
      }
      if(this.roles[i]==='Medium')return this.roster.filter(j=>!this.alive[j]&&!this.absent.has(j))
      if(this.roles[i]==='Officer')return [this.prisoners.get(i)!]
    }
    return this.living.filter(j=>{
      if(this.phase!=='Night')return true
      if(i===j&&(this.roles[i]==='Seer'||this.roles[i]==='Serial Killer'))return false
      if(this.nightStep==='Pairing')return !this.lovers.includes(j)
      if(this.roles[i]==='Missionary')return !this.recruits.get(i)?.has(j)
      if(this.roles[i]==='Guardian')return j!==this.protectedLastNight.get(i)
      return true
    })
  }
  point(i:number,target:number,token:number){
    if(token!==this.token||Date.now()>=this.deadline||!this.alive[i]||this.choices.has(i))return false
    if(target===-1)return this.pointing.delete(i)
    if(this.phase!=='Discussion'&&
      (!(this.phase==='Night'||this.phase==='Nomination')||!this.targets(i).includes(target)))return false
    if(!Number.isInteger(target)||(this.phase==='Discussion'&&!this.alive[target])||this.pointing.get(i)===target)return false
    this.pointing.set(i,target)
    return true
  }
  private mageTargets(id:number){
    if(this.roles[id]!=='Wolf Mage'||this.phase!=='Night'||this.nightStep!=='Hunt'||
       !this.alive[id]||this.officers.has(id)||this.inspectedNight[id]===this.day)return []
    return this.living.filter(target=>target!==id)
  }
  // A private check never changes the pack's pointing gesture or bite vote.
  detectSnoop(id:number,target:number,token:number){
    if(token!==this.token||Date.now()>=this.deadline||!this.mageTargets(id).includes(target))return false
    this.recordDetection(id,target)
    return true
  }
  private recordDetection(id:number,target:number){
    this.traces.add(pairKey(id,target))
    const snoop=['Seer','Fortune Teller','Hound'].includes(this.roles[target])
    this.secrets[id]=inspectionResult(this.names[target],snoop?'snoopFound':'snoopAbsent')
    this.inspectedNight[id]=this.day
  }
  private loverRole(id:number){
    if(!this.lovers.includes(id))return
    const other=this.lovers.find(j=>j!==id)
    return other==null?undefined:this.roles[other]
  }
  private recordChoice(i:number,target:number){
    if(this.phase==='Night'&&comparesPair(this.roles[i])){
      const first=this.firstComparison.get(i)
      if(first==null){
        this.firstComparison.set(i,target)
        return
      }
      this.firstComparison.delete(i)
      this.traces.add(pairKey(i,first))
      const names=this.names[first]+' & '+this.names[target]
      if(this.roles[i]==='Hound'){
        const pair=pairKey(first,target)
        this.lastTrail.set(i,pair)
        this.secrets[i]=inspectionResult(names,this.previousTraces.has(pair)?'trailFound':'noTrail')
      }else{
        const side=team(this.roles[first],this.loverRole(first))
        const same=side!=='Independent'&&side===team(this.roles[target],this.loverRole(target))
        this.secrets[i]=inspectionResult(names,same?'sameTeam':'differentTeams')
      }
      this.inspectedNight[i]=this.day
    }
    this.choices.set(i,target)
    if(this.phase==='Night'&&!this.wolf(i))this.traces.add(pairKey(i,target))
    if(this.phase==='Night'&&this.nightStep==='Hunt'&&this.roles[i]==='Seer'){
      const result=seerResult(this.roles[target],this.loverRole(target))
      this.secrets[i]=inspectionResult(this.names[target],result)
      this.inspectedNight[i]=this.day
    }
  }
  choose(i:number,v:number,token:number,humans=this.roster){
    if(Date.now()>=this.deadline||token!==this.token||this.choices.has(i))return false
    if(this.phase==='Voting'){
      if(!this.eligible(i)||(v!==spare&&v!==this.accused))return false
    }else if(!this.targets(i).includes(v))return false
    if(this.phase==='Hunter shot'){this.shoot(v);return true}
    if(this.phase==='Night')this.pointing.set(i,v)
    else this.pointing.delete(i)
    if(this.phase==='Night'&&this.nightStep==='Pairing'){
      this.lovers.push(v)
      if(this.lovers.length===2){
        this.finishTurn()
        return true
      }
    }else this.recordChoice(i,v)
    this.advanceIfReady(humans)
    return true
  }
  // Only fields available to every viewer belong here, including at night.
  publicState(){
    const shooting=this.phase==='Hunter shot'
    return {
      phase:this.phase,day:this.day,nightStep:this.nightStep,token:this.token,
      instantDeaths:[...this.instantDeaths],
      news:shooting?'':this.news,linkedDeath:shooting?-1:this.linkedDeath,waterResult:this.waterResult,
      dayEvents:this.phase==='Night'||finished(this.phase)?this.dayEvents:[],
      nightEvents:this.daytime()||finished(this.phase)||(shooting&&!this.isNight)?this.nightEvents:[],
      confirmedNominations:this.phase==='Nomination'?[...this.choices.keys()]:[],
      nominees:this.phase==='Voting'?this.nominees.filter(j=>this.alive[j]):[],
      accused:this.accused
    }
  }
  visibleActions(visibleMotion:number[]){
    // Night gestures are visible only in the active group.
    const actions:Record<number,number>={}
    const publicChoices=this.phase==='Nomination'||this.phase==='Voting'
    for(const [actor,target] of this.pointing){
      if(visibleMotion.includes(actor))actions[actor]=target
    }
    if(publicChoices)for(const [actor,target] of this.choices)actions[actor]=target
    const visibleSkips=visibleMotion.filter(actor=>this.skips.has(actor))
    return {actions,visibleSkips}
  }
  view(i:number,humans:number[],online:boolean){
    const shooting=this.phase==='Hunter shot'
    const myShot=shooting&&this.hunters[0]===i
    const shotByHunter=shooting&&this.shotHunters.has(i)&&this.hunters.includes(i)
    const pairing=this.phase==='Night'&&this.nightStep==='Pairing'
    const couple=this.roles[i]==='Cupid'||(!pairing&&this.lovers.includes(i))?[...this.lovers]:[]
    const partnerId=couple.includes(i)?couple.find(id=>id!==i):undefined
    const partner=partnerId===undefined?undefined:{id:partnerId,role:this.roles[partnerId]}
    const visibleMotion=this.roster.filter(actor=>this.seesMotion(i,actor))
    const participants=this.skipParticipants(humans)
    const results=finished(this.phase)?this.roster.map(id=>{
      const role=this.roles[id]
      const side=team(role,this.loverRole(id))
      const partner=this.lovers.includes(id)?this.lovers.find(j=>j!==id):undefined
      const won=side==='Independent'?id===this.winner:
        side==='Lovers team'?this.phase==='Lovers win':
        side==='Wolf team'?this.phase==='Wolves win':this.phase==='Village wins'
      return {id,role,side,partner,won}
    }):undefined
    return {id:i,results,waitingForReady:this.phase==='Reveal'?[...this.waitingForReady]:undefined,names:[...this.names],looks:[...this.looks],visibleMotion,...this.visibleActions(visibleMotion),canSkip:participants.includes(i),skipping:this.skips.has(i),isNight:this.isNight,couple,partner,
      ...this.publicState(),
      mageTargets:this.roles[i]==='Wolf Mage'&&this.phase==='Night'?this.mageTargets(i):undefined,
      dayTargets:this.dayTargets(i),scheduled:this.scheduled.get(i),
      revived:shooting?[]:[...this.revived],interrogation:this.prisoners.get(i),detained:this.officers.has(i),
      arrestsLeft:this.roles[i]==='Officer'&&this.phase!=='Lobby'&&this.alive[i]?2-(this.arrests.get(i)?.used??0):undefined,
      inLoversTeam:this.inLoversTeam(i),
      silenced:this.isSilenced(i),hunter:myShot?i:-1,shotByHunter,winner:this.winner,
      recruits:[...this.recruits.get(i)??[]].filter(j=>this.alive[j]),
      recruited:[...this.recruits.values()].some(group=>group.has(i)),
      roster:this.roster,bots:this.bots,setup:this.setup,deck:this.deck,alive:[...this.alive],humans,online,
      remaining:this.deadline?Math.max(0,this.deadline-Date.now()):0,
      potions:this.witchTurn(i)?{askHeal:!this.spentHeal.has(i)&&!this.healing.has(i),poison:!this.spentPoison.has(i)}:undefined,
      role:this.phase==='Lobby'?'Undealt' as const:this.roles[i],firstComparison:this.firstComparison.get(i),secret:this.secrets[i],inspectedNight:this.inspectedNight[i],
      pack:this.phase!=='Lobby'&&(this.wolf(i)||finished(this.phase))?seats.filter(j=>this.wolf(j)):[],
      mediumChat:!this.alive[i]&&this.mediumChatOpen,
      allowed:this.allowed(i),channel:this.channel(i),choice:this.choices.get(i),targets:this.targets(i)}
  }
  private finishPairing(){
    const candidates=this.living.filter(i=>this.roles[i]!=='Cupid'&&!this.lovers.includes(i))
    while(this.lovers.length<2&&candidates.length){
      this.lovers.push(candidates.splice(Math.floor(Math.random()*candidates.length),1)[0])
    }
    const cupid=this.living.find(id=>this.roles[id]==='Cupid')
    if(cupid!=null)for(const target of this.lovers)this.traces.add(pairKey(cupid,target))
    this.nightTurns()
  }
  private huntTarget(list:number[]){
    if(!list.length)return
    const score=(i:number)=>list.filter(j=>i===j).length
    const best=Math.max(...list.map(score))
    return pick([...new Set(list.filter(i=>score(i)===best))])
  }
  private dawn(){
    this.dayEvents=[]
    this.silenced.clear()
    this.protectedLastNight.clear()
    for(const [id,j] of this.choices){
      if(this.roles[id]==='Enchanter')this.silenced.add(j)
      if(this.roles[id]==='Missionary'){
        const group=this.recruits.get(id)??new Set<number>()
        group.add(j)
        this.recruits.set(id,group)
      }
      if(this.roles[id]==='Guardian')this.protectedLastNight.set(id,j)
    }
    const votes:number[]=[]
    for(const [id,target] of this.choices){
      if(this.wolf(id))votes.push(target)
      if(this.roles[id]==='Alpha Wolf')votes.push(target)
    }
    const prey=this.huntTarget(votes)
    const attacks={bite:new Set<number>(),stab:new Set<number>(),poison:new Set<number>(),execution:new Set<number>()}
    if(prey!=null){
      attacks.bite.add(prey)
      for(const id of this.living)if(this.channel(id)==='Pack')this.traces.add(pairKey(id,prey))
    }
    for(const [id,target] of this.choices){
      if(this.roles[id]==='Witch'){
        this.spentPoison.add(id)
        attacks.poison.add(target)
      }else if(this.roles[id]==='Serial Killer')attacks.stab.add(target)
      else if(this.roles[id]==='Officer'&&this.officers.get(target)===id)attacks.execution.add(target)
    }
    const victims=new Set<number>()
    const protectedPlayers=new Set(this.protectedLastNight.values())
    const healers=this.living.filter(i=>this.healing.get(i))
    const survived={bite:'sparedBite',stab:'sparedStab',poison:'sparedPoison'} as const
    let otherAttack=false
    // One potion covers one player for the whole night. Resolve in priority
    // order so network arrival times never decide which attack type is healed.
    for(const kind of ['bite','stab','poison','execution'] as const){
      for(const target of attacks[kind]){
        if(kind!=='execution'){
          const immune=this.officers.has(target)||(kind==='bite'&&this.roles[target]==='Serial Killer')
          if(!immune&&!protectedPlayers.has(target)&&healers.length){
            const healer=healers.shift()!
            this.spentHeal.add(healer)
            this.traces.add(pairKey(healer,target))
            protectedPlayers.add(target)
          }
          if(immune||protectedPlayers.has(target)){
            this.nightEvents.push({kind:survived[kind],target})
            continue
          }
        }
        this.nightEvents.push({kind,target})
        victims.add(target)
        if(kind!=='bite')otherAttack=true
      }
    }
    for(const target of victims)if(this.alive[target])this.eliminate(target)
    if(this.linkedDeath>=0&&!victims.has(this.linkedDeath))this.nightEvents.push({kind:'heartbreak',target:this.linkedDeath})
    for(const [id,target] of this.choices){
      if(this.roles[id]!=='Medium'||this.alive[target]||this.absent.has(target))continue
      this.spentRevive.add(id)
      this.revived.push(target)
      this.nightEvents.push({kind:'revived',target})
      this.alive[target]=true
    }
    for(const target of this.silenced)if(this.alive[target])this.nightEvents.push({kind:'silence',target})
    if(!this.nightEvents.length)this.nightEvents.push({kind:'quiet',target:-1})
    const names=[...victims].filter(i=>i!==this.linkedDeath).map(i=>this.names[i])
    const news=!names.length?translate('en','nobodyDiedLastNight'):otherAttack?
      translate('en','deathsLastNightName',names.join(', ')):translate('en','nameWasTakenByThePack',names[0])
    this.resolveDeaths('Discussion',news)
  }
  private nextBallot(){
    const index=this.nominees.indexOf(this.accused)
    this.accused=this.nominees.slice(index+1).find(i=>this.alive[i])??-1
    if(this.accused!==-1){
      this.enter('Voting',translate('en','exileNameOrLetThemStay',this.names[this.accused]),this.setup.durations.Voting)
      return
    }
    this.verdict()
  }
  private verdict(){
    const scores=new Map<number,number>()
    for(const [target,voters] of this.exileVotes){
      if(!this.alive[target])continue
      let votes=0
      for(const voter of voters){
        if(this.alive[voter])votes+=this.roles[voter]==='Mayor'?2:1
      }
      scores.set(target,votes)
    }
    const best=Math.max(0,...scores.values())
    const leaders=[...scores.keys()].filter(id=>scores.get(id)===best)
    let news=translate('en','noMajority')
    if(leaders.length===1&&best>this.living.length/2){
      const id=leaders[0]
      // An immediate death can end the last ballot without going through finishTurn.
      this.linkedDeath=-1
      this.eliminate(id)
      this.dayEvents.push({kind:'hanged',target:id})
      if(this.linkedDeath>=0)this.dayEvents.push({kind:'heartbreak',target:this.linkedDeath})
      news=translate('en','theVillageVotedToHangName',this.names[id])
      if(this.roles[id]==='Jester'&&!this.inLoversTeam(id)){
        this.winner=id
        this.enter('Jester wins',news,0)
        return
      }
    }
    this.exileVotes.clear()
    this.nominees=[]
    this.resolveDeaths('Night',news)
  }
  private botChoices(){
    for(const i of this.bots){
      if(this.roles[i]==='Officer'&&this.daytime()){
        const options=this.dayTargets(i)
        if(options.length)this.scheduled.set(i,pick(options))
      }
      if(this.witchTurn(i)){
        if(!this.spentHeal.has(i)&&Math.random()<.5)this.healing.set(i,true)
        if(Math.random()>=.25)continue
      }
      if(this.roles[i]==='Wolf Mage'){
        const suspects=this.mageTargets(i).filter(j=>!this.wolf(j))
        if(suspects.length)this.recordDetection(i,pick(suspects))
      }
      if(this.choices.has(i)||!this.eligible(i))continue
      if(this.phase==='Night'&&this.roles[i]==='Officer'&&this.nightStep==='Hunt'&&Math.random()>=.25)continue
      if(this.phase==='Voting'){
        const ally=this.wolf(i)&&this.wolf(this.accused)
        this.choices.set(i,ally||Math.random()<.5?spare:this.accused)
        continue
      }
      const candidates=this.targets(i).filter(j=>j!==i)
      const options=this.wolf(i)?candidates.filter(j=>!this.wolf(j)):candidates
      if(options.length){
        this.recordChoice(i,pick(options))
        if(this.firstComparison.has(i))this.recordChoice(i,pick(this.targets(i)))
      }
    }
  }
  tick(_humans:number[],now=Date.now()){
    if(this.phase==='Discussion'&&now<this.deadline&&this.deadline-now<=this.setup.durations.Discussion*500){
      const priest=this.bots.find(i=>this.canThrow(i))
      if(priest!=null)return this.throwWater(priest,pick(this.living.filter(i=>i!==priest)),this.token,_humans)
    }
    if((this.phase==='Nomination'||this.phase==='Voting')&&now<this.deadline&&
        this.deadline-now<=this.setup.durations[this.phase]*500){
      const before=this.choices.size
      this.botChoices()
      if(this.choices.size===before)return false
      if(this.phase==='Voting')this.advanceIfReady(_humans)
      return true
    }
    if(!this.deadline||now<this.deadline)return false
    this.finishTurn()
    return true
  }
  private finishTurn(){
    if(this.phase==='Hunter shot'){
      this.shoot(this.bots.includes(this.hunters[0])?pick(this.living):undefined)
      return
    }
    this.linkedDeath=-1
    if(this.phase==='Night'&&this.nightStep==='Pairing'){
      this.finishPairing()
      return
    }
    if(this.phase==='Night'&&this.nightStep==='Lovers'){
      this.beforeHunt()
      return
    }
    this.botChoices()
    switch(this.phase){
      case 'Night':this.dawn();break
      case 'Discussion':this.enter('Nomination',translate('en','nominateASuspect'),this.setup.durations.Nomination);break
      case 'Nomination':
        this.nominees=this.living.filter(i=>[...this.choices.values()].includes(i))
        this.nextBallot()
        break
      case 'Voting':{
        const voters=new Set<number>()
        for(const [id,choice] of this.choices)if(choice===this.accused)voters.add(id)
        this.exileVotes.set(this.accused,voters)
        this.nextBallot()
        break
      }
    }
  }
}
export type View=ReturnType<Match['view']>

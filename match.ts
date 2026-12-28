import {eventSeconds,reportCards,type NightEvent} from './nightEvents.ts'
import {sameName,validProfile,type Animal} from './profiles.ts'
import {defaultDurations,emptyDeck,isWolf,seerResult,deckError,plannedSize,ready,recommend,roles as cardTypes, type Role,type Setup} from './deck.ts'
export const names = ['Rowan','Ash','Willow','Briar','Sage','Hazel','Flint','Ivy','Ember','Rune','Fern','Atlas','Luna','Pine','Vale','Echo']
export const seats = names.map((_,i)=>i)
export const spare=-1
export const count = seats.length
export type Phase = 'Lobby'|'Reveal'|'Night'|'Discussion'|'Nomination'|'Voting'|'Village wins'|'Wolves win'|'Jester wins'|'Hunter shot'|'Missionary wins'|'Serial Killer wins'|'Draw'
const pick = (a:number[]) => a[Math.floor(Math.random()*a.length)]
export function finished(p:Phase){return p==='Wolves win'||p==='Village wins'||p==='Jester wins'||p==='Missionary wins'||p==='Serial Killer wins'||p==='Draw'}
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
  news='Invite friends to the lobby.'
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
  seesMotion(viewer:number,actor:number){
    if(viewer===actor||!this.isNight)return true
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
    const bag=[...this.roster]
    for(const role of cardTypes){
      for(let i=0;i<this.deck[role];i++)
        this.roles[bag.splice(Math.floor(Math.random()*bag.length),1)[0]]=role
    }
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
      this.eliminate(id,true)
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
      if(this.alive[id])this.eliminate(id,true)
      if(active===id||!this.living.length)this.resolveDeaths(this.afterShots,this.news)
      return
    }
    if(!this.alive[id]){
      this.advanceIfReady(humans)
      return
    }
    this.eliminate(id,true)
    for(const [officer,prisoner] of this.prisoners){
      if(!this.alive[officer]||!this.alive[prisoner]){
        this.prisoners.delete(officer)
        this.officers.delete(prisoner)
      }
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
    this.linkedDeath=-1
    this.eliminate(victim)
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
    else{this.day++;this.nightTurns(news)}
  }
  private shoot(target?:number){
    this.hunters.shift()
    if(target!=null){
      this.eliminate(target)
      if(this.hunters.includes(target))this.shotHunters.add(target)
      if(!this.interrupted){
        const events=this.afterShots==='Night'?this.dayEvents:this.nightEvents
        events.push({kind:'shot',target})
        if(this.linkedDeath>=0&&!events.some(e=>e.kind==='heartbreak'&&e.target===this.linkedDeath))
          events.push({kind:'heartbreak',target:this.linkedDeath})
      }
      this.news=this.names[target]+' was shot.'
    }
    this.resolveDeaths(this.afterShots,this.news)
  }
  private checkWinner(){
    const living=this.living
    if(!living.length){
      this.enter('Draw',this.news,0)
      return true
    }
    for(const id of living){
      if(this.roles[id]==='Missionary'&&living.every(j=>j===id||this.recruits.get(id)?.has(j))){
        this.winner=id
        this.enter('Missionary wins',this.news,0)
        return true
      }
    }
    const killer=living.find(i=>this.roles[i]==='Serial Killer')
    if(killer!=null){
      if(living.length>1)return false
      this.winner=killer
      this.enter('Serial Killer wins',this.news,0)
      return true
    }
    const wolves=living.filter(i=>this.wolf(i)).length
    if(wolves&&wolves*2<living.length)return false
    this.enter(wolves?'Wolves win':'Village wins',this.news,0)
    return true
  }
  enter(p:Phase,news:string,seconds:number){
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
        if(this.roles[i]==='Seer')return this.inspectedNight[i]!==this.day
        return this.wolf(i)||['Guardian','Enchanter','Missionary','Serial Killer'].includes(this.roles[i])
      default:return false
    }
  }
  targets(i:number){
    if(!this.eligible(i))return []
    if(this.phase==='Voting')return [this.accused]
    if(this.phase==='Night'&&this.nightStep==='Hunt'){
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
  private recordChoice(i:number,target:number){
    this.choices.set(i,target)
    if(this.phase==='Night'&&this.nightStep==='Hunt'&&this.roles[i]==='Seer'){
      const partner=this.lovers.includes(target)?this.lovers.find(id=>id!==target):undefined
      const result=seerResult(this.roles[target],partner==null?undefined:this.roles[partner])
      this.secrets[i]=this.names[target]+' · '+result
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
    if(this.phase==='Night'&&this.nightStep==='Pairing')this.lovers.push(v)
    else this.recordChoice(i,v)
    this.advanceIfReady(humans)
    return true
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
    // Night gestures are visible only in the active group.
    const actions:Record<number,number>={}
    const publicChoices=this.phase==='Nomination'||this.phase==='Voting'
    for(const [actor,target] of this.pointing){
      if(visibleMotion.includes(actor))actions[actor]=target
    }
    if(publicChoices)for(const [actor,target] of this.choices)actions[actor]=target
    const participants=this.skipParticipants(humans)
    const visibleSkips=visibleMotion.filter(actor=>this.skips.has(actor))
    return {id:i,waitingForReady:this.phase==='Reveal'?[...this.waitingForReady]:undefined,names:[...this.names],looks:[...this.looks],visibleMotion,actions,visibleSkips,canSkip:participants.includes(i),skipping:this.skips.has(i),nightStep:this.nightStep,isNight:this.isNight,couple,partner,linkedDeath:shooting?-1:this.linkedDeath,
      dayEvents:this.phase==='Night'||finished(this.phase)?this.dayEvents:[],
      nightEvents:this.daytime()||finished(this.phase)||
        (shooting&&!this.isNight)?this.nightEvents:[],
      dayTargets:this.dayTargets(i),scheduled:this.scheduled.get(i),waterResult:this.waterResult,
      revived:shooting?[]:[...this.revived],interrogation:this.partner(i),detained:this.officers.has(i),
      arrestsLeft:this.roles[i]==='Officer'&&this.phase!=='Lobby'&&this.alive[i]?2-(this.arrests.get(i)?.used??0):undefined,
      silenced:this.isSilenced(i),hunter:myShot?i:-1,shotByHunter,winner:this.winner,
      recruits:[...this.recruits.get(i)??[]].filter(j=>this.alive[j]),
      recruited:[...this.recruits.values()].some(group=>group.has(i)),
      confirmedNominations:this.phase==='Nomination'?[...this.choices.keys()]:[],
      nominees:this.phase==='Voting'?this.nominees.filter(j=>this.alive[j]):[],
      roster:this.roster,bots:this.bots,setup:this.setup,deck:this.deck,phase:this.phase,day:this.day,news:shooting?'':this.news,alive:[...this.alive],humans,online,
      accused:this.accused,remaining:this.deadline?Math.max(0,this.deadline-Date.now()):0,token:this.token,
      potions:this.witchTurn(i)?{askHeal:!this.spentHeal.has(i)&&!this.healing.has(i),poison:!this.spentPoison.has(i)}:undefined,
      role:this.phase==='Lobby'?'Undealt' as const:this.roles[i],secret:this.secrets[i],inspectedNight:this.inspectedNight[i],
      pack:this.phase!=='Lobby'&&(this.wolf(i)||finished(this.phase))?seats.filter(j=>this.wolf(j)):[],
      allowed:this.allowed(i),channel:this.channel(i),choice:this.choices.get(i),targets:this.targets(i)}
  }
  private finishPairing(){
    const candidates=this.living.filter(i=>this.roles[i]!=='Cupid'&&!this.lovers.includes(i))
    while(this.lovers.length<2&&candidates.length){
      this.lovers.push(candidates.splice(Math.floor(Math.random()*candidates.length),1)[0])
    }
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
    if(prey!=null)attacks.bite.add(prey)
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
            this.spentHeal.add(healers.shift()!)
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
    const news=!names.length?'Nobody died last night.':otherAttack?
      'Deaths last night · '+names.join(', '):names[0]+' was taken by the pack.'
    this.resolveDeaths('Discussion',news)
  }
  private nextBallot(){
    const index=this.nominees.indexOf(this.accused)
    this.accused=this.nominees.slice(index+1).find(i=>this.alive[i])??-1
    if(this.accused!==-1){
      this.enter('Voting','Exile '+this.names[this.accused]+' or let them stay?',this.setup.durations.Voting)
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
    let news='No majority. Nobody was exiled.'
    if(leaders.length===1&&best>this.living.length/2){
      const id=leaders[0]
      this.eliminate(id)
      this.dayEvents.push({kind:'hanged',target:id,role:this.roles[id]})
      if(this.linkedDeath>=0)this.dayEvents.push({kind:'heartbreak',target:this.linkedDeath})
      news=this.names[id]+' was exiled · '+this.roles[id]
      if(this.roles[id]==='Jester'){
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
      if(this.choices.has(i)||!this.eligible(i))continue
      if(this.phase==='Night'&&this.roles[i]==='Officer'&&this.nightStep==='Hunt'&&Math.random()>=.25)continue
      if(this.phase==='Voting'){
        const ally=this.wolf(i)&&this.wolf(this.accused)
        this.choices.set(i,ally||Math.random()<.5?spare:this.accused)
        continue
      }
      const candidates=this.targets(i).filter(j=>j!==i)
      const options=this.wolf(i)?candidates.filter(j=>!this.wolf(j)):candidates
      if(options.length)this.recordChoice(i,pick(options))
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
      case 'Discussion':this.enter('Nomination','Nominate a suspect.',this.setup.durations.Nomination);break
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

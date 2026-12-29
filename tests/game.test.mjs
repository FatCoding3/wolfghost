import {startPlaying} from './start-playing.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {announcement,chatLine,translate} from '../i18n.ts'
import {Match,seats,names,finished} from '../match.ts'
test('16 distinct seats and private roles',()=>{
 const g=new Match()
 startPlaying(g)
 assert.equal(seats.length,16)
 assert.equal(g.roles.filter(r=>r==='Werewolf').length,3)
 assert.equal(g.roles.filter(r=>r==='Seer').length,1)
 for(const i of seats){
  const v=g.view(i,seats,true)
  assert.equal(v.role,g.roles[i])
  assert.equal(v.pack.length,g.wolf(i)?3:0)
  assert.equal(v.targets.length,g.wolf(i)?16:g.roles[i]==='Seer'?15:0)
  assert.ok(!('roles' in v))
 }
})
function expire(g,seconds){
  const remaining=g.deadline-Date.now()
  assert.ok(remaining<=seconds*1000&&remaining>seconds*1000-1000)
  assert.equal(g.tick(g.roster,g.deadline-1),false)
  assert.equal(g.tick(g.roster,g.deadline),true)
}
test('full night, five-minute discussion, nominations and one ballot per nominee',()=>{
  const g=new Match()
  startPlaying(g)
  const [a,b,c]=g.living.filter(i=>g.roles[i]==='Villager')
  const seer=g.roles.indexOf('Seer'),wolf=g.roles.indexOf('Werewolf')
  const token=g.token
  assert.equal(g.phase,'Night')
  assert.equal(g.channel(wolf),'Pack')
  assert.equal(g.channel(seer),'Silent')
  for(const i of seats.filter(i=>g.wolf(i))){
    assert.ok(g.point(i,wolf,token))
    assert.ok(g.choose(i,c,token))
  }
  assert.ok(g.choose(seer,wolf,token))
  expire(g,60)
  assert.equal(g.phase,'Discussion')
  assert.equal(g.day,1)
  assert.equal(g.channel(c),'Ghosts')
  assert.equal(announcement('vi',g.news),names[c]+' đã bị sói cắn.')
  assert.equal(announcement('vi',g.view(seer,seats,true).secret),names[wolf]+' · Ác')
  assert.equal(g.view(wolf,seats,true).secret,'')
  assert.ok(g.living.every(i=>g.allowed(i)&&!g.targets(i).length))
  expire(g,300)
  assert.equal(g.phase,'Nomination')
  assert.ok(!g.choose(b,a,token))
  assert.ok(!g.choose(c,a,g.token))
  for(const i of g.living){
    assert.ok(!g.allowed(i))
    assert.ok(g.choose(i,i===a?b:a,g.token))
    assert.ok(!g.choose(i,b,g.token))
  }
  expire(g,30)
  for(const speaker of [a,b]){
    assert.equal(g.phase,'Voting')
    assert.equal(g.accused,speaker)
    assert.deepEqual(g.living.filter(i=>g.allowed(i)),[speaker])
    assert.equal(g.alive[a],true)
    assert.deepEqual(g.view(speaker,seats,true).targets,[speaker])
    assert.ok(!g.choose(c,speaker,g.token))
    const ballot=g.token
    for(const id of g.living){
      assert.ok(g.choose(id,speaker===a?a:-1,ballot))
      assert.ok(!g.choose(id,speaker,ballot))
    }
    assert.notEqual(g.token,ballot)
  }
  assert.equal(g.phase,'Night')
  assert.equal(g.day,2)
  assert.equal(announcement('vi',g.news),'Dân làng đã bỏ phiếu treo cổ '+names[a]+'.')
  assert.equal(g.channel(a),'Ghosts')
})
// A silent pack no longer gets a random kill, so human wolves must hunt.
function playHunts(g,humans){
  for(let i=0;i<220&&!finished(g.phase);i++){
    if(g.phase==='Night')for(const id of humans){
      if(g.wolf(id)&&g.eligible(id))g.choose(id,g.targets(id).find(j=>!g.wolf(j)),g.token)
    }
    g.tick(humans,Infinity)
  }
}
test('bots and human hunts reach a winner even when daytime actions time out',()=>{
 for(const humans of [[],[0],seats]){
  for(let trial=0;trial<50;trial++){
   const g=new Match()
   g.configure(humans,{durations:defaultDurations,bots:16-humans.length,custom:null})
   startPlaying(g)
   playHunts(g,humans)
   assert.ok(finished(g.phase))
   assert.equal(g.phase==='Village wins',!g.living.some(i=>g.wolf(i)))
  }
 }
})
test('a full lobby has no timer or roles until the host starts',()=>{
  const g=new Match()
  assert.equal(g.tick(seats,Infinity),false)
  for(const id of seats){
    const view=g.view(id,seats,true)
    assert.equal(view.phase,'Lobby')
    assert.equal(view.remaining,0)
    assert.equal(view.role,'Undealt')
    assert.deepEqual(view.pack,[])
    assert.deepEqual(view.targets,[])
    assert.equal(view.channel,'Everyone')
    assert.ok(view.allowed)
    assert.equal(g.choose(id,(id+1)%16,view.token),false)
  }
  const oldToken=g.token
  startPlaying(g)
  assert.equal(g.phase,'Night')
  assert.equal(g.choose(1,0,oldToken),false)
})
test('language is local to each player and chat content stays intact',()=>{
  const game=new Match()
  startPlaying(game)
  const view=game.view(0,seats,true)
  assert.equal(translate('vi',view.phase),'Ban đêm')
  assert.equal(translate('en',view.phase),'Night')
  assert.equal(chatLine('vi','[Lovers] Ash: Hi'),'[Cặp đôi] Ash: Hi')
  assert.equal(announcement('en',view.news),view.news)
  const line='[Everyone] Ash: Chào cả làng! [Pack] Werewolf'
  assert.equal(chatLine('vi',line),'[Tất cả] Ash: Chào cả làng! [Pack] Werewolf')
  assert.equal(chatLine('en',line),line)
})

import {Motion,bearing,nextSeat,selectable} from '../controls.ts'
test('arrows move one seat in either direction and skip invalid targets',()=>{
  const game=new Match()
  startPlaying(game)
  game.enter('Nomination','',30)
  for(const me of seats){
    const v=game.view(me,seats,true)
    let target=(me+8)%16
    assert.equal(bearing(me,target),0)
    const seen=new Set()
    for(let i=0;i<15;i++){
      seen.add(target)
      const right=nextSeat(v,target,1)
      assert.equal(nextSeat(v,right,-1),target)
      assert.ok(!seen.has(me))
      target=right
    }
    assert.equal(seen.size,15)
  }
  game.alive[9]=false
  const vote=game.view(0,seats,true)
  assert.equal(nextSeat(vote,8,1),10)
  const wolf=game.living.find(i=>game.wolf(i))
  game.phase='Night'
  const night=game.view(wolf,seats,true)
  assert.deepEqual(seats.filter(i=>selectable(night,i)),night.targets.filter(i=>i!==wolf))
})
test('taps accelerate the same gesture without restarting the swing',()=>{
  const motion=new Motion()
  const slow=motion.play('nod',0)
  const angle=motion.angle(350)
  assert.ok(angle!==0)
  const medium=motion.play('nod',350)
  assert.ok(Math.abs(motion.angle(350)-angle)<1e-8)
  const fast=motion.play('nod',550)
  assert.ok(fast<medium&&medium<slow)
  assert.equal(motion.play('shake',625),slow)
  assert.equal(motion.play('shake',750),180)
  assert.equal(motion.angle(2000),0)
  assert.equal(motion.play('shake',2000),slow)
})
test('head shake swings 60 degrees each way while nod stays unchanged',()=>{
  const motion=new Motion()
  const period=motion.play('shake',0)
  assert.equal(motion.angle(period/4),Math.PI/3)
  assert.equal(motion.angle(period*3/4),-Math.PI/3)
  motion.play('nod',period)
  assert.equal(motion.angle(period*1.25),.37)
})

import {cameraBack,cameraSteps,cameraViews,defaults,loadSettings} from '../settings.ts'
test('third person keeps the original distances and adds three longer steps',()=>{
  assert.equal(defaults.cameraDistance,'Medium')
  assert.equal(cameraSteps.length,6)
  const distances=cameraSteps.map(step=>cameraBack[step])
  assert.deepEqual(distances.slice(0,3),[2.5,3.5,4.6])
  assert.ok(distances.every((value,i)=>!i||value>distances[i-1]))
})
test('front view shares six saved distances and preserves older third-person preferences',()=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  let saved={thirdPerson:true,cameraDistance:'Far'}
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>JSON.stringify(saved)}})
  try{
    assert.deepEqual(cameraViews,['First person','Third person','Front view'])
    assert.equal(loadSettings().cameraView,'Third person')
    for(const cameraDistance of cameraSteps){
      saved={cameraView:'Front view',cameraDistance}
      assert.equal(loadSettings().cameraView,'Front view')
      assert.equal(loadSettings().cameraDistance,cameraDistance)
    }
  }finally{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage
  }
})

import {createSightCheck} from '../sight.ts'
import {Group,Mesh,BoxGeometry,PerspectiveCamera} from 'three'
test('only avatars between camera and selected target fade, including self',()=>{
  const camera=new PerspectiveCamera(60,1,.06,100)
  camera.updateMatrixWorld()
  const sight=createSightCheck()
  const players=[[0,-3],[0,-5],[0,-8],[0,-11],[2,-4]].map(([x,z])=>{
    const root=new Group()
    root.position.set(x,0,z)
    const head=new Mesh(new BoxGeometry(1,1,1))
    root.add(head)
    return {root,head,parts:[head],blocked:false,setObstructing(value){this.blocked=value}}
  })
  const check=(target,expected)=>{
    sight(camera,players,target)
    assert.deepEqual(players.map(p=>p.blocked),expected)
  }
  check(2,[true,true,false,false,false])
  check(1,[true,false,false,false,false])
  check(0,[false,false,false,false,false])
  check(4,[false,false,false,false,false])
  players[0].root.visible=false
  check(2,[false,true,false,false,false])
  check(-1,[false,false,false,false,false])
})

import {defaultDurations,ready,recommend,total} from '../deck.ts'
const auto={durations:defaultDurations,bots:0,custom:null}
test('5–16 players get one card each, no unrequested bots or inactive targets',()=>{
  for(let n=1;n<=16;n++){
    const ids=seats.slice(0,n)
    const g=new Match()
    g.configure(ids,auto)
    assert.deepEqual(g.bots,[])
    assert.deepEqual(g.living,ids)
    assert.equal(startPlaying(g),n>=5)
    if(n<5)continue
    assert.equal(total(g.deck),n)
    assert.equal(g.deck.Werewolf,n<8?1:n<12?2:3)
    for(const role of Object.keys(g.deck))
      assert.equal(ids.filter(i=>g.roles[i]===role).length,g.deck[role])
    assert.ok(g.targets(0).every(id=>ids.includes(id)&&(id!==0||g.wolf(0))))
    playHunts(g,ids)
    assert.ok(finished(g.phase))
  }
})
test('rooms wait for at least five players and reject invalid custom decks',()=>{
  const g=new Match()
  g.configure([0,1,2,3],auto)
  assert.equal(startPlaying(g),false)
  assert.equal(ready(auto,17),false)
  for(const [Werewolf,Seer,Villager] of [[0,1,4],[3,0,2],[1,1,2],[1,-1,5],[1,1.5,2.5]]){
    g.configure(seats.slice(0,5),{...auto,custom:{Werewolf,Seer,Villager}})
    assert.equal(startPlaying(g),false)
  }
  g.configure(seats.slice(0,5),{...auto,custom:{Werewolf:1,Seer:0,Villager:4}})
  assert.ok(startPlaying(g))
})
test('sparse seats keep bots explicit, align arrows and never replace a disconnect',()=>{
  const g=new Match()
  g.configure([0,2,4,5],{...auto,bots:2})
  g.disconnect(2,[0,4,5])
  assert.deepEqual(g.roster,[0,4,5,15,14])
  assert.ok(startPlaying(g))
  g.enter('Nomination','',30)
  const view=g.view(0,[0,4,5],true)
  assert.equal(nextSeat(view,4,1),5)
  assert.equal(nextSeat(view,4,-1),14)
  assert.equal(bearing(0,4,view.roster),-.3*Math.PI)
  g.disconnect(4,[0,5])
  assert.equal(g.alive[4],false)
  assert.deepEqual(g.bots,[15,14])
})
test('recommendations follow room size and custom seers receive independent results',()=>{
  const g=new Match(),ids=seats.slice(0,8)
  g.configure(ids,auto)
  g.disconnect(7,ids.slice(0,7))
  assert.deepEqual(g.deck,recommend(7))
  g.configure(ids,{...auto,custom:{Werewolf:2,Seer:2,Villager:4}})
  assert.ok(startPlaying(g))
  const seers=ids.filter(i=>g.roles[i]==='Seer')
  const targets=[g.roles.indexOf('Werewolf'),g.roles.indexOf('Villager')]
  g.enter('Night','',35)
  seers.forEach((id,k)=>assert.ok(g.choose(id,targets[k],g.token)))
  g.tick(ids,Infinity)
  seers.forEach((id,k)=>assert.equal(g.view(id,ids,true).secret,names[targets[k]]+' · '+['Evil','Good'][k]))
  assert.equal(g.view(targets[0],ids,true).secret,'')
})

import {emptyDeck,roles,deckError} from '../deck.ts'
function specialGame(){
  const g=new Match()
  const custom={...emptyDeck(),Werewolf:1,'Wolf Mage':1,Guardian:1,Seer:1,Jester:1,Mayor:1,Villager:2}
  g.configure(seats.slice(0,8),{...auto,custom})
  assert.ok(startPlaying(g))
  return g
}
test('card library includes the new roles and counts both wolf types',()=>{
  const g=specialGame()
  assert.deepEqual(Object.keys(emptyDeck()).sort(),[...roles].sort())
  assert.equal(roles.length,19)
  assert.ok(deckError({...g.deck,'Wolf Mage':3,Villager:0},8))
  for(const i of g.living)assert.equal(g.view(i,g.roster,true).pack.length,g.wolf(i)?2:0)
  for(const [role,name] of [['Alpha Wolf','Sói Alpha'],['Serial Killer','Kẻ giết người'],['Hunter','Thợ săn'],['Enchanter','Kẻ phù phép'],['Missionary','Kẻ truyền giáo'],['Jester','Chán đời'],['Witch','Phù thủy'],['Wolf Mage','Sói pháp sư']])
    assert.equal(translate('vi',role),name)
})
test('a Wolf Mage hunts with the pack but reads as Unknown',()=>{
  const g=specialGame(),wolf=g.roles.indexOf('Wolf Mage'),seer=g.roles.indexOf('Seer')
  g.enter('Night','',35)
  assert.equal(g.channel(wolf),'Pack')
  assert.deepEqual(g.targets(wolf),g.living)
  assert.ok(g.choose(seer,wolf,g.token))
  assert.ok(g.choose(wolf,g.roles.indexOf('Mayor'),g.token))
  g.tick(g.roster,Infinity)
  assert.equal(announcement('vi',g.secrets[seer]),names[wolf]+' · Không rõ')
  assert.equal(g.alive[g.roles.indexOf('Mayor')],false)
})
test('guard blocks a bite but cannot protect the same player twice in a row',()=>{
  const g=specialGame(),guardian=g.roles.indexOf('Guardian'),villager=g.living.find(i=>g.roles[i]==='Villager')
  for(let night=0;night<2;night++){
    g.enter('Night','',35)
    assert.equal(g.eligible(villager),false)
    assert.equal(g.targets(guardian).includes(villager),night===0)
    if(!night)assert.ok(g.choose(guardian,villager,g.token))
    assert.ok(g.choose(g.roles.indexOf('Werewolf'),villager,g.token))
    g.tick(g.roster,Infinity)
    assert.equal(g.alive[villager],night===0)
  }
})
test('only a direct exile gives the Jester an immediate solo win, even on later days',()=>{
  for(const day of [1,4]){
    const g=specialGame(),id=g.roles.indexOf('Jester')
    g.day=day
    g.enter('Nomination','',30)
    assert.ok(g.choose(g.living.find(i=>i!==id),id,g.token))
    expire(g,30)
    for(const voter of g.living)assert.ok(g.choose(voter,id,g.token))
    assert.ok(finished(g.phase))
    assert.equal(g.phase,'Jester wins')
    assert.ok(announcement('vi',g.news).includes(names[id]))
  }
  const g=specialGame(),id=g.roles.indexOf('Jester')
  g.choose(g.roles.indexOf('Werewolf'),id,g.token)
  expire(g,60)
  assert.equal(g.alive[id],false)
  assert.equal(g.phase,'Discussion')
})
test('Mayor has one ballot worth two votes',()=>{
  const g=specialGame(),mayor=g.roles.indexOf('Mayor'),target=g.roles.indexOf('Seer')
  g.enter('Nomination','',30)
  assert.ok(g.choose(mayor,target,g.token))
  expire(g,30)
  for(const i of [mayor,...g.living.filter(i=>i!==mayor&&i!==target).slice(0,3)])
    assert.ok(g.choose(i,target,g.token))
  assert.ok(!g.choose(mayor,target,g.token))
  expire(g,30)
  assert.equal(g.alive[target],false)
})
test('abstentions count towards threshold, half and ties never exile',()=>{
  for(const votes of [[],[1],[1,1,1],[1,1,1,0,0,0],[1,1,1,1]]){
    const g=new Match()
    g.configure(seats.slice(0,6),auto)
    startPlaying(g)
    g.enter('Nomination','',30)
    const voters=[0,2,3,4,5,1]
    votes.forEach((id,i)=>assert.ok(g.choose(voters[i],id,g.token)))
    expire(g,30)
    while(g.phase==='Voting'){
      votes.forEach((id,i)=>{if(id===g.accused)assert.ok(g.choose(voters[i],id,g.token))})
      expire(g,30)
    }
    assert.equal(g.alive[1],votes.length!==4)
    assert.equal(g.alive[0],true)
  }
})
function cupidGame(durations=defaultDurations){
  const g=new Match()
  g.configure(seats.slice(0,9),{...auto,durations,custom:{...emptyDeck(),Cupid:1,Medium:1,Werewolf:1,Villager:4,Seer:1,Guardian:1}})
  assert.ok(startPlaying(g))
  return g
}
test('Cupid picks two distinct players privately, then lovers, pack and Medium use separate channels',()=>{
  const g=cupidGame(),cupid=g.roles.indexOf('Cupid'),medium=g.roles.indexOf('Medium'),wolf=g.roles.indexOf('Werewolf')
  const [a,b,c]=g.living.filter(i=>g.roles[i]==='Villager')
  const view=i=>g.view(i,g.roster,true)
  assert.equal(g.nightStep,'Pairing')
  assert.ok(g.targets(cupid).includes(cupid))
  assert.ok(!g.choose(b,c,g.token))
  assert.ok(g.choose(cupid,a,g.token))
  assert.ok(!g.choose(cupid,a,g.token))
  assert.ok(g.choose(cupid,b,g.token))
  assert.ok(!g.choose(cupid,c,g.token))
  assert.deepEqual(view(a).couple,[a,b])
  assert.deepEqual(view(cupid).couple,[a,b])
  assert.equal(g.nightStep,'Lovers')
  assert.equal(g.channel(a),'Lovers')
  assert.equal(g.channel(b),'Lovers')
  assert.deepEqual(view(b).couple,[a,b])
  assert.deepEqual(view(wolf).couple,[])
  assert.ok(!g.allowed(cupid)&&!g.allowed(wolf)&&!g.allowed(medium))
  g.disconnect(c,g.roster.filter(i=>i!==c))
  expire(g,30)
  assert.equal(g.nightStep,'Hunt')
  assert.equal(g.channel(c),'Ghosts')
  assert.equal(g.channel(medium),'Ghosts')
  assert.equal(g.channel(wolf),'Pack')
  assert.ok(g.allowed(medium)&&g.allowed(c)&&g.allowed(wolf))
  assert.ok(!g.allowed(a)&&!g.allowed(b))
  assert.ok(g.choose(wolf,a,g.token))
  expire(g,60)
  assert.equal(g.linkedDeath,b)
  assert.equal(g.channel(b),'Ghosts')
  assert.equal(g.channel(medium),'Village')
  expire(g,300)
  expire(g,30)
  assert.equal(g.nightStep,'Hunt')
  assert.equal(g.day,2)
})
test('Cupid timeout completes a partial pair and duplicate Cupid is invalid',()=>{
  const g=cupidGame(),id=g.roles.indexOf('Cupid'),first=g.targets(id).find(i=>i!==id)
  assert.ok(g.choose(id,first,g.token))
  expire(g,30)
  assert.equal(g.lovers[0],first)
  assert.equal(new Set(g.lovers).size,2)
  assert.ok(!g.lovers.includes(id))
  assert.ok(deckError({...g.deck,Cupid:2,Villager:3},9))
})
test('disconnect during pairing replaces the missing partner without killing the other',()=>{
  const g=cupidGame(),cupid=g.roles.indexOf('Cupid')
  const [a,b]=g.living.filter(i=>g.roles[i]==='Villager')
  g.choose(cupid,a,g.token)
  g.disconnect(a,g.roster.filter(i=>i!==a))
  g.choose(cupid,b,g.token)
  assert.equal(g.alive[b],true)
  expire(g,30)
  assert.ok(g.lovers.includes(b)&&!g.lovers.includes(a))
})
test('ballot skips disconnected nominees and stale ballots cannot carry over',()=>{
  const g=new Match()
  startPlaying(g)
  g.enter('Nomination','',30)
  const [a,b,c]=g.living.filter(i=>!g.wolf(i))
  g.choose(c,a,g.token)
  g.choose(a,b,g.token)
  expire(g,30)
  assert.equal(g.accused,a)
  g.disconnect(a,seats.filter(i=>i!==a))
  assert.equal(g.accused,b)
  expire(g,30)
  assert.equal(g.phase,'Night')
  assert.equal(g.alive[b],true)
})
test('living lovers get 30 private seconds before each full hunt even after Cupid dies',()=>{
  const g=cupidGame(),cupid=g.roles.indexOf('Cupid'),wolf=g.roles.indexOf('Werewolf')
  const [a,b,c]=g.living.filter(i=>g.roles[i]==='Villager')
  for(const id of [a,b])assert.ok(g.choose(cupid,id,g.token))
  for(const prey of [cupid,c]){
    assert.equal(g.nightStep,'Lovers')
    expire(g,30)
    assert.equal(g.nightStep,'Hunt')
    assert.ok(g.choose(wolf,prey,g.token))
    expire(g,60)
    expire(g,300)
    expire(g,30)
    assert.equal(g.nightStep,'Lovers')
    assert.equal(g.news,'No majority. Nobody was exiled.')
    assert.deepEqual(g.living.filter(i=>g.allowed(i)),[a,b])
    assert.equal(g.channel(a),'Lovers')
    assert.equal(g.channel(b),'Lovers')
    assert.equal(g.targets(wolf).length,0)
  }
  assert.equal(g.day,3)
  g.disconnect(a,g.roster.filter(i=>i!==a))
  assert.equal(g.nightStep,'Hunt')
  expire(g,60)
})
test('exiling a lover skips the private turn immediately',()=>{
  const g=cupidGame(),cupid=g.roles.indexOf('Cupid'),wolf=g.roles.indexOf('Werewolf')
  const [a,b,c]=g.living.filter(i=>g.roles[i]==='Villager')
  for(const id of [a,b])g.choose(cupid,id,g.token)
  expire(g,30)
  g.choose(wolf,c,g.token)
  expire(g,60)
  expire(g,300)
  g.choose(b,a,g.token)
  expire(g,30)
  for(const i of g.living)if(i!==a)g.choose(i,a,g.token)
  expire(g,30)
  assert.equal(g.linkedDeath,b)
  assert.equal(g.nightStep,'Hunt')
  assert.equal(g.channel(wolf),'Pack')
})

import {posePacket,roomPacket,readMotion} from '../poses.ts'
test('night motion is private to active groups, with no shared silent group',()=>{
  const g=cupidGame(),cupid=g.roles.indexOf('Cupid'),medium=g.roles.indexOf('Medium')
  const [a,b,ghost]=g.living.filter(i=>g.roles[i]==='Villager')
  const wolf=g.roles.indexOf('Werewolf'),seer=g.roles.indexOf('Seer')
  const yaw=seats.map(()=>.9),pitch=seats.map(()=>-.45)
  function verify(id,expected){
    const view=g.view(id,g.roster,true)
    assert.deepEqual(view.visibleMotion.toSorted(),expected.toSorted())
    const data=roomPacket(g,id,g.roster,yaw,pitch,new Uint8Array(seats.length).fill(190))
    const frame=readMotion(data,g.token,seats.length*3,{})
    for(const i of g.roster){
      const bytes=frame.slice(3*i,3*i+3)
      if(expected.includes(i))assert.ok(bytes[0]&&bytes[1])
      else assert.deepEqual([...bytes],[0,0,0])
    }
  }
  verify(cupid,[cupid])
  verify(a,[a])
  g.choose(cupid,a,g.token)
  g.choose(cupid,b,g.token)
  verify(a,[a,b])
  verify(b,[a,b])
  verify(cupid,[cupid])
  const old=posePacket(g.token,.75,-.1)
  assert.equal(readMotion(old,g.token,2,{}).length,2)
  expire(g,30)
  assert.equal(readMotion(old,g.token,2,{}),undefined)
  g.alive[ghost]=false
  verify(a,[a])
  verify(seer,[seer])
  verify(medium,[medium,ghost])
  verify(ghost,[medium,ghost])
  verify(wolf,[wolf])
  g.roles[b]='Wolf Mage'
  verify(wolf,[wolf,b])
  verify(b,[wolf,b])
  g.enter('Discussion','',300)
  verify(a,g.living)
  verify(medium,g.living)
  verify(ghost,g.roster)
})
test('only confirmed lovers see their partner’s true role, including a wolf mage',()=>{
  const g=cupidGame()
  const cupid=g.roles.indexOf('Cupid'),seer=g.roles.indexOf('Seer'),wolf=g.roles.indexOf('Werewolf')
  g.roles[wolf]='Wolf Mage'
  const view=id=>JSON.parse(JSON.stringify(g.view(id,g.roster,true)))
  assert.ok(g.choose(cupid,wolf,g.token))
  for(const id of g.roster)assert.ok(!('partner' in view(id)))
  assert.ok(g.choose(cupid,seer,g.token))
  for(const id of g.roster){
    if(id===seer)assert.deepEqual(view(id).partner,{id:wolf,role:'Wolf Mage'})
    else if(id===wolf)assert.deepEqual(view(id).partner,{id:seer,role:'Seer'})
    else assert.ok(!('partner' in view(id)))
  }
  assert.deepEqual(view(cupid).couple,[wolf,seer])
  expire(g,30)
  g.choose(seer,wolf,g.token)
  g.choose(wolf,g.roles.indexOf('Villager'),g.token)
  expire(g,60)
  assert.equal(view(seer).secret,names[wolf]+' · Unknown')
  assert.equal(view(seer).partner.role,'Wolf Mage')
  assert.equal(view(wolf).partner.role,'Seer')
})
test('ghosts share a private channel all day and see only their night group in motion',()=>{
  const g=cupidGame()
  const [a,b]=g.living.filter(i=>g.roles[i]==='Villager')
  const medium=g.roles.indexOf('Medium')
  g.alive[a]=g.alive[b]=false
  function verify(group){
    const angles=seats.map(()=>.34)
    const pose=readMotion(posePacket(g.token,angles[a],angles[a]),g.token,2,{})
    for(const viewer of [a,b,medium]){
      const packet=roomPacket(g,viewer,g.roster,angles,angles,new Uint8Array(seats.length))
      const frame=readMotion(packet,g.token,seats.length*3,{})
      const visible=viewer!==medium||group.includes(medium)
      assert.equal(g.seesMotion(viewer,a),visible)
      assert.deepEqual([...frame.slice(a*3,a*3+2)],visible?[...pose]:[0,0])
    }
    for(const id of [a,b]){
      const view=g.view(id,g.roster,true)
      assert.equal(view.channel,'Ghosts')
      assert.ok(view.allowed)
      assert.deepEqual(g.roster.filter(i=>g.channel(i)==='Ghosts').toSorted(),group.toSorted())
      assert.deepEqual(view.visibleMotion.toSorted(),(g.phase==='Night'?group:g.roster).toSorted())
    }
  }
  verify([a,b])
  expire(g,30)
  verify([a,b])
  expire(g,30)
  verify([a,b,medium])
  for(const phase of ['Discussion','Nomination','Voting']){
    g.enter(phase,'',30)
    verify([a,b])
  }
})
test('ghosts hear the village one way by day and only their group at night',()=>{
  const g=cupidGame(),medium=g.roles.indexOf('Medium'),wolf=g.roles.indexOf('Werewolf')
  const [a,b,c,d]=g.living.filter(i=>g.roles[i]==='Villager')
  g.alive[a]=g.alive[b]=false
  const pose=seats.map(()=>0)
  function speaking(listener,speaker){
    const levels=new Uint8Array(seats.length)
    levels[speaker]=157
    const packet=roomPacket(g,listener,g.roster,pose,pose,levels)
    return readMotion(packet,g.token,seats.length*3,{})[speaker*3+2]===157
  }
  const cupid=g.roles.indexOf('Cupid')
  g.choose(cupid,c,g.token)
  g.choose(cupid,d,g.token)
  assert.ok(g.canHear(a,b)&&!g.canHear(a,c)&&!g.canHear(a,medium))
  expire(g,30)
  assert.ok(g.canHear(a,b)&&g.canHear(a,medium)&&g.canHear(medium,a))
  assert.ok(!g.canHear(a,wolf)&&!g.canHear(wolf,a))
  assert.ok(speaking(a,medium)&&!speaking(a,wolf))
  g.enter('Discussion','',300)
  for(const speaker of g.living){
    assert.ok(g.canHear(a,speaker)&&speaking(a,speaker))
    assert.ok(!g.canHear(speaker,a)&&!speaking(speaker,a))
  }
  assert.ok(g.canHear(a,b))
  g.enter('Nomination','',30)
  assert.ok(!g.canHear(a,c)&&g.canHear(a,b))
  g.enter('Voting','',30)
  g.accused=c
  assert.ok(g.canHear(a,c)&&!g.canHear(a,d)&&!g.canHear(c,a))
  assert.ok(g.canHear(a,b))
})

import {speakerGain,validMix,volumeDefaults} from '../mixer.ts'
test('personal mix follows living and ghost status and only adjusts the chosen speaker',()=>{
  const mix={living:80,ghosts:30,players:seats.map(()=>100)}
  mix.players[3]=50
  assert.ok(validMix(mix))
  assert.equal(speakerGain(mix,3,true,true),.5)
  assert.equal(speakerGain(mix,3,false,true),.5)
  assert.equal(speakerGain(mix,4,true,true),1)
  assert.equal(speakerGain(mix,3,true,false),.4)
  assert.equal(speakerGain(mix,3,false,false),.15)
  assert.equal(speakerGain(mix,4,true,false),.8)
  mix.players[3]=0
  assert.equal(speakerGain(mix,3,true,true),0)
  assert.equal(speakerGain(mix,3,true,false),0)
  assert.equal(speakerGain(undefined,3,false,false),1)
  for(const bad of [null,{}, {...mix,living:-5},{...mix,ghosts:101},{...mix,players:[10]}, {...mix,players:seats.map(()=>NaN)}])
    assert.equal(validMix(bad),false)
})
test('old voice volume is kept while new audio levels load independently',()=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const saved={volume:35,master:0,livingVolume:70,ghostVolume:105,micVolume:null,music:'loud'}
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>JSON.stringify(saved)}})
  try{
    const settings=loadSettings()
    const expected={...volumeDefaults,volume:35,master:0,livingVolume:70}
    for(const key of Object.keys(expected))assert.equal(settings[key],expected[key])
  }finally{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage
  }
})

test('room timers cover both optional night turns and each individual ballot',()=>{
  const durations={Pairing:7,Lovers:12,Hunt:42,Discussion:185,Nomination:23,Voting:15,Shot:10}
  const g=cupidGame(durations)
  assert.deepEqual(g.view(1,g.roster,true).setup.durations,durations)
  expire(g,7)
  expire(g,12)
  const prey=g.living.find(i=>!g.wolf(i)&&!g.lovers.includes(i))
  assert.ok(g.choose(g.roles.indexOf('Werewolf'),prey,g.token))
  expire(g,42)
  expire(g,185)
  const [a,b]=g.living
  assert.ok(g.choose(a,b,g.token))
  assert.ok(g.choose(b,a,g.token))
  expire(g,23)
  assert.equal(g.phase,'Voting')
  expire(g,15)
  assert.equal(g.phase,'Voting')
  expire(g,15)
  assert.equal(g.phase,'Night')
  assert.equal(g.nightStep,'Lovers')
  expire(g,12)
  expire(g,42)
})
test('invalid turn lengths cannot start a room',()=>{
  for(const Hunt of [0,-1,1.5,3601,undefined,NaN]){
    assert.equal(ready({...auto,durations:{...defaultDurations,Hunt}},5),false)
  }
})


test('a nominee can cast the deciding vote on their own ballot',()=>{
  for(const vote of [0,-1]){
    const g=new Match()
    g.configure(seats.slice(0,5),auto)
    startPlaying(g)
    g.enter('Nomination','',30)
    assert.ok(g.point(0,0,g.token))
    assert.ok(g.choose(0,0,g.token))
    assert.equal(g.choose(0,1,g.token),false)
    expire(g,30)
    assert.ok(g.choose(1,0,g.token))
    assert.ok(g.choose(2,0,g.token))
    assert.ok(g.choose(0,vote,g.token))
    assert.ok(!g.choose(0,0,g.token))
    expire(g,30)
    assert.equal(g.alive[0],vote===-1)
  }
})

test('tied majorities spare both nominees, nominations alone never exile',()=>{
  for(const [first,second,removed] of [[4,4,-1],[0,0,-1],[4,5,1],[5,4,0]]){
    const g=new Match()
    g.configure(seats.slice(0,6),auto)
    startPlaying(g)
    g.enter('Nomination','',30)
    for(const i of g.living)assert.ok(g.choose(i,i===0?1:0,g.token))
    const nomination=g.token
    expire(g,30)
    for(const [id,count] of [first,second].entries()){
      assert.equal(g.accused,id)
      assert.ok(!g.choose(2,id,nomination))
      assert.ok(!g.choose(2,1-id,g.token))
      for(const voter of g.living.filter(i=>i!==id).slice(0,count))
        assert.ok(g.choose(voter,id,g.token))
      assert.equal(g.living.length,6)
      expire(g,30)
    }
    assert.deepEqual(g.roster.filter(i=>!g.alive[i]),removed<0?[]:[removed])
  }
})

test('night previews and confirmed skills point only within the current group, discussion points are public',()=>{
  const g=new Match()
  startPlaying(g)
  const [wolf,mate]=g.living.filter(i=>g.wolf(i))
  const [a,b]=g.living.filter(i=>g.roles[i]==='Villager')
  const token=g.token
  assert.ok(g.point(wolf,b,token))
  assert.deepEqual(g.view(mate,seats,true).actions,{[wolf]:b})
  assert.deepEqual(g.view(a,seats,true).actions,{})
  assert.equal(g.view(wolf,seats,true).choice,undefined)
  assert.ok(g.point(wolf,-1,token))
  assert.deepEqual(g.view(mate,seats,true).actions,{})
  assert.ok(g.point(wolf,a,token))
  assert.ok(g.choose(wolf,a,token))
  assert.ok(!g.point(wolf,b,token))
  assert.deepEqual(g.view(mate,seats,true).actions,{[wolf]:a})
  assert.deepEqual(g.view(a,seats,true).actions,{})
  assert.equal(g.view(wolf,seats,true).choice,a)
  expire(g,60)
  assert.deepEqual(g.view(mate,seats,true).actions,{})
  assert.ok(!g.point(wolf,b,token))
  assert.ok(!g.point(a,b,g.token))
  assert.ok(!g.point(wolf,a,g.token))
  assert.ok(g.point(wolf,b,g.token))
  assert.equal(g.view(a,seats,true).actions[wolf],b)
  assert.ok(g.point(wolf,wolf,g.token))
  assert.ok(!g.point(wolf,1.2,g.token))
  assert.ok(g.point(wolf,-1,g.token))
  assert.deepEqual(g.view(mate,seats,true).actions,{})
  assert.ok(g.point(wolf,b,g.token))
  g.disconnect(b,seats.filter(i=>i!==b))
  assert.deepEqual(g.view(mate,seats,true).actions,{})
})
test('nomination and yes/no badges show only the current ballot and preserve a no on disconnect',()=>{
  const g=new Match()
  startPlaying(g)
  const [a,b,c,d]=g.living.filter(i=>!g.wolf(i))
  const badges=()=>g.view(a,seats,true).actions
  g.enter('Nomination','',30)
  assert.ok(g.point(c,a,g.token))
  assert.deepEqual(badges(),{[c]:a})
  assert.deepEqual(g.view(a,seats,true).confirmedNominations,[])
  assert.equal(g.choices.size,0)
  assert.ok(g.point(c,-1,g.token))
  assert.deepEqual(badges(),{})
  g.choose(c,a,g.token)
  g.choose(d,b,g.token)
  assert.deepEqual(badges(),{[c]:a,[d]:b})
  assert.deepEqual(g.view(a,seats,true).confirmedNominations,[c,d])
  expire(g,30)
  assert.deepEqual(badges(),{})
  assert.ok(g.choose(b,a,g.token))
  assert.ok(g.choose(c,-1,g.token))
  assert.deepEqual(badges(),{[b]:a,[c]:-1})
  g.disconnect(d,seats.filter(i=>i!==d))
  assert.ok(!g.choose(c,a,g.token))
  expire(g,30)
  assert.equal(g.accused,b)
  assert.deepEqual(badges(),{})
})
test('bots display their nomination and vote before the deadline without rerolling',()=>{
  const g=new Match()
  g.configure([0],{...auto,bots:4})
  startPlaying(g)
  g.enter('Nomination','',30)
  for(const phase of ['Nomination','Voting']){
    assert.equal(g.phase,phase)
    assert.ok(g.tick([0],g.deadline-14000))
    const actions=g.view(0,[0],false).actions
    assert.ok(Object.keys(actions).length>=3)
    assert.ok(!g.tick([0],g.deadline-1000))
    assert.deepEqual(g.view(0,[0],false).actions,actions)
    expire(g,30)
  }
})

test('timed-out nomination previews do not create ballots',()=>{
  const g=new Match()
  startPlaying(g)
  g.enter('Nomination','',30)
  assert.ok(g.point(0,1,g.token))
  assert.equal(g.view(2,seats,true).actions[0],1)
  expire(g,30)
  assert.equal(g.phase,'Night')
  assert.deepEqual(g.view(0,seats,true).actions,{})
})

test('night skip badges stay within the active group and reset each step',()=>{
  const g=cupidGame(),ids=g.roster
  const byRole=role=>g.roles.indexOf(role)
  const [a,b,c,d]=ids.filter(i=>g.roles[i]==='Villager')
  const cupid=byRole('Cupid'),wolf=byRole('Werewolf'),seer=byRole('Seer')
  const medium=byRole('Medium'),guardian=byRole('Guardian')
  const can=i=>g.view(i,ids,true).canSkip
  const skip=i=>g.setSkip(i,true,g.token,ids)
  g.alive[c]=false
  assert.deepEqual(ids.filter(can),[cupid])
  assert.ok(!skip(c))
  assert.ok(g.choose(cupid,a,g.token))
  assert.ok(skip(cupid))
  assert.equal(g.nightStep,'Lovers')
  const [one,two]=g.lovers
  assert.deepEqual(ids.filter(can),ids.filter(i=>g.lovers.includes(i)))
  assert.ok(skip(one))
  assert.ok(!skip(one))
  assert.deepEqual(g.view(two,ids,true).visibleSkips,[one])
  assert.deepEqual(g.view(cupid,ids,true).visibleSkips,[])
  assert.ok(g.setSkip(one,false,g.token,ids))
  assert.deepEqual(g.view(two,ids,true).visibleSkips,[])
  assert.ok(skip(two))
  assert.equal(g.nightStep,'Lovers')
  assert.ok(skip(one))
  assert.equal(g.nightStep,'Hunt')
  assert.ok(!g.view(one,ids,true).skipping)
  assert.ok(!can(b)&&!can(d)&&!skip(cupid))
  assert.ok(can(c)&&can(medium))
  for(const id of [wolf,guardian,medium,c])assert.ok(skip(id))
  assert.deepEqual(g.view(medium,ids,true).visibleSkips.toSorted(),[medium,c].toSorted())
  assert.deepEqual(g.view(c,ids,true).visibleSkips.toSorted(),[medium,c].toSorted())
  assert.deepEqual(g.view(wolf,ids,true).visibleSkips,[wolf])
  assert.deepEqual(g.view(seer,ids,true).visibleSkips,[])
  assert.equal(g.phase,'Night')
  assert.ok(g.choose(seer,wolf,g.token,ids))
  assert.notEqual(g.phase,'Night')
  assert.ok(!can(c))
})
test('ghosts without a living Medium do not block the night, including after a disconnect',()=>{
  const g=cupidGame(),ids=g.roster
  const medium=g.roles.indexOf('Medium'),ghost=g.roles.indexOf('Villager')
  g.nightStep='Hunt'
  g.alive[ghost]=false
  assert.ok(g.view(ghost,ids,true).canSkip)
  g.disconnect(medium,ids.filter(id=>id!==medium))
  assert.ok(!g.view(ghost,ids,true).canSkip)
  assert.ok(!g.setSkip(ghost,true,g.token,ids))
  for(const i of ids.filter(i=>['Guardian','Seer','Werewolf'].includes(g.roles[i])))
    assert.ok(g.setSkip(i,true,g.token,ids))
  assert.equal(g.phase,'Discussion')
})
test('skip ignores bots and ghosts by day, handles withdrawal and disconnect, and never skips voting',()=>{
  const g=new Match(),ids=[0,1,2,3]
  g.configure(ids,{...auto,bots:3})
  startPlaying(g)
  g.roles.fill('Villager');g.roles[0]='Werewolf'
  g.alive[3]=false
  g.enter('Discussion','',300)
  const token=g.token
  assert.ok(!('skip' in g.view(0,ids,true)))
  assert.ok(!g.setSkip(3,true,token,ids))
  assert.ok(!g.setSkip(g.bots[0],true,token,ids))
  assert.ok(g.setSkip(0,true,token,ids))
  assert.ok(g.setSkip(1,true,token,ids))
  for(const id of ids)assert.deepEqual(g.view(id,ids,true).visibleSkips,[0,1])
  assert.equal(g.phase,'Discussion')
  const remaining=[0,1,3]
  g.disconnect(2,remaining)
  assert.equal(g.phase,'Nomination')
  assert.ok(!g.setSkip(0,true,token,remaining))
  assert.ok(g.choose(0,1,g.token,remaining))
  assert.deepEqual(g.view(1,remaining,true).visibleSkips,[])
  assert.ok(g.setSkip(1,true,g.token,remaining))
  assert.equal(g.phase,'Voting')
  const voteToken=g.token
  for(const id of remaining){
    assert.ok(!g.view(id,remaining,true).canSkip)
    assert.ok(!g.setSkip(id,true,voteToken,remaining))
  }
  assert.equal(g.token,voteToken)
})

test('players customize their lobby avatar and name, not bots or active seats in play',()=>{
  const g=new Match()
  g.configure([0,1],{...auto,bots:3})
  const profile={name:'Mèo Mướp',animal:'Cat',color:3}
  assert.ok(g.setProfile(1,profile))
  assert.ok(!g.setProfile(0,{...profile,name:'mÈo Mướp'}))
  assert.ok(!g.setProfile(g.bots[0],{...profile,name:'Bot'}))
  for(const input of [null,{name:''},{name:'A: B'},{name:'T'.repeat(17)},{color:-1},{color:16},{animal:'bad'}])
    assert.ok(!g.setProfile(1,input&&{...profile,...input}))
  const view=g.view(0,[0,1],true)
  assert.equal(view.names[1],profile.name)
  assert.deepEqual(view.looks[1],{animal:'Cat',color:3})
  assert.ok(startPlaying(g))
  assert.ok(!g.setProfile(1,{...profile,name:'X'}))
  assert.equal(announcement('vi','Mèo Mướp was taken by the pack.'),'Mèo Mướp đã bị sói cắn.')
  assert.equal(announcement('vi','Mèo Mướp is Seer.'),'Mèo Mướp là Tiên tri.')
})
test('lobby disconnect releases the name and appearance for a new guest',()=>{
  const g=new Match()
  g.configure([0,1],auto)
  assert.ok(g.setProfile(1,{name:'Linh',animal:'Deer',color:10}))
  g.disconnect(1,[0])
  assert.equal(g.names[1],'Ash')
  assert.deepEqual(g.looks[1],{animal:'Fox',color:1})
  assert.ok(g.setProfile(0,{name:'Linh',animal:'Panda',color:5}))
})

test('the five new avatars are available to every player in the room',()=>{
  const g=new Match()
  const animals=['Dog','Mouse','Duck','Chicken','Elephant']
  const labels=['Chó','Chuột','Vịt','Gà','Voi']
  animals.forEach((animal,id)=>{
    assert.ok(g.setProfile(id,{name:names[id],animal,color:id}))
    assert.equal(translate('vi',animal),labels[id])
  })
  startPlaying(g)
  assert.deepEqual(g.view(5,seats,true).looks.slice(0,5).map(look=>look.animal),animals)
})

function witchGame(){
  const g=new Match()
  g.configure(seats.slice(0,7),{...auto,custom:{...emptyDeck(),Witch:1,'Wolf Mage':1,Guardian:1,Jester:1,Villager:3}})
  assert.ok(startPlaying(g))
  const role=r=>g.roles.indexOf(r)
  return {g,w:role('Witch'),wolf:role('Wolf Mage'),guard:role('Guardian'),j:role('Jester'),v:role('Villager')}
}
test('healing is a single private answer each shared night, retained on no bite or a blocked bite',()=>{
  const {g,w,wolf,v,guard}=witchGame()
  const view=id=>g.view(id,g.roster,true)
  for(const blocked of [false,true]){
    assert.equal(g.nightStep,'Hunt')
    assert.equal(view(w).potions.askHeal,true)
    assert.equal(view(wolf).potions,undefined)
    assert.equal(g.decideHeal(wolf,true,g.token),false)
    assert.equal(g.decideHeal(w,true,g.token-1),false)
    assert.equal(g.decideHeal(w,'yes',g.token),false)
    assert.ok(g.decideHeal(w,true,g.token))
    assert.equal(g.decideHeal(w,false,g.token),false)
    assert.equal(view(w).potions.askHeal,false)
    assert.ok(view(w).canSkip)
    if(blocked){
      assert.ok(g.choose(guard,v,g.token))
      assert.ok(g.choose(wolf,v,g.token))
    }
    expire(g,60)
    assert.equal(g.phase,'Discussion')
    assert.equal(g.living.length,7)
    assert.equal(view(w).potions,undefined)
    assert.equal(g.decideHeal(w,true,g.token),false)
    expire(g,300)
    expire(g,30)
  }
  assert.equal(view(w).potions.askHeal,true)
})
test('a Witch can self-rescue and poison in the same turn, each exactly once',()=>{
  const {g,w,wolf,j}=witchGame()
  assert.ok(g.decideHeal(w,true,g.token))
  assert.ok(g.choose(wolf,w,g.token))
  assert.ok(g.targets(w).includes(w))
  assert.ok(g.choose(w,j,g.token))
  assert.equal(g.view(wolf,g.roster,true).actions[w],undefined)
  expire(g,60)
  assert.equal(g.alive[w],true)
  assert.equal(g.alive[j],false)
  assert.equal(g.phase,'Discussion')
  assert.equal(announcement('vi',g.news),'Đã chết đêm qua · '+names[j])
  expire(g,300)
  expire(g,30)
  assert.equal(g.decideHeal(w,true,g.token),false)
  assert.ok(!g.choose(w,wolf,g.token))
  assert.deepEqual(g.targets(w),[])
  assert.equal(g.view(w,g.roster,true).canSkip,false)
})
test('declining a heal preserves the potion and poison still resolves with the bite',()=>{
  const {g,w,wolf,v,j}=witchGame()
  assert.ok(g.decideHeal(w,false,g.token))
  assert.ok(!g.decideHeal(w,true,g.token))
  assert.ok(g.choose(wolf,v,g.token))
  assert.ok(g.choose(w,j,g.token))
  expire(g,60)
  assert.ok(!g.alive[v]&&!g.alive[j])
  assert.equal(g.phase,'Discussion')
  expire(g,300)
  expire(g,30)
  assert.ok(g.decideHeal(w,true,g.token))
  assert.equal(g.choose(wolf,v,g.token),false)
  assert.ok(g.choose(wolf,w,g.token))
  expire(g,60)
  assert.ok(g.alive[w])
})
test('Jester heartbreak does not win and a tied vote does not exile the Jester',()=>{
  const {g,j,v,wolf}=witchGame()
  g.enter('Nomination','',30)
  g.choose(v,j,g.token)
  g.choose(j,v,g.token)
  expire(g,30)
  for(let k=0;k<2;k++){
    for(const i of g.living)g.choose(i,g.accused,g.token)
  }
  assert.ok(g.alive[j]&&g.alive[v])
  g.lovers=[v,j]
  g.choose(wolf,v,g.token)
  expire(g,60)
  assert.equal(g.linkedDeath,j)
  assert.equal(g.phase,'Discussion')
})

function newRoles(){
  const g=new Match()
  g.configure(seats.slice(0,7),{...auto,custom:{...emptyDeck(),Werewolf:1,Hunter:2,Missionary:1,Enchanter:1,Villager:2}})
  assert.ok(startPlaying(g))
  const by=role=>g.living.filter(i=>g.roles[i]===role)
  return {g,w:by('Werewolf')[0],m:by('Missionary')[0],e:by('Enchanter')[0],hunters:by('Hunter'),villagers:by('Villager')}
}
test('only the dead Hunter can shoot, including another Hunter, before checking victory',()=>{
  const {g,w,hunters:[a,b]}=newRoles()
  assert.equal(g.choose(a,w,g.token),false)
  g.choose(w,a,g.token)
  g.tick(g.roster,Infinity)
  assert.equal(g.phase,'Hunter shot')
  assert.equal(g.alive[a],false)
  assert.deepEqual(g.targets(a),g.living)
  assert.equal(g.choose(b,w,g.token),false)
  assert.ok(g.choose(a,b,g.token))
  assert.equal(g.view(b,g.roster,true).hunter,b)
  assert.equal(g.choose(b,a,g.token),false)
  assert.ok(g.choose(b,w,g.token))
  assert.equal(g.phase,'Village wins')
})
test('an exiled Hunter can let the shot expire and continue to night',()=>{
  const {g,hunters:[a]}=newRoles()
  g.tick(g.roster,Infinity)
  g.tick(g.roster,Infinity)
  g.choose(g.living.find(i=>i!==a),a,g.token)
  g.tick(g.roster,Infinity)
  for(const i of g.living)g.choose(i,a,g.token)
  assert.equal(g.phase,'Hunter shot')
  g.tick(g.roster,Infinity)
  assert.equal(g.phase,'Night')
  assert.equal(g.living.length,6)
})
test('silence lasts one day, blocks speaking even as nominee and allows listening and voting',()=>{
  const {g,e,w}=newRoles()
  assert.ok(g.choose(e,w,g.token))
  g.tick(g.roster,Infinity)
  assert.equal(g.allowed(w),false)
  assert.equal(g.canHear(e,w),false)
  assert.equal(g.canHear(w,e),true)
  g.tick(g.roster,Infinity)
  g.choose(e,w,g.token)
  g.tick(g.roster,Infinity)
  assert.equal(g.allowed(w),false)
  assert.ok(g.choose(w,w,g.token))
  g.tick(g.roster,Infinity)
  assert.equal(g.allowed(w),true)
  g.tick(g.roster,Infinity)
  assert.equal(g.allowed(w),true)
})
test('cult membership preserves roles and only a surviving Missionary wins with all survivors recruited',()=>{
  const {g,w,m}=newRoles()
  for(const target of [w,...g.living.filter(i=>i!==m&&i!==w)]){
    assert.ok(g.choose(m,target,g.token))
    assert.equal(g.choose(m,w,g.token),false)
    g.tick(g.roster,Infinity)
    assert.equal(g.view(w,g.roster,true).recruited,true)
    assert.deepEqual(g.view(w,g.roster,true).recruits,[])
    assert.equal(g.wolf(w),true)
    if(finished(g.phase))break
    g.tick(g.roster,Infinity)
    g.tick(g.roster,Infinity)
    assert.equal(g.targets(m).includes(w),false)
    assert.equal(g.channel(w),'Pack')
  }
  assert.equal(g.phase,'Missionary wins')
  assert.equal(g.view(w,g.roster,true).winner,m)
})
test('a dead Missionary cannot win through recruits',()=>{
  const {g,w,m}=newRoles()
  g.choose(m,w,g.token)
  g.choose(w,m,g.token)
  g.tick(g.roster,Infinity)
  assert.equal(g.phase,'Discussion')
  g.disconnect(w,g.roster.filter(i=>i!==w))
  assert.equal(g.phase,'Village wins')
})

function killerGame(extra={}){
  const g=new Match()
  const custom={...emptyDeck(),'Alpha Wolf':1,'Serial Killer':1,Witch:1,Villager:3,...extra}
  g.configure(seats.slice(0,6),{...auto,custom})
  assert.ok(startPlaying(g))
  const by=role=>g.living.filter(i=>g.roles[i]===role)
  return {g,alpha:by('Alpha Wolf')[0],killer:by('Serial Killer')[0],witch:by('Witch')[0],villagers:by('Villager')}
}
test('wolves can bite a packmate, with the Alpha vote counting twice',()=>{
  const {g,alpha,witch}=killerGame({'Wolf Mage':1,Villager:2})
  const mage=g.roles.indexOf('Wolf Mage')
  for(const [actor,target] of [[alpha,mage],[mage,alpha]]){
    assert.ok(selectable(g.view(actor,g.roster,true),target))
    assert.ok(g.point(actor,target,g.token))
    assert.equal(g.view(target,g.roster,true).actions[actor],target)
    assert.equal(g.view(witch,g.roster,true).actions[actor],undefined)
    assert.ok(g.choose(actor,target,g.token))
  }
  g.tick(g.roster,Infinity)
  assert.equal(g.alive[mage],false)
  assert.equal(g.alive[alpha],true)
})
test('Alpha Wolf has two hunt votes but just one exile vote',()=>{
  const {g,alpha,killer,witch,villagers:[v]}=killerGame({Werewolf:1,Villager:2})
  const wolf=g.roles.indexOf('Werewolf')
  assert.equal(g.channel(alpha),'Pack')
  assert.equal(g.targets(alpha).includes(wolf),true)
  assert.equal(g.view(wolf,g.roster,true).pack.includes(alpha),true)
  assert.ok(g.choose(alpha,v,g.token))
  assert.ok(g.choose(wolf,witch,g.token))
  const original=Math.random
  try{Math.random=()=>.99;g.tick(g.roster,Infinity)}finally{Math.random=original}
  assert.equal(g.alive[v],false)
  assert.equal(g.alive[witch],true)
  g.tick(g.roster,Infinity)
  g.choose(alpha,killer,g.token)
  g.tick(g.roster,Infinity)
  g.choose(alpha,killer,g.token)
  g.choose(wolf,killer,g.token)
  g.tick(g.roster,Infinity)
  assert.equal(g.alive[killer],true)
  assert.equal(g.phase,'Night')
})
test('an immune bite leaves the healing potion available for a knife attack',()=>{
  const {g,alpha,killer,witch,villagers:[v]}=killerGame()
  assert.equal(g.channel(killer),'Silent')
  assert.deepEqual(g.view(killer,g.roster,true).pack,[])
  assert.ok(g.decideHeal(witch,true,g.token))
  assert.ok(g.choose(alpha,killer,g.token))
  assert.equal(g.choose(killer,killer,g.token),false)
  assert.ok(g.choose(killer,v,g.token))
  assert.equal(g.choose(killer,witch,g.token),false)
  assert.equal(g.view(alpha,g.roster,true).actions[killer],undefined)
  g.tick(g.roster,Infinity)
  assert.equal(g.alive[killer],true)
  assert.equal(g.alive[v],true)
  g.tick(g.roster,Infinity)
  g.tick(g.roster,Infinity)
  assert.equal(g.view(witch,g.roster,true).potions.askHeal,false)
})
test('a living Serial Killer prevents wolf parity and village wins until the last kill',()=>{
  const {g,killer,alpha}=killerGame()
  for(const i of g.living.filter(i=>i!==killer&&i!==alpha)){
    g.disconnect(i,g.living.filter(j=>j!==i))
  }
  assert.equal(g.phase,'Night')
  assert.ok(g.choose(killer,alpha,g.token))
  assert.ok(g.choose(alpha,killer,g.token))
  g.tick(g.roster,Infinity)
  assert.equal(g.phase,'Serial Killer wins')
  assert.ok(finished(g.phase))
  assert.equal(g.view(alpha,g.roster,true).winner,killer)
})
test('the village still needs to eliminate the Serial Killer after the last wolf dies',()=>{
  const {g,killer,alpha,witch}=killerGame()
  g.choose(killer,alpha,g.token)
  g.tick(g.roster,Infinity)
  assert.equal(g.phase,'Discussion')
  g.tick(g.roster,Infinity)
  g.tick(g.roster,Infinity)
  g.choose(witch,killer,g.token)
  g.choose(killer,witch,g.token)
  g.tick(g.roster,Infinity)
  assert.equal(g.alive[witch],false)
  assert.equal(g.phase,'Village wins')
})
test('two independent killers can eliminate each other for a draw',()=>{
  const {g}=killerGame({'Serial Killer':2,Villager:2})
  const [a,b]=g.living.filter(i=>g.roles[i]==='Serial Killer')
  for(const i of g.living.filter(i=>i!==a&&i!==b))g.disconnect(i,g.living.filter(j=>j!==i))
  g.choose(a,b,g.token)
  g.choose(b,a,g.token)
  g.tick(g.roster,Infinity)
  assert.equal(g.phase,'Draw')
  assert.ok(finished(g.phase))
})

function detentionGame(officers=1){
  const g=new Match()
  const custom={...emptyDeck(),Werewolf:1,'Alpha Wolf':1,Officer:officers,Medium:1,Witch:1,'Serial Killer':1,Villager:4-officers}
  g.configure(seats.slice(0,9),{...auto,custom})
  assert.ok(startPlaying(g))
  const by=role=>g.living.filter(i=>g.roles[i]===role)
  return {g,o:by('Officer')[0],second:by('Officer')[1],m:by('Medium')[0],w:by('Werewolf')[0],a:by('Alpha Wolf')[0],k:by('Serial Killer')[0],witch:by('Witch')[0],v:by('Villager')}
}
function nextNight(g){
  for(const phase of ['Discussion','Nomination']){
    assert.equal(g.phase,phase)
    g.tick(g.roster,Infinity)
  }
  assert.equal(g.phase,'Night')
}
test('daytime detention is private, optional and limited to two nonconsecutive uses on the same player',()=>{
  const {g,o,w,witch}=detentionGame()
  const view=i=>g.view(i,g.roster,true)
  assert.equal(g.nightStep,'Hunt')
  assert.equal(g.scheduleDetention(o,w,g.token),false)
  g.tick(g.roster,Infinity)
  assert.equal(view(o).arrestsLeft,2)
  assert.ok(g.scheduleDetention(o,w,g.token))
  assert.equal(view(w).scheduled,undefined)
  assert.equal(view(o).scheduled,w)
  assert.equal(g.channel(w),'Village')
  assert.equal(g.scheduleDetention(o,witch,g.token),false)
  nextNight(g)
  assert.equal(g.nightStep,'Hunt')
  assert.deepEqual(g.targets(o),[w])
  assert.equal(g.choose(o,witch,g.token),false)
  assert.equal(view(o).arrestsLeft,1)
  g.tick(g.roster,Infinity)
  assert.equal(g.channel(w),'Village')
  assert.equal(g.scheduleDetention(o,w,g.token),false)
  nextNight(g)
  assert.equal(g.nightStep,'Hunt')
  assert.equal(view(o).arrestsLeft,1)
  g.tick(g.roster,Infinity)
  g.tick(g.roster,Infinity)
  assert.equal(g.phase,'Nomination')
  assert.ok(g.scheduleDetention(o,w,g.token))
  g.tick(g.roster,Infinity)
  assert.ok(g.choose(o,w,g.token))
  g.tick(g.roster,Infinity)
  assert.equal(g.alive[w],false)
  assert.equal(view(o).arrestsLeft,0)
  assert.equal(g.scheduleDetention(o,witch,g.token),false)
})
test('an Officer can schedule after voting and an exiled target costs no charge',()=>{
  const {g,o,w,v:[target]}=detentionGame()
  g.tick(g.roster,Infinity)
  g.tick(g.roster,Infinity)
  g.choose(o,target,g.token)
  g.tick(g.roster,Infinity)
  assert.equal(g.phase,'Voting')
  for(const i of g.living)if(i!==target)g.choose(i,target,g.token)
  assert.ok(g.scheduleDetention(o,target,g.token))
  assert.equal(g.view(o,g.roster,true).choice,target)
  assert.ok(g.choose(target,target,g.token))
  assert.equal(g.nightStep,'Hunt')
  assert.equal(g.alive[target],false)
  assert.equal(g.view(o,g.roster,true).arrestsLeft,2)
  assert.deepEqual(g.targets(o),[])
  assert.equal(g.channel(w),'Pack')
})
test('interrogation isolates voice, chat, gestures and actions between distinct pairs and the pack',()=>{
  const {g,o,second,w,a,witch}=detentionGame(2)
  g.tick(g.roster,Infinity)
  assert.ok(g.scheduleDetention(o,w,g.token))
  assert.ok(g.scheduleDetention(second,witch,g.token))
  nextNight(g)
  const view=i=>g.view(i,g.roster,true)
  assert.equal(view(w).detained,true)
  assert.equal(view(witch).potions,undefined)
  assert.equal(g.decideHeal(witch,true,g.token),false)
  assert.equal(g.choose(w,o,g.token),false)
  for(const [i,j] of [[o,w],[w,o],[second,witch],[witch,second]]){
    assert.ok(g.canHear(i,j)&&g.sameChannel(i,j))
    assert.equal(g.seesMotion(i,j),!view(i).detained)
    assert.equal(view(i).interrogation,view(i).detained?undefined:j)
    assert.ok(view(i).canSkip)
  }
  for(const i of [second,witch,a]){
    assert.ok(!g.canHear(i,w)&&!g.sameChannel(i,w)&&!g.seesMotion(i,w))
    assert.ok(!g.canHear(w,i))
  }
  assert.ok(g.point(o,w,g.token))
  assert.equal(view(w).actions[o],undefined)
  assert.deepEqual(view(w).visibleMotion,[w])
  const angles=seats.map(()=>1)
  const packet=roomPacket(g,w,g.roster,angles,angles,new Uint8Array(seats.length).fill(190))
  assert.deepEqual([...packet.slice(8+3*o,11+3*o)],[0,0,0])
  assert.equal(chatLine('vi',g.chatMessage(o,'Hello')),'[Tra khảo] Cảnh sát: Hello')
  assert.equal(chatLine('en',g.chatMessage(second,'Hi')),'[Interrogation] Officer: Hi')
  assert.equal(g.chatMessage(w,'Hi'),'[Interrogation] '+g.names[w]+': Hi')
  assert.equal(view(second).actions[o],undefined)
  assert.equal(view(a).interrogation,undefined)
})
test('only the assigned officer sounds different to each prisoner during interrogation',()=>{
  const {g,o,second,w,witch}=detentionGame(2)
  g.tick(g.roster,Infinity)
  g.scheduleDetention(o,w,g.token)
  g.scheduleDetention(second,witch,g.token)
  assert.equal(g.masksVoice(o,w),false)
  nextNight(g)
  for(const speaker of g.roster)for(const listener of g.roster){
    assert.equal(g.masksVoice(speaker,listener),
      (speaker===o&&listener===w)||(speaker===second&&listener===witch))
  }
  g.tick(g.roster,Infinity)
  assert.equal(g.masksVoice(o,w),false)
  assert.equal(g.canHear(w,o),true)
})
test('jail blocks the pack, poison and killer without spending a heal',()=>{
  const {g,o,w,k,witch,v:[target]}=detentionGame()
  g.tick(g.roster,Infinity)
  g.scheduleDetention(o,target,g.token)
  nextNight(g)
  assert.ok(g.choose(w,target,g.token))
  assert.ok(g.decideHeal(witch,true,g.token))
  assert.ok(g.choose(witch,target,g.token))
  assert.ok(g.choose(k,target,g.token))
  g.tick(g.roster,Infinity)
  assert.equal(g.alive[target],true)
  nextNight(g)
  assert.equal(g.view(witch,g.roster,true).potions.askHeal,true)
})
test('a detained Medium cannot speak to ghosts or revive, and ghosts do not block skipping',()=>{
  const {g,m,o,v:[ghost]}=detentionGame()
  g.alive[ghost]=false
  g.tick(g.roster,Infinity)
  g.scheduleDetention(o,m,g.token)
  nextNight(g)
  assert.equal(g.choose(m,ghost,g.token),false)
  assert.equal(g.canHear(ghost,m),false)
  assert.equal(g.seesMotion(m,ghost),false)
  assert.equal(g.view(ghost,g.roster,true).canSkip,false)
})
test('Medium selects only present ghosts, revives at dawn before victory and keeps ghost chat after use',()=>{
  const {g,o,m,v:[ghost,other,absent]}=detentionGame()
  g.alive[ghost]=g.alive[other]=g.alive[absent]=false
  const view=()=>g.view(m,g.roster,true)
  assert.ok(g.choose(m,absent,g.token))
  g.disconnect(absent,g.roster.filter(i=>i!==absent))
  assert.deepEqual(g.targets(m),[ghost,other])
  assert.deepEqual(g.roster.filter(i=>selectable(view(),i)),[ghost,other])
  assert.ok(g.point(m,ghost,g.token))
  assert.ok(g.choose(m,ghost,g.token))
  assert.equal(g.alive[ghost],false)
  assert.equal(g.choose(m,other,g.token),false)
  g.tick(g.roster,Infinity)
  assert.ok(g.alive[ghost])
  assert.deepEqual(view().revived,[ghost])
  assert.equal(g.channel(ghost),'Village')
  nextNight(g)
  assert.ok(g.canHear(m,other))
  assert.equal(g.choose(m,other,g.token),false)
})

function priestGame(wolf='Werewolf'){
  const g=new Match()
  g.configure(seats.slice(0,7),{...auto,custom:{...emptyDeck(),Priest:1,[wolf]:1,Hunter:1,Villager:4}})
  assert.ok(startPlaying(g))
  const role=r=>g.roles.indexOf(r)
  return {g,p:role('Priest'),w:role(wolf),h:role('Hunter'),v:g.living.filter(i=>g.roles[i]==='Villager')}
}
test('holy water recognizes every wolf, including a Wolf Mage, but cannot be used at night',()=>{
  for(const wolf of ['Werewolf','Wolf Mage','Alpha Wolf']){
    const {g,p,w,v:[other]}=priestGame(wolf)
    const night=g.token
    assert.equal(g.throwWater(p,w,night),false)
    g.tick(g.roster,Infinity)
    assert.ok(g.view(p,g.roster,true).dayTargets.length>0)
    assert.equal(g.view(w,g.roster,true).dayTargets.length>0,false)
    assert.equal(g.throwWater(p,w,night),false)
    assert.equal(g.throwWater(other,w,g.token),false)
    assert.equal(g.view(p,g.roster,true).dayTargets.includes(p),false)
    assert.equal(g.throwWater(p,p,g.token),false)
    assert.equal(g.throwWater(p,15,g.token),false)
    assert.ok(g.throwWater(p,w,g.token))
    assert.equal(g.phase,'Village wins')
    assert.ok(g.alive[p]&&!g.alive[w])
  }
})
test('a wrong throw during nomination kills only the Priest and their bottle stays spent after revival',()=>{
  const {g,p,w,v:[other]}=priestGame()
  g.tick(g.roster,Infinity)
  g.tick(g.roster,Infinity)
  g.choose(p,w,g.token)
  g.choose(other,p,g.token)
  assert.ok(g.throwWater(p,other,g.token))
  assert.equal(g.phase,'Nomination')
  assert.ok(!g.alive[p]&&g.alive[other])
  assert.equal(g.choices.size,0)
  g.alive[p]=true
  assert.equal(g.throwWater(p,w,g.token),false)
})
test('holy water remains available after voting, and a dead nominee is skipped',()=>{
  const {g,p,w,v:[a,b]}=priestGame()
  g.enter('Voting','',30)
  g.nominees=[p,a]
  g.accused=p
  g.choose(p,p,g.token)
  assert.ok(g.throwWater(p,b,g.token))
  assert.equal(g.accused,a)
  assert.ok(g.alive[b]&&g.alive[w])
  assert.equal(g.throwWater(p,w,g.token),false)
})
test('a linked Hunter interrupts a throw and the ballot resumes with the surviving votes',()=>{
  const {g,p,h,v:[a,b,c]}=priestGame()
  g.lovers=[p,h]
  g.enter('Voting','',20)
  g.nominees=[a]
  g.accused=a
  g.choose(b,a,g.token)
  g.choose(c,a,g.token)
  assert.ok(g.throwWater(p,b,g.token))
  assert.equal(g.phase,'Hunter shot')
  assert.ok(g.choose(h,c,g.token))
  assert.equal(g.phase,'Voting')
  assert.equal(g.accused,a)
  assert.deepEqual([...g.choices],[[b,a]])
  assert.ok(g.deadline-Date.now()>18000)
})
test('daytime aiming during a ballot is independent of the nominee and excludes unavailable targets',()=>{
  for(const role of ['Priest','Officer']){
    const g=new Match()
    g.configure(seats.slice(0,6),{...auto,custom:{...emptyDeck(),Werewolf:1,[role]:1,Villager:4}})
    startPlaying(g)
    const actor=g.roles.indexOf(role)
    const [dead,nominee,other]=g.living.filter(i=>g.roles[i]==='Villager')
    g.alive[dead]=false
    g.enter('Voting','',30)
    g.accused=nominee
    const view=g.view(actor,g.roster,true)
    assert.deepEqual(view.targets,[nominee])
    assert.deepEqual(g.roster.filter(i=>selectable(view,i)),view.dayTargets)
    assert.ok(selectable(view,other))
    assert.notEqual(nextSeat(view,nominee,1),nominee)
    assert.equal(g.choose(actor,other,g.token),false)
    assert.equal(g.choose(actor,nominee,g.token),true)
    assert.ok(selectable(g.view(actor,g.roster,true),other))
  }
})

import {roomCode,normalizeCode} from '../room.ts'
test('room codes have six unambiguous characters and accept lowercase input',()=>{
  for(let i=0;i<100;i++){
    const code=roomCode()
    assert.match(code,/^[A-HJ-NP-Z2-9]{6}$/)
    assert.equal(normalizeCode(' '+code.toLowerCase()+' '),code)
  }
  for(const invalid of ['','ABCDE','ABCD234','ABCD01','ABCDIO','AB CDE','ABC-23'])
    assert.equal(normalizeCode(invalid),'')
})

test('self-protection blocks a bite and cannot be repeated on consecutive nights',()=>{
  const g=specialGame(),id=g.roles.indexOf('Guardian'),wolf=g.roles.indexOf('Werewolf')
  assert.ok(g.point(id,id,g.token))
  assert.equal(g.view(id,g.roster,true).actions[id],id)
  assert.ok(g.choose(id,id,g.token))
  assert.ok(g.choose(wolf,id,g.token))
  g.tick(g.roster,Infinity)
  assert.ok(g.alive[id])
  nextNight(g)
  assert.equal(g.point(id,id,g.token),false)
  assert.equal(g.choose(id,id,g.token),false)
})

test('Cupid can join the pair once and self-targeting resolves at dawn',()=>{
  const g=cupidGame(),id=g.roles.indexOf('Cupid'),partner=g.roles.indexOf('Guardian')
  assert.ok(g.choose(id,id,g.token))
  assert.equal(g.choose(id,id,g.token),false)
  assert.ok(g.choose(id,partner,g.token))
  g.tick(g.roster,Infinity)
  assert.equal(g.view(id,g.roster,true).partner.id,partner)
  const {g:night,e,m,w}=newRoles()
  for(const actor of [e,m])assert.ok(night.choose(actor,actor,night.token))
  night.tick(night.roster,Infinity)
  assert.ok(night.view(e,night.roster,true).silenced)
  nextNight(night)
  assert.ok(night.choose(w,w,night.token))
  night.tick(night.roster,Infinity)
  assert.equal(night.alive[w],false)
  assert.ok(night.view(m,night.roster,true).recruited)
  const witch=witchGame()
  assert.ok(witch.g.choose(witch.w,witch.w,witch.g.token))
  witch.g.tick(witch.g.roster,Infinity)
  assert.equal(witch.g.alive[witch.w],false)
})

test('restricted roles can nominate themselves but cannot use their skills on themselves',()=>{
  for(const g of [specialGame(),detentionGame().g,priestGame().g]){
    for(const i of g.living){
      const allowed=['Werewolf','Wolf Mage','Alpha Wolf','Guardian','Witch'].includes(g.roles[i])
      assert.equal(g.point(i,i,g.token),allowed,g.roles[i])
      assert.equal(g.choose(i,i,g.token),allowed,g.roles[i])
    }
    g.enter('Nomination','',30)
    for(const i of g.living){
      assert.equal(g.view(i,g.roster,true).dayTargets.includes(i),false)
      assert.equal(g.scheduleDetention(i,i,g.token),false)
      assert.equal(g.throwWater(i,i,g.token),false)
      assert.ok(g.choose(i,i,g.token))
    }
    g.tick(g.roster,Infinity)
    assert.deepEqual(g.view(0,g.roster,true).nominees,g.living)
  }
})

test('a mixed ballot waits for the nominee, then advances on the final No or disconnect',()=>{
  for(const disconnect of [false,true]){
    const g=new Match()
    startPlaying(g)
    const [a,b,last]=g.living.filter(i=>g.roles[i]==='Villager')
    g.enter('Nomination','',30)
    g.choose(a,a,g.token)
    g.choose(b,b,g.token)
    expire(g,30)
    const ballot=g.token
    const pending=disconnect?last:a
    for(const i of g.living)if(i!==pending)assert.ok(g.choose(i,i===b?a:-1,ballot))
    assert.equal(g.accused,a)
    assert.equal(g.token,ballot)
    if(disconnect)g.disconnect(last,seats.filter(i=>i!==last))
    else assert.ok(g.choose(a,-1,ballot))
    assert.equal(g.phase,'Voting')
    assert.equal(g.accused,b)
    assert.equal(g.choices.size,0)
    assert.equal(g.choose(b,-1,ballot),false)
    for(const i of g.living)assert.ok(g.choose(i,-1,g.token))
    assert.equal(g.phase,'Night')
  }
})

test('pending bot votes resolve immediately after the last human vote',()=>{
  const g=new Match()
  g.configure([0],{...auto,bots:4})
  startPlaying(g)
  g.enter('Nomination','',30)
  assert.ok(g.choose(0,0,g.token))
  g.tick([0],Infinity)
  const ballot=g.token
  assert.equal(g.phase,'Voting')
  assert.equal(g.choices.size,0)
  assert.ok(g.choose(0,-1,ballot,[0]))
  assert.notEqual(g.token,ballot)
  assert.equal(g.choose(0,-1,ballot,[0]),false)
})

test('inspections reveal only the nature of each role, in both languages',()=>{
  const expected={
    Evil:['Werewolf','Alpha Wolf'],
    Unknown:['Wolf Mage','Witch','Hunter','Officer','Jester','Missionary','Serial Killer'],
    Good:['Villager','Hound','Fortune Teller','Seer','Guardian','Mayor','Cupid','Medium','Enchanter','Priest']
  }
  assert.deepEqual(Object.values(expected).flat().sort(),[...roles].sort())
  for(const [result,group] of Object.entries(expected)){
    for(const role of group){
      const g=new Match()
      startPlaying(g)
      g.roles[0]='Seer'
      g.roles[1]=role
      assert.ok(g.choose(0,1,g.token))
      const secret=g.view(0,seats,true).secret
      assert.equal(secret,names[1]+' · '+result)
      assert.equal(announcement('vi',secret),names[1]+' · '+translate('vi',result))
      assert.equal(g.view(1,seats,true).secret,'')
    }
  }
})

test('both lovers read as Unknown across teams or with any independent partner',()=>{
  for(const [a,b,first,second] of [
    ['Werewolf','Villager','Unknown','Unknown'],
    ['Jester','Missionary','Unknown','Unknown'],
    ['Alpha Wolf','Jester','Unknown','Unknown'],
    ['Villager','Missionary','Unknown','Unknown'],
    ['Werewolf','Alpha Wolf','Evil','Evil'],
    ['Wolf Mage','Werewolf','Unknown','Evil'],
    ['Villager','Hunter','Good','Unknown']
  ]){
    const g=new Match()
    startPlaying(g)
    g.roles.splice(0,4,a,b,'Seer','Seer')
    g.lovers=[0,1]
    assert.ok(g.choose(2,0,g.token))
    assert.ok(g.choose(3,1,g.token))
    assert.equal(g.view(2,seats,true).secret,names[0]+' · '+first)
    assert.equal(g.view(3,seats,true).secret,names[1]+' · '+second)
  }
})

import {startPlaying} from './start-playing.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,count} from '../match.ts'
import {guestSeat,hostWaitingSeat,pendingSeat,roomCanHear,waitingTable,waitingSeat} from '../waiting.ts'
import {spectatorPacket,roomPacket,readMotion} from '../poses.ts'
import {validProfile} from '../profiles.ts'

test('waiting room joins lobby voice, then listens to the table without talking back',()=>{
  const match=new Match()
  const outer=count
  for(const phase of ['Lobby','Night','Discussion','Nomination','Voting','Hunter shot','Village wins','Lobby']){
    match.phase=phase
    assert.equal(roomCanHear(match,0,outer),phase==='Lobby')
    assert.equal(roomCanHear(match,outer,0),match.allowed(0))
    assert.equal(roomCanHear(match,outer,outer+1),true)
    assert.equal(roomCanHear(match,0,1),match.canHear(0,1))
    assert.equal(roomCanHear(match,outer,outer),false)
    assert.equal(roomCanHear(match,outer,pendingSeat),false)
    assert.equal(roomCanHear(match,pendingSeat,0),false)
  }
})
test('spectator roster has stable seat IDs and no secret actions',()=>{
  const game=new Match()
  startPlaying(game)
  const visible=waitingTable(game)
  assert.deepEqual(Object.keys(visible).sort(),['lobby','night','table'])
  assert.equal(visible.night,true)
  for(const p of visible.table)assert.deepEqual(Object.keys(p).sort(),['alive','animal','bot','color','id','name'])
  game.choices.set(0,1)
  game.secrets[0]='private'
  assert.deepEqual(waitingTable(game),visible)
  const seat=visible.table[1]
  game.alive[seat.id]=false
  const dead=waitingTable(game)
  assert.deepEqual(dead.table[1],{...seat,alive:false})
  game.alive[seat.id]=true
  assert.deepEqual(waitingTable(game),visible)
  for(let i=count;i<pendingSeat;i++)assert.equal(validProfile(waitingSeat(i)),true)
})

test('night spectators see silent players turn without receiving their voice levels or actions',()=>{
  const game=new Match()
  startPlaying(game)
  game.roles[0]=game.roles[1]='Villager'
  const yaw=Array(count).fill(0),pitch=Array(count).fill(0)
  yaw[1]=Math.PI
  pitch[1]=-.68
  const packet=spectatorPacket(true,[0,1],yaw,pitch)
  const angles=readMotion(packet,1,count*2,{})
  assert.deepEqual([...angles.slice(0,6)],[128,128,255,1,0,0])
  assert.equal(readMotion(packet,0,count*2,{}),undefined)
  const player=roomPacket(game,0,[0,1],yaw,pitch,new Uint8Array(count).fill(199))
  assert.deepEqual([...readMotion(player,game.token,count*3,{}).slice(3,6)],[0,0,0])
})

test('a guest keeps their character when a name needs a temporary suffix',async()=>{
  const {availableProfile,readProfile}=await import('../profiles.ts')
  const original={name:'Mèo Mướp',animal:'Cat',color:4}
  const profile=readProfile({...original,id:0,host:true})
  assert.deepEqual(profile,original)
  assert.equal(readProfile({...original,animal:'bad'}),undefined)
  assert.deepEqual(availableProfile(profile,['mèo mướp','Mèo Mướp 2']),{...original,name:'Mèo Mướp 3'})
  assert.deepEqual(profile,original)
  const long={...profile,name:'1234567890123456'}
  assert.ok(validProfile(availableProfile(long,[long.name])))
})

test('guests take the next free seat before play, reserving seat zero for the host',()=>{
  const game=new Match()
  game.configure([0],{...game.setup,bots:count-2})
  assert.equal(guestSeat(game),1)
  game.configure([0,1],game.setup)
  assert.equal(guestSeat(game),undefined)
  game.configure([1],game.setup)
  assert.equal(guestSeat(game),undefined)
  game.configure([],game.setup)
  assert.equal(guestSeat(game),1)
  game.phase='Night'
  assert.equal(guestSeat(game),undefined)
  assert.equal(roomCanHear(game,hostWaitingSeat,1),game.allowed(1))
  assert.equal(roomCanHear(game,hostWaitingSeat,count),true)
})

test('waiting listeners hear living speakers and ghosts but never a silenced microphone',()=>{
  const game=new Match()
  game.phase='Discussion'
  game.alive[0]=true
  game.alive[1]=false
  for(const listener of [count,hostWaitingSeat]){
    assert.ok(roomCanHear(game,listener,0))
    assert.ok(roomCanHear(game,listener,1))
    assert.equal(roomCanHear(game,1,listener),false)
    game.phase='Night'
    game.roles[0]='Villager'
    assert.equal(roomCanHear(game,listener,0),false)
    assert.ok(roomCanHear(game,listener,1))
    game.roles[0]='Werewolf'
    assert.ok(roomCanHear(game,listener,0))
    game.phase='Discussion'
  }
})

import {startPlaying} from './start-playing.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,count} from '../match.ts'
import {guestSeat,hostWaitingSeat,pendingSeat,waitingCanReceive,roomCanHear,waitingTable,waitingSeat} from '../waiting.ts'
import {spectatorPacket,roomPacket,readMotion} from '../poses.ts'
import {validProfile} from '../profiles.ts'

test('waiting room joins lobby voice, then receives only public discussion without talking back',()=>{
  const match=new Match()
  const outer=count
  for(const phase of ['Lobby','Night','Discussion','Nomination','Voting','Hunter shot','Village wins','Lobby']){
    match.phase=phase
    assert.equal(roomCanHear(match,0,outer),phase==='Lobby')
    assert.equal(roomCanHear(match,outer,0),phase==='Lobby'||phase==='Discussion')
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
  assert.deepEqual(Object.keys(visible).sort(),['cardCount','lobby','night','state','table'])
  assert.equal(visible.cardCount,game.roster.length)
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

test('spectators receive no motion at night and only living head angles by day',()=>{
  const game=new Match()
  startPlaying(game)
  game.roles[0]=game.roles[1]='Villager'
  const levels=new Uint8Array(count).fill(185)
  const yaw=Array(count).fill(0),pitch=Array(count).fill(0)
  yaw[1]=Math.PI
  pitch[1]=-.68
  assert.equal(spectatorPacket(game,[0,1],yaw,pitch,levels),undefined)
  const player=roomPacket(game,0,[0,1],yaw,pitch,new Uint8Array(count).fill(199))
  assert.deepEqual([...readMotion(player,game.token,count*3,{}).slice(3,6)],[0,0,0])
  game.phase='Discussion'
  const packet=spectatorPacket(game,[0,1],yaw,pitch,levels)
  const angles=readMotion(packet,~game.token,count*3,{})
  assert.deepEqual([...angles.slice(0,6)],[128,128,185,255,1,185])
  assert.equal(readMotion(packet,game.token,count*3,{}),undefined)
  game.phase='Voting'
  game.accused=0
  assert.equal(readMotion(spectatorPacket(game,[0],yaw,pitch,levels),~game.token,count*3,{})[2],0)
  game.alive[1]=false
  const hidden=spectatorPacket(game,[0,1],yaw,pitch,levels)
  assert.deepEqual([...readMotion(hidden,~game.token,count*3,{}).slice(3,6)],[0,0,0])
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
  assert.equal(roomCanHear(game,hostWaitingSeat,1),false)
  assert.equal(roomCanHear(game,hostWaitingSeat,count),true)
})

test('spectator text and voice exclude ghosts and all private or non-discussion phases',()=>{
  const game=new Match()
  game.roles[0]='Werewolf'
  game.alive[1]=false
  for(const phase of ['Reveal','Night','Discussion','Nomination','Voting','Hunter shot','Village wins']){
    game.phase=phase
    game.accused=0
    for(const id of [0,1]){
      const expected=phase==='Discussion'&&id===0
      assert.equal(waitingCanReceive(game,id),expected)
      for(const listener of [count,hostWaitingSeat]){
        assert.equal(roomCanHear(game,listener,id),expected)
        assert.equal(roomCanHear(game,id,listener),false)
      }
    }
  }
})

test('waiting room gets the configured deck size without its contents',()=>{
  const game=new Match()
  game.configure([0],{...game.setup,bots:4})
  const lobby=waitingTable(game)
  assert.equal(lobby.cardCount,5)
  assert.ok(game.start())
  const dealt=waitingTable(game)
  assert.equal(dealt.cardCount,5)
  game.roles.fill('Werewolf')
  assert.deepEqual(waitingTable(game),dealt)
})

test('spectators see the same public notices, votes and badges as a villager',()=>{
  const game=new Match()
  startPlaying(game)
  game.roles.fill('Villager')
  game.roles[0]='Werewolf'
  game.roles[1]='Guardian'
  game.roles[2]='Enchanter'
  for(const [actor,target] of [[0,3],[1,3],[2,4]])assert.ok(game.choose(actor,target,game.token))
  const night=waitingTable(game).state
  assert.deepEqual(night.actions,{})
  assert.deepEqual(night.visibleMotion,[])
  assert.deepEqual(night.nightEvents,[])
  game.tick(game.roster,Infinity)
  assert.equal(game.phase,'Discussion')
  assert.ok(game.point(1,2,game.token))
  assert.ok(game.setSkip(1,true,game.token,game.roster))
  const check=()=>{
    const publicState=waitingTable(game).state
    const villager=game.view(5,game.roster,true)
    for(const field of Object.keys(publicState))assert.deepEqual(publicState[field],villager[field],field)
    for(const key of ['role','roles','pack','secret','targets','choice','deck','couple','interrogation','scheduled','canSkip'])
      assert.ok(!(key in publicState))
    return publicState
  }
  const day=check()
  assert.deepEqual(day.nightEvents,[{kind:'sparedBite',target:3},{kind:'silence',target:4}])
  assert.deepEqual(day.actions,{1:2})
  assert.deepEqual(day.visibleSkips,[1])
  game.tick(game.roster,Infinity)
  assert.ok(game.choose(0,2,game.token))
  assert.deepEqual(check().confirmedNominations,[0])
  game.tick(game.roster,Infinity)
  assert.equal(game.phase,'Voting')
  assert.ok(game.choose(0,-1,game.token))
  assert.deepEqual(check().actions,{0:-1})
})

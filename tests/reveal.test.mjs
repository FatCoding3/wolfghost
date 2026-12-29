import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../match.ts'
import {defaultDurations,emptyDeck} from '../deck.ts'
import {waitingTable} from '../waiting.ts'

function deal(humans,custom=null){
  const game=new Match()
  game.configure(humans,{bots:5-humans.length,custom,durations:defaultDurations})
  assert.ok(game.start())
  return game
}

test('the deal shuffles seats and cards separately without changing the lobby',t=>{
  const humans=[0,3,7,10,15]
  const deck={...emptyDeck(),Werewolf:1,Villager:2,Seer:1,'Serial Killer':1}
  // Reject the incomplete bucket for five seats, then swap seats 0 and 15.
  // The second shuffle swaps the Seer with the first Villager.
  const draws=[0xffffffff,0,3,2,1, 4,1,2,1]
  t.mock.method(crypto,'getRandomValues',buffer=>{
    assert.ok(draws.length)
    buffer[0]=draws.shift()
    return buffer
  })
  const game=deal(humans,deck)
  assert.equal(draws.length,0)
  assert.deepEqual(game.roster,humans)
  assert.deepEqual(game.deck,deck)
  assert.deepEqual(humans.map(id=>game.view(id,humans,true).role),
    ['Serial Killer','Seer','Villager','Villager','Werewolf'])
})

test('the deal is private and untimed until every human is ready',()=>{
  const humans=[0,3,7]
  const g=deal(humans)
  const token=g.token
  for(const id of humans){
    const view=g.view(id,humans,true)
    assert.equal(view.phase,'Reveal')
    assert.equal(view.role,g.roles[id])
    assert.ok(!('roles' in view))
    assert.deepEqual(view.waitingForReady,humans)
    assert.equal(view.remaining,0)
    assert.equal(view.allowed,false)
    assert.equal(view.canSkip,false)
    assert.deepEqual(view.targets,[])
  }
  const spectator=waitingTable(g)
  assert.equal(spectator.lobby,false)
  assert.ok(spectator.table.every(p=>!('role' in p)))
  assert.equal(g.confirmReady(3,token-1),false)
  assert.equal(g.confirmReady(g.bots[0],token),false)
  assert.equal(g.confirmReady(2,token),false)
  assert.ok(g.confirmReady(3,token))
  assert.equal(g.confirmReady(3,token),false)
  assert.ok(g.confirmReady(0,token))
  assert.deepEqual(g.view(3,humans,true).waitingForReady,[7])
  assert.equal(g.tick(humans,Date.now()+999999),false)
  assert.equal(g.choose(0,7,token),false)
  assert.equal(g.deadline,0)
  assert.ok(g.confirmReady(7,token))
  assert.equal(g.phase,'Night')
  assert.equal(g.nightStep,'Hunt')
  assert.ok(g.deadline>Date.now()+defaultDurations.Hunt*1000-1000)
  assert.equal(g.view(0,humans,true).waitingForReady,undefined)
  assert.equal(g.confirmReady(7,token),false)
})

test('practice waits for the player and starts with the correct first night turn',()=>{
  const g=deal([0],{...emptyDeck(),Cupid:1,Werewolf:1,Villager:3})
  assert.deepEqual(g.view(0,[0],false).waitingForReady,[0])
  assert.ok(g.confirmReady(0,g.token))
  assert.equal(g.nightStep,'Pairing')
  assert.ok(g.deadline>Date.now()+defaultDurations.Pairing*1000-1000)
})

test('leaving during the deal releases only that seat and skips a departed Cupid',()=>{
  const g=deal([0,1,2],{...emptyDeck(),Cupid:1,Werewolf:1,Villager:3})
  const cupid=g.roles.indexOf('Cupid')
  ;[g.roles[2],g.roles[cupid]]=[g.roles[cupid],g.roles[2]]
  assert.ok(g.confirmReady(0,g.token))
  assert.ok(g.confirmReady(1,g.token))
  g.disconnect(2,[0,1])
  assert.equal(g.alive[2],false)
  assert.equal(g.phase,'Night')
  assert.equal(g.nightStep,'Hunt')
})

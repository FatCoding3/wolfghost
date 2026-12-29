import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,seats} from '../match.ts'
import {defaultDurations,emptyDeck} from '../deck.ts'
import {announcement} from '../i18n.ts'
import {updateHistory} from '../history.ts'

const ids=seats.slice(0,12)
const advance=g=>g.tick(ids,Infinity)
const view=(g,id=0)=>g.view(id,ids,true)
function setup(){
  const g=new Match()
  const roles=['Hound','Werewolf','Wolf Mage','Guardian','Witch','Serial Killer','Villager','Villager','Hound','Cupid','Seer','Officer']
  const custom=emptyDeck()
  for(const role of roles)custom[role]++
  g.configure(ids,{custom,bots:0,durations:defaultDurations})
  assert.ok(g.start())
  g.roles.splice(0,roles.length,...roles)
  for(const id of ids)g.confirmReady(id,g.token)
  assert.ok(g.choose(9,6,g.token))
  assert.ok(g.choose(9,7,g.token))
  advance(g)
  advance(g)
  return g
}
function nextNight(g){
  advance(g)
  advance(g)
  advance(g)
  if(g.nightStep==='Lovers')advance(g)
  assert.equal(g.nightStep,'Hunt')
  assert.equal(g.phase,'Night')
}
function check(g,a,b,yes,id=0){
  assert.ok(g.choose(id,a,g.token))
  assert.ok(!g.targets(id).includes(a))
  assert.ok(g.choose(id,b,g.token))
  const result=view(g,id).secret
  assert.equal(result,g.names[a]+' & '+g.names[b]+' · '+(yes?'Interacted the previous night':'No interaction the previous night'))
  assert.match(announcement('vi',result),yes?/Có tương tác/:/Không tương tác/)
}

test('night one has no trail to read. Silent pack and lovers leave private traces',()=>{
  const g=setup()
  assert.deepEqual(g.targets(0),[])
  assert.equal(g.choose(0,1,g.token),false)
  nextNight(g)
  const before=view(g)
  check(g,2,1,true)
  assert.ok(updateHistory([],before,view(g))[0].private)
  assert.equal(view(g,1).secret,'')
  assert.equal(view(g,1).actions[0],undefined)
  assert.equal(g.choose(0,6,g.token),false)
  check(g,6,7,true,8)
})

test('a protected attack, a bite and a successful rescue each leave a trace',()=>{
  for(const [a,b] of [[5,3],[4,3],[1,10],[10,3]]){
    const g=setup()
    assert.ok(g.choose(1,10,g.token))
    assert.ok(g.choose(3,10,g.token))
    assert.ok(g.choose(5,3,g.token))
    assert.ok(g.decideHeal(4,true,g.token))
    nextNight(g)
    check(g,a,b,true)
  }
})

test('only the preceding night counts. Sharing silence or pointing alone is not contact',()=>{
  const g=setup()
  assert.ok(g.point(3,7,g.token))
  nextNight(g)
  assert.ok(g.choose(3,7,g.token))
  check(g,3,7,false)
  nextNight(g)
  check(g,3,7,true,8)
  nextNight(g)
  check(g,7,3,false)
})

test('the same unordered pair is blocked for one night per Hound, even in reverse',()=>{
  const g=setup()
  nextNight(g)
  check(g,6,7,true)
  nextNight(g)
  assert.ok(g.choose(0,7,g.token))
  assert.equal(g.choose(0,6,g.token),false)
  assert.ok(g.choose(0,3,g.token))
  check(g,7,6,true,8)
  nextNight(g)
  check(g,6,7,true)
  nextNight(g)
  nextNight(g)
  check(g,7,6,true)
})

test('the Hound cannot select itself in either slot',()=>{
  const g=setup()
  nextNight(g)
  for(const first of [null,1]){
    if(first!=null)assert.ok(g.choose(0,first,g.token))
    assert.ok(!view(g).targets.includes(0))
    assert.equal(g.point(0,0,g.token),false)
    assert.equal(g.choose(0,0,g.token),false)
    assert.equal(view(g).secret,'')
  }
  assert.ok(g.choose(0,2,g.token))
  assert.ok(view(g).secret)
})

test('dead targets and detained Hounds cannot participate',()=>{
  const g=setup()
  assert.ok(g.choose(1,10,g.token))
  advance(g)
  assert.ok(g.scheduleDetention(11,8,g.token))
  advance(g);advance(g);advance(g)
  assert.deepEqual(g.targets(8),[])
  assert.ok(!g.targets(0).includes(10))
  assert.equal(g.choose(0,10,g.token),false)
})

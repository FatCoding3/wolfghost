import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,seats} from '../match.ts'
import {defaultDurations,emptyDeck} from '../deck.ts'
import {announcement} from '../i18n.ts'
import {updateHistory} from '../history.ts'
import {startPlaying} from './start-playing.mjs'

const ids=seats.slice(0,8)
function setup(){
  const g=new Match()
  const custom={...emptyDeck(),'Fortune Teller':2,Werewolf:1,'Wolf Mage':1,Witch:1,Villager:1,Jester:1,Missionary:1}
  g.configure(ids,{custom,bots:0,durations:defaultDurations})
  assert.ok(startPlaying(g))
  assert.equal(g.roles.filter(r=>r==='Fortune Teller').length,2)
  g.roles.splice(0,8,'Fortune Teller','Fortune Teller','Werewolf','Wolf Mage','Witch','Villager','Jester','Missionary')
  return g
}
const view=(g,id=0)=>g.view(id,ids,true)
function nextNight(g){
  for(let step=0;step<3;step++)g.tick(ids,Infinity)
  assert.equal(g.phase,'Night')
}

test('each Fortune Teller compares two distinct other players once and privately',()=>{
  const g=setup()
  const before=view(g)
  assert.equal(g.choose(0,0,g.token),false)
  assert.ok(g.choose(0,2,g.token))
  assert.ok(g.choose(1,4,g.token))
  const partial=view(g)
  assert.equal(partial.firstComparison,2)
  assert.equal(partial.secret,'')
  assert.equal(partial.choice,undefined)
  assert.equal(partial.actions[1],undefined)
  assert.equal(view(g,1).firstComparison,4)
  assert.equal(view(g,2).firstComparison,undefined)
  assert.equal(g.choose(0,2,g.token),false)
  assert.ok(g.choose(0,3,g.token))
  const result=view(g)
  assert.equal(result.secret,'Willow & Briar · Same team')
  assert.equal(announcement('vi',result.secret),'Willow & Briar · Cùng phe')
  assert.deepEqual(result.targets,[])
  assert.equal(g.choose(0,4,g.token),false)
  assert.ok(ids.slice(1).every(id=>!view(g,id).secret))
  const rows=updateHistory([],before,result)
  assert.equal(rows.length,1)
  assert.ok(rows[0].private)
  assert.equal(rows[0].text,'Fortune Teller')
  assert.ok(g.choose(1,3,g.token))
  assert.equal(announcement('vi',view(g,1).secret),'Sage & Briar · Khác phe')
  nextNight(g)
  assert.ok(g.choose(0,6,g.token))
  assert.ok(g.choose(0,7,g.token))
  assert.equal(view(g).secret,'Flint & Ivy · Different teams')
  assert.equal(view(g).inspectedNight,2)
})

test('an unfinished comparison expires at dawn and can restart if its target leaves',()=>{
  const g=setup()
  assert.ok(g.choose(0,4,g.token))
  nextNight(g)
  assert.equal(view(g).firstComparison,undefined)
  assert.equal(view(g).secret,'')
  assert.ok(g.choose(0,4,g.token))
  g.disconnect(4,ids.filter(i=>i!==4))
  assert.equal(view(g).firstComparison,undefined)
  assert.equal(g.choose(0,4,g.token),false)
  assert.ok(g.choose(0,1,g.token))
  assert.ok(g.choose(0,5,g.token))
  assert.equal(view(g).secret,'Ash & Hazel · Same team')
  g.disconnect(5,ids.filter(i=>i!==4&&i!==5))
  assert.equal(g.choose(0,2,g.token),false)
})

test('only lovers from different starting teams form a separate team',()=>{
  for(const [lovers,first,second,same] of [
    [[2,5],2,5,true],
    [[2,5],2,3,false],
    [[2,5],4,5,false],
    [[4,5],4,1,true],
    [[4,5],5,4,true],
    [[6,7],6,7,true],
    [[5,7],5,7,true],
    [[5,7],5,4,false]
  ]){
    const g=setup()
    g.lovers=lovers
    assert.ok(g.choose(0,first,g.token))
    assert.ok(g.choose(0,second,g.token))
    const result=announcement('vi',view(g).secret)
    assert.equal(result,g.names[first]+' & '+g.names[second]+' · '+(same?'Cùng phe':'Khác phe'))
  }
})

test('two players with the same independent role still start on separate teams',()=>{
  const g=setup()
  g.roles[7]='Jester'
  assert.ok(g.choose(0,6,g.token))
  assert.ok(g.choose(0,7,g.token))
  assert.equal(view(g).secret,'Flint & Ivy · Different teams')
  g.lovers=[6,7]
  assert.ok(g.choose(1,6,g.token))
  assert.ok(g.choose(1,7,g.token))
  assert.equal(view(g,1).secret,'Flint & Ivy · Same team')
})

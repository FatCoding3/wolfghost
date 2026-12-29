import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,finished,openRoom,seats} from '../match.ts'
import {defaultDurations,emptyDeck} from '../deck.ts'
import {roleCard,translate} from '../i18n.ts'
import {startPlaying} from './start-playing.mjs'
import {newPartner,updateHistory} from '../history.ts'

const ids=seats.slice(0,5)
const advance=g=>g.tick(ids,Infinity)
const view=(g,id)=>g.view(id,ids,true)

function pair(first,second,otherRoles=['Werewolf','Villager']){
  const g=new Match()
  const roles=[first,second,...otherRoles,'Cupid']
  const custom=emptyDeck()
  for(const role of roles)custom[role]++
  g.configure(ids,{bots:0,custom,durations:defaultDurations})
  assert.ok(startPlaying(g))
  g.roles.splice(0,5,...roles)
  assert.ok(g.choose(4,0,g.token))
  assert.equal(view(g,0).inLoversTeam,false)
  assert.ok(g.choose(4,1,g.token))
  assert.equal(g.nightStep,'Lovers')
  advance(g)
  return g
}

function exile(g,id){
  assert.equal(g.phase,'Discussion')
  advance(g)
  assert.ok(g.choose(4,id,g.token))
  advance(g)
  assert.equal(g.phase,'Voting')
  for(const voter of g.living)assert.ok(g.choose(voter,id,g.token))
}

test('a paired Jester loses the exile victory, including with another independent partner',()=>{
  for(const partner of ['Villager','Missionary','Jester']){
    const g=pair('Jester',partner)
    assert.ok(view(g,0).inLoversTeam)
    assert.ok(view(g,1).inLoversTeam)
    assert.equal(view(g,2).inLoversTeam,false)
    advance(g)
    exile(g,0)
    assert.deepEqual(g.living,[2,3,4])
    assert.equal(g.phase,'Night')
    assert.equal(view(g,0).inLoversTeam,true)
  }
})

test('a Jester and a wolf win only together as the last two, even after all pack allies die',()=>{
  const g=pair('Jester','Werewolf')
  assert.equal(view(g,3).results,undefined)
  g.disconnect(2,[0,1,3,4])
  g.disconnect(3,[0,1,4])
  assert.equal(g.phase,'Night')
  assert.ok(g.choose(1,4,g.token))
  advance(g)
  assert.equal(g.phase,'Lovers win')
  assert.deepEqual(g.living,[0,1])
  assert.ok(finished(g.phase)&&openRoom(g.phase))
  assert.equal(translate('vi',g.phase),'Phe tình nhân thắng')
  assert.equal(view(g,0).winner,-1)
  const results=view(g,3).results
  assert.deepEqual(results.map(p=>p.id),ids)
  assert.deepEqual(results.filter(p=>p.won),[
    {id:0,role:'Jester',side:'Lovers team',partner:1,won:true},
    {id:1,role:'Werewolf',side:'Lovers team',partner:0,won:true}
  ])
  assert.deepEqual(results,view(g,0).results)
})

test('a living mixed pair blocks village victory and a paired wolf does not count for parity',()=>{
  const g=pair('Villager','Werewolf')
  g.disconnect(3,[0,1,2,4])
  assert.equal(g.phase,'Night')
  g.disconnect(2,[0,1,4])
  assert.equal(g.phase,'Night')
  g.disconnect(0,[1,4])
  assert.equal(g.phase,'Village wins')
  assert.deepEqual(g.living,[4])
})

test('a paired Missionary cannot claim a solo win even with every survivor recruited',()=>{
  const g=pair('Missionary','Villager')
  g.disconnect(2,[0,1,3,4])
  g.disconnect(3,[0,1,4])
  for(const id of [1,4]){
    assert.ok(g.choose(0,id,g.token))
    advance(g)
    assert.equal(g.phase,'Discussion')
    if(id===1){advance(g);advance(g);advance(g)}
  }
  assert.deepEqual(view(g,0).recruits,[1,4])
  g.disconnect(4,[0,1])
  assert.equal(g.phase,'Lovers win')
})

test('same-team lovers keep ordinary victory and an unrelated Jester keeps the exile victory',()=>{
  const g=pair('Villager','Seer')
  assert.equal(view(g,0).inLoversTeam,false)
  g.disconnect(2,[0,1,3,4])
  assert.equal(g.phase,'Village wins')
  assert.deepEqual(view(g,3).results[0],{id:0,role:'Villager',side:'Village team',partner:1,won:true})
  const other=pair('Villager','Seer',['Werewolf','Jester'])
  advance(other)
  exile(other,3)
  assert.equal(other.phase,'Jester wins')
  assert.deepEqual(view(other,0).results.filter(p=>p.won).map(p=>p.id),[3])
})

test('a Hunter still gets a final shot before the Lovers win',()=>{
  const g=pair('Serial Killer','Jester',['Werewolf','Hunter'])
  g.disconnect(2,[0,1,3,4])
  g.disconnect(4,[0,1,3])
  assert.ok(g.choose(0,3,g.token))
  advance(g)
  assert.equal(g.phase,'Hunter shot')
  assert.ok(g.choose(3,1,g.token))
  assert.equal(g.phase,'Draw')
})

test('the private Jester card replaces the exile goal after pairing in both languages',()=>{
  for(const lang of ['vi','en']){
    const card=roleCard(lang,'Jester',true)
    assert.ok(card.detail.includes(translate(lang,'pairedJester')))
    assert.ok(card.detail.includes(translate(lang,'loversGoal')))
    assert.equal(card.summary,translate(lang,'loversSummary'))
    assert.notEqual(card.summary,roleCard(lang,'Jester').summary)
  }
})

test('only the two lovers get a private notice on the first transition, including Cupid when paired',()=>{
  for(const first of [0,4]){
    const g=new Match()
    g.configure(ids,{bots:0,custom:{...emptyDeck(),Cupid:1,Villager:3,Werewolf:1},durations:defaultDurations})
    assert.ok(startPlaying(g))
    g.roles.splice(0,5,'Villager','Villager','Villager','Werewolf','Cupid')
    const token=g.token
    assert.ok(g.choose(4,first,token))
    const before=ids.map(i=>view(g,i))
    assert.ok(g.choose(4,1,token))
    assert.equal(g.nightStep,'Lovers')
    assert.notEqual(g.token,token)
    for(const i of ids){
      const after=view(g,i)
      const partner=i===first?1:i===1?first:undefined
      const rows=updateHistory([],before[i],after)
      assert.equal(newPartner(before[i],after)?.id,partner)
      assert.deepEqual(rows,partner==null?[]:[{
        day:1,night:true,private:true,kind:'couple',text:'fellInLove',name:g.names[partner]
      }])
      assert.equal(updateHistory(rows,after,view(g,i)),rows)
      assert.equal(newPartner(before[i],{...after,day:2}),undefined)
    }
  }
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {appendChat,chatStage,sameStage} from '../chat.ts'
import {translate} from '../i18n.ts'

const night={phase:'Night',channel:'Pack',isNight:true,day:1,nightStep:'Hunt'}
const day={...night,phase:'Discussion',channel:'Village',isNight:false}

test('chat keeps earlier messages and groups consecutive lines by phase and day',()=>{
  const groups=[]
  for(let i=0;i<100;i++)appendChat(groups,chatStage(night,null),'[Pack] Ash: '+i)
  appendChat(groups,chatStage(day,null),'[Village] Ivy: Hi')
  appendChat(groups,chatStage({...night,day:2},null),'[Pack] Ash: Hi')
  assert.deepEqual(groups.map(g=>g.lines.length),[100,1,1])
  assert.equal(groups[0].lines[0],'[Pack] Ash: 0')
  assert.deepEqual(groups.map(({stage:s})=>translate('vi',s.period,String(s.day))+' · '+translate('vi',s.title)),
    ['Đêm 1 · Phe sói','Ngày 1 · Thảo luận','Đêm 2 · Phe sói'])
})

test('chat separates private audiences and uses only waiting room context for spectators',()=>{
  const pack=chatStage(night,null)
  for(const channel of ['Interrogation','Lovers','Ghosts','Silent']){
    assert.equal(sameStage(pack,chatStage({...night,channel},null)),false)
  }
  assert.equal(chatStage(night,{lobby:false}).title,'Waiting room')
  assert.equal(chatStage(day,{lobby:true}).title,'Lobby')
  assert.equal(sameStage(chatStage(day,null),chatStage({...day,phase:'Voting'},null)),false)
})

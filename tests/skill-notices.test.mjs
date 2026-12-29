import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match,seats} from '../match.ts'
import {updateHistory} from '../history.ts'
import {inspectionIcon,actionIcon} from '../skillIcons.ts'
import {announcementParts,inspectionResult,resultTone,translate} from '../i18n.ts'

test('the four inspection roles have distinct icons reused by their private history rows',()=>{
  const roles=['Seer','Fortune Teller','Wolf Mage','Hound']
  const g=new Match()
  const before=g.view(0,seats,true)
  const icons=new Set()
  for(const role of roles){
    const after={...before,phase:'Night',role,inspectedNight:1,secret:'result'}
    const [row]=updateHistory([],before,after)
    assert.ok(row.private)
    assert.equal(row.kind,inspectionIcon(role))
    assert.notEqual(row.kind,'notice')
    icons.add(readFileSync(new URL('../status-icons/'+row.kind+'.svg',import.meta.url),'utf8'))
    if(role!=='Wolf Mage')assert.equal(actionIcon(role),row.kind)
  }
  assert.equal(icons.size,4)
  assert.equal(actionIcon('Wolf Mage'),'bite')
})

test('every inspection uses a highlighted name, a separator and a colored result without a final period',()=>{
  for(const [result,tone] of Object.entries(resultTone)){
    const name='Ash & Willow'
    const line=inspectionResult(name,result)
    for(const language of ['vi','en']){
      const parts=announcementParts(language,line)
      assert.equal(parts.name,name)
      assert.equal(parts.reading,result)
      assert.equal(parts.after,' · '+translate(language,result))
      assert.doesNotMatch(parts.after,/\.$/)
      assert.ok(['Good','Evil','Unknown'].includes(tone))
    }
  }
})

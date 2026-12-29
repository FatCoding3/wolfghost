import {test} from 'node:test'
import assert from 'node:assert/strict'
import {roles} from '../deck.ts'
import {roleCard,translate} from '../i18n.ts'
import * as en from '../en.ts'
import * as vi from '../vi.ts'

test('both languages cover the same messages and template variables',()=>{
  const placeholders=text=>(text.match(/\{[^}]+\}/g)??[]).sort()
  assert.deepEqual(Object.keys(vi.messages).sort(),Object.keys(en.messages).sort())
  for(const [key,text] of Object.entries(en.messages)){
    assert.ok(text.trim()&&vi.messages[key].trim(),key)
    assert.deepEqual(placeholders(vi.messages[key]),placeholders(text),key)
    for(const [language,catalog] of [['vi',vi],['en',en]]){
      assert.equal(translate(language,key,'{name}','{role}'),catalog.messages[key])
    }
  }
})

test('every playable role has a localized summary and detailed description',()=>{
  for(const [language,catalog] of [['vi',vi],['en',en]]){
    assert.deepEqual(Object.keys(catalog.cards).sort(),[...roles].sort())
    for(const role of roles){
      const card=roleCard(language,role)
      assert.equal(card,catalog.cards[role])
      assert.ok(card.summary.length<card.detail.length,role)
      assert.deepEqual(Object.keys(card).sort(),['detail','summary'])
      for(const field of ['summary','detail']){
        assert.ok(card[field].trim(),role)
        assert.notEqual(en.cards[role][field],vi.cards[role][field],role)
      }
    }
  }
})

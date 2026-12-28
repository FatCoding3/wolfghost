import {test} from 'node:test'
import assert from 'node:assert/strict'
import {privateIce} from '../ice.ts'
import worker from '../relay/worker.mjs'

const url='https://relay.example/ice'
const env={
  GAME_ORIGIN:'https://game.example',GROUP_PASSWORD:'123456789012345678901234',
  TURN_KEY_ID:'key',TURN_KEY_API_TOKEN:'private-token',
  ROOMS:{},REQUESTS:{limit:async()=>({success:true})}
}
function request(password=env.GROUP_PASSWORD,origin=env.GAME_ORIGIN){
  return new Request(url,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+password}})
}

test('relay rejects unauthorized or throttled requests before contacting provider',async t=>{
  const upstream=t.mock.method(globalThis,'fetch',async()=>Response.error())
  assert.equal((await worker.fetch(request('bad'),env)).status,401)
  assert.equal((await worker.fetch(request(undefined,'null'),env)).status,403)
  assert.equal((await worker.fetch(request(),{...env,REQUESTS:{limit:async()=>({success:false})}})).status,429)
  assert.equal((await worker.fetch(request(),{...env,GROUP_PASSWORD:''})).status,503)
  assert.equal(upstream.mock.callCount(),0)
})
test('worker only returns temporary credentials and handles provider failure',async t=>{
  const temp={username:'u',credential:'p'}
  const upstream=t.mock.method(globalThis,'fetch',async()=>Response.json({iceServers:[{urls:'stun:example.org'},{...temp,extra:'hidden'}]}))
  const res=await worker.fetch(request(),env)
  assert.equal(res.headers.get('Cache-Control'),'no-store')
  assert.equal(res.headers.get('Access-Control-Allow-Origin'),env.GAME_ORIGIN)
  assert.deepEqual(await res.json(),temp)
  assert.equal(upstream.mock.calls[0].arguments[1].redirect,'manual')
  assert.equal(JSON.parse(upstream.mock.calls[0].arguments[1].body).ttl,14400)
  upstream.mock.mockImplementation(async()=>Response.error())
  assert.equal((await worker.fetch(request(),env)).status,502)
})
test('private ICE uses HTTPS without redirects and provides UDP and TLS',async t=>{
  const upstream=t.mock.method(globalThis,'fetch',async()=>Response.json({username:'u',credential:'p',ticket:crypto.randomUUID(),code:'ABC234'}))
  await assert.rejects(privateIce('http://relay.example/ice','test'))
  assert.equal(upstream.mock.callCount(),0)
  const {config,socketURL}=await privateIce(url,'test',undefined,'create')
  assert.equal(socketURL,'wss://relay.example/room')
  assert.equal(upstream.mock.calls[0].arguments[1].redirect,'error')
  assert.equal(config.iceTransportPolicy,'relay')
  const turn=config.iceServers[0]
  assert.ok(turn.urls.includes('turns:turn.cloudflare.com:443?transport=tcp'))
  assert.ok(turn.urls.some(u=>u.endsWith('transport=udp')))
  upstream.mock.mockImplementation(async()=>Response.json({}))
  await assert.rejects(privateIce(url,'test'))
})
test('short group secrets report a configuration error before authentication',async t=>{
  const upstream=t.mock.method(globalThis,'fetch',async()=>Response.error())
  assert.equal((await worker.fetch(request(),{...env,GROUP_PASSWORD:'x'.repeat(23)})).status,503)
  assert.equal(upstream.mock.callCount(),0)
  for(const status of [401,429,502,503]){
    upstream.mock.mockImplementation(async()=>new Response(null,{status}))
    await assert.rejects(privateIce(url,'test'),{status})
  }
})
test('only hosts need the password, joining never hands out TURN credentials',async t=>{
  const upstream=t.mock.method(globalThis,'fetch',async()=>Response.json({iceServers:[{username:'u',credential:'p'}]}))
  const routes=[]
  const settings={...env,ROOMS:{getByName:code=>({fetch:async path=>{
    routes.push([code,path])
    return new Response(crypto.randomUUID())
  }})}}
  const post=(body,password='')=>worker.fetch(new Request(url,{method:'POST',body,
    headers:{Origin:env.GAME_ORIGIN,Authorization:'Bearer '+password}}),settings)
  assert.equal((await post('create')).status,401)
  assert.equal((await post('ABC123')).status,401)
  assert.equal(routes.length,0)
  const joined=await (await post('ABC234')).json()
  assert.equal(joined.code,'ABC234')
  assert.equal(joined.ticket.length,36)
  assert.equal(joined.credential,undefined)
  assert.equal(upstream.mock.callCount(),0)
  const host=await (await post('create',env.GROUP_PASSWORD)).json()
  assert.match(host.code,/^[A-HJ-NP-Z2-9]{6}$/)
  assert.equal(host.username,'u')
  assert.deepEqual(routes,[['ABC234','https://room/join'],[host.code,'https://room/create']])
})

test('both Cloudflare build roots deploy the same Worker and bindings',async()=>{
  const {readFile}=await import('node:fs/promises')
  const read=async path=>(await readFile(new URL(path,import.meta.url),'utf8')).replace(/^#.*\n/gm,'')
  const root=await read('../wrangler.toml')
  const relay=await read('../relay/wrangler.toml')
  assert.ok(root.includes('main = "relay/worker.mjs"'))
  assert.equal(root.replace('relay/worker.mjs','worker.mjs'),relay)
})
test('health reports only missing configuration names, never credentials',async()=>{
  const check=settings=>worker.fetch(new Request('https://relay.example/health'),settings)
  assert.deepEqual(await (await check(env)).json(),{protocol:1,ready:true})
  const failure=await check({...env,TURN_KEY_ID:undefined,GROUP_PASSWORD:'short'})
  assert.equal(failure.status,503)
  assert.deepEqual(await failure.json(),{protocol:1,ready:false,missing:['TURN_KEY_ID','GROUP_PASSWORD']})
})

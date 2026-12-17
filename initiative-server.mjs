import {buildPushPayload} from '@block65/webcrypto-web-push'
import {createHash,randomBytes} from 'node:crypto'
import {Buffer} from 'node:buffer'
import {defaults,initiativeClock,initiativeWindow,invitation} from './web/initiative.mjs'
import {publicConversation} from './web/conversation.mjs'

const minute=60_000
const hour=60*minute
const day=24*hour
const digest=value=>createHash('sha256').update(value).digest('hex')
const clockPattern=/^(?:[01]\d|2[0-3]):[0-5]\d$/

function preferences(state){
  const p={...defaults,...state?.initiative}
  if(![p.start,p.end,p.night].every(value=>clockPattern.test(value))||p.start>=p.end||
    !Array.isArray(p.days)||!Number.isInteger(p.limit)||p.limit<1||p.limit>24)return defaults
  return p
}

function timeZone(value){
  if(typeof value!=='string'||value.length>70)return null
  try{return new Intl.DateTimeFormat('es',{timeZone:value}).resolvedOptions().timeZone}
  catch{return null}
}

function webSubscription(value){
  if(typeof value?.endpoint!=='string'||value.endpoint.length>3072)return null
  let url
  try{url=new URL(value.endpoint)}catch{return null}
  if(url.protocol!=='https:'||url.username||url.password||url.port||url.hash||
    !['fcm.googleapis.com','android.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].includes(url.hostname))
    return null
  const {p256dh,auth}=value.keys||{}
  if(!/^[\w-]{87}$/.test(p256dh)||!/^B/.test(p256dh)||!/^[\w-]{22}$/.test(auth))return null
  return {endpoint:url.href,keys:{p256dh,auth},expirationTime:null}
}

export function initiativeService(run,{subject}={}){
  run('CREATE TABLE IF NOT EXISTS initiative_schedule (name TEXT PRIMARY KEY, zone TEXT NOT NULL, due INTEGER NOT NULL, log TEXT, history TEXT)')
  run('CREATE INDEX IF NOT EXISTS initiative_due ON initiative_schedule(due)')
  run('CREATE TABLE IF NOT EXISTS initiative_messages (seq INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, at INTEGER NOT NULL, payload TEXT NOT NULL)')
  run('CREATE INDEX IF NOT EXISTS initiative_messages_by_account ON initiative_messages(name,seq)')
  run('CREATE TABLE IF NOT EXISTS initiative_devices (session TEXT PRIMARY KEY, kind TEXT NOT NULL, address TEXT NOT NULL, cursor INTEGER NOT NULL)')
  run('CREATE UNIQUE INDEX IF NOT EXISTS initiative_device_address ON initiative_devices(kind,address)')
  run('CREATE TABLE IF NOT EXISTS initiative_keys (id INTEGER PRIMARY KEY, data TEXT NOT NULL)')

  function save(name,state,zone,now){
    const current=timeZone(zone)
    if(state?.initiativeClearedAt)
      run('DELETE FROM initiative_messages WHERE name=? AND at<=?',name,state.initiativeClearedAt)
    if(current&&preferences(state).enabled){
      run('INSERT INTO initiative_schedule(name,zone,due) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET zone=excluded.zone,due=min(due,excluded.due)',name,current,now)
    }else if(!preferences(state).enabled){
      run('UPDATE initiative_schedule SET due=? WHERE name=?',Number.MAX_SAFE_INTEGER,name)
    }
  }

  function start(name,state,zone,now){
    const current=timeZone(state.initiativeZone||zone)
    if(current&&preferences(state).enabled)
      run('INSERT OR IGNORE INTO initiative_schedule(name,zone,due) VALUES(?,?,?)',name,current,now)
  }

  function remove(name){
    run('DELETE FROM initiative_schedule WHERE name=?',name)
    run('DELETE FROM initiative_messages WHERE name=?',name)
  }

  function rename(name,next){
    run('UPDATE initiative_schedule SET name=? WHERE name=?',next,name)
    run('UPDATE initiative_messages SET name=? WHERE name=?',next,name)
  }

  function latest(name,after=0){
    return run('SELECT seq,at,payload FROM initiative_messages WHERE name=? AND seq>? ORDER BY seq DESC LIMIT 1',name,after)[0]
  }

  function available(row,state){
    if(row.at<=Number(state.initiativeClearedAt||0))return false
    const {dependencies,sourceAt,sourceText}=JSON.parse(row.payload)
    return (!dependencies||dependencies.every(key=>typeof key==='number'?
      state.messages.some(m=>m.at===key&&!m.private&&!m.excluded&&(!sourceText||key!==sourceAt||m.text===sourceText)):
      state.people?.some(person=>'person:'+person.id===key&&!person.exclude?.initiative)))
  }

  function read(name,state,cursor,now){
    const rows=run('SELECT seq,at,payload FROM initiative_messages WHERE name=? AND seq>? AND at>? ORDER BY seq LIMIT 60',
      name,Number.isSafeInteger(cursor)&&cursor>=0?cursor:0,now-30*day)
    return {cursor:rows.at(-1)?.seq,items:rows.filter(row=>available(row,state)).map(row=>{
      const {text,day,dependencies}=JSON.parse(row.payload)
      return {id:row.seq,text,day,at:row.at,dependencies}
    })}
  }

  function tick(name,now){
    const [row]=run('SELECT q.*,u.chat FROM initiative_schedule q JOIN users u USING(name) WHERE name=? AND due<=?',name,now)
    if(!row?.chat)return
    const state=JSON.parse(row.chat),p=preferences(state),date=new Date(now)
    const last=latest(name)
    const log=row.log?JSON.parse(row.log):undefined
    const due=p.enabled?Math.max(now+5*minute,last?last.at+hour:0,Number(state.quietUntil)||0):Number.MAX_SAFE_INTEGER
    run('UPDATE initiative_schedule SET due=? WHERE name=?',due,name)
    if(!initiativeWindow(p,date,row.zone)||due>now+5*minute)return
    const cutoff=Math.max(state.initiativeClearedAt||0,
      publicConversation(state,{attachments:true}).reduce((at,m)=>m.mine?Math.max(at,m.at||0):at,0))
    const unanswered=log?.spontaneousAt>cutoff?log.unanswered||0:0
    state.initiative=p
    state.invitations=log
    state.initiativeHistory=row.history?JSON.parse(row.history):{}
    const item=invitation(state,date,{direct:true,zone:row.zone,unanswered})
    if(!item)return
    delete state.invitations.active
    if(!item.reminder){
      state.invitations.spontaneousAt=now
      state.invitations.unanswered=unanswered+1
    }else{
      state.invitations.spontaneousAt=log?.spontaneousAt
      state.invitations.unanswered=unanswered
    }
    const source=item.source||item.row?.m
    const payload={text:item.text,day:initiativeClock(date,row.zone).day,reminder:!!item.reminder,
      sourceAt:source?.at,sourceText:source?.text,dependencies:item.dependencies||(source?[source.at]:undefined)}
    run('INSERT INTO initiative_messages(name,at,payload) VALUES(?,?,?)',name,now,JSON.stringify(payload))
    run('UPDATE initiative_schedule SET due=?,log=?,history=? WHERE name=?',
      now+hour,JSON.stringify(state.invitations),JSON.stringify(state.initiativeHistory),name)
  }

  async function keys(){
    if(!subject)return null
    const [stored]=run('SELECT data FROM initiative_keys WHERE id=1')
    if(stored)return JSON.parse(stored.data)
    const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
    const [raw,jwk]=await Promise.all([crypto.subtle.exportKey('raw',pair.publicKey),crypto.subtle.exportKey('jwk',pair.privateKey)])
    const value={subject,publicKey:Buffer.from(raw).toString('base64url'),privateKey:jwk.d}
    run('INSERT OR IGNORE INTO initiative_keys VALUES(1,?)',JSON.stringify(value))
    return JSON.parse(run('SELECT data FROM initiative_keys WHERE id=1')[0].data)
  }

  function device(session){
    return run('SELECT kind FROM initiative_devices WHERE session=?',session)[0]?.kind||null
  }

  async function register(name,session,body){
    if(body.kind==='off'){
      run('DELETE FROM initiative_devices WHERE session=?',session)
      return {}
    }
    const cursor=latest(name)?.seq||0
    if(body.kind==='android'){
      const token=randomBytes(32).toString('hex')
      run('INSERT OR REPLACE INTO initiative_devices VALUES(?,?,?,?)',session,'android',digest(token),cursor)
      return {token}
    }
    const subscription=webSubscription(body.subscription)
    if(body.kind!=='web'||!subject||!subscription)return null
    for(const row of run("SELECT session,address FROM initiative_devices WHERE kind='web' AND json_extract(address,'$.endpoint')=?",subscription.endpoint)){
      if(row.session!==session)run('DELETE FROM initiative_devices WHERE session=?',row.session)
    }
    run('INSERT OR REPLACE INTO initiative_devices VALUES(?,?,?,?)',session,'web',JSON.stringify(subscription),cursor)
    return {}
  }

  function ready(state,zone,row,now){
    return row&&row.at>now-hour&&!(state.quietUntil>now)&&initiativeWindow(preferences(state),new Date(now),zone)&&
      !state.messages.some(m=>m.notificationId===row.seq&&m.notificationRead)&&available(row,state)
  }

  function android(token,after,now){
    if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return null
    const [device]=run(`SELECT s.name,d.cursor,q.zone,u.chat FROM initiative_devices d
      JOIN sessions s ON s.id=d.session JOIN users u ON u.name=s.name LEFT JOIN initiative_schedule q ON q.name=s.name
      WHERE d.kind='android' AND d.address=? AND s.expires>?`,digest(token),now)
    if(!device)return null
    if(!device.zone||!device.chat)return {}
    const row=latest(device.name,Math.max(device.cursor,Number.isSafeInteger(after)?after:0))
    if(ready(JSON.parse(device.chat),device.zone,row,now))
      return {id:row.seq,text:JSON.parse(row.payload).text}
    return {}
  }

  async function scheduled(now){
    for(const {name} of run('SELECT name FROM initiative_schedule WHERE due<=? ORDER BY due LIMIT 150',now)){
      try{tick(name,now)}catch(error){console.error('Iniciativa:',error.name)}
    }
    run('DELETE FROM initiative_messages WHERE at<?',now-30*day)
    run('DELETE FROM initiative_devices WHERE session NOT IN (SELECT id FROM sessions WHERE expires>?)',now)
    if(!subject)return
    const outgoing=run(`SELECT d.session,d.address,d.cursor,q.zone,u.chat,m.seq,m.at,m.payload FROM initiative_devices d
      JOIN sessions s ON s.id=d.session JOIN users u ON u.name=s.name JOIN initiative_schedule q ON q.name=s.name
      JOIN initiative_messages m ON m.name=s.name AND m.seq=(SELECT max(seq) FROM initiative_messages WHERE name=s.name)
      WHERE d.kind='web' AND m.seq>d.cursor AND m.at>? ORDER BY m.seq DESC LIMIT 30`,now-hour)
    if(!outgoing.length)return
    const vapid=await keys()
    await Promise.all(outgoing.map(async row=>{
      let claimed=false
      try{
        const state=JSON.parse(row.chat)
        const subscription=JSON.parse(row.address)
        if(!ready(state,row.zone,row,now))return
        claimed=!!run('UPDATE initiative_devices SET cursor=? WHERE session=? AND address=? AND cursor=? RETURNING session',
          row.seq,row.session,row.address,row.cursor).length
        if(!claimed)return
        const data=JSON.stringify({id:row.seq,text:JSON.parse(row.payload).text})
        const options=await buildPushPayload({data,options:{ttl:900}},subscription,vapid)
        const response=await fetch(subscription.endpoint,{...options,redirect:'error',signal:AbortSignal.timeout(8000)})
        if(response.status===404||response.status===410)
          run('DELETE FROM initiative_devices WHERE session=? AND address=?',row.session,row.address)
        if(response.status===429||response.status>=500)throw Error('Servicio de avisos no disponible')
      }catch(error){
        if(claimed)run('UPDATE initiative_devices SET cursor=? WHERE session=? AND address=? AND cursor=?',
          row.cursor,row.session,row.address,row.seq)
        console.error('Notificación:',error.name)
      }
    }))
  }

  return {save,start,remove,rename,read,tick,keys,device,register,android,scheduled}
}

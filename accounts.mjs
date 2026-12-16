import {Buffer} from 'node:buffer'
import {randomBytes, createHash, pbkdf2Sync, timingSafeEqual} from 'node:crypto'

const ttl = 7 * 24 * 3600
const token = () => randomBytes(32).toString('hex')
const digest = value => createHash('sha256').update(value).digest('hex')
const derive = (password,salt) => pbkdf2Sync(password,salt,600000,32,'sha256')
const result = (data,status=200,cookie) => Response.json(data,{
  status, headers:{'Cache-Control':'no-store', ...(cookie ? {'Set-Cookie':cookie} : {})}
})
const error = (message,status) => result({message},status)

export function createApi(run, derivePassword = derive) {
  run('CREATE TABLE IF NOT EXISTS users (name TEXT PRIMARY KEY, salt TEXT, verifier TEXT, chat TEXT, version INTEGER DEFAULT 0, activity INTEGER)')
  run('CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, name TEXT)')
  if (!run('PRAGMA table_info(sessions)').some(column => column.name === 'expires')) {
    run('ALTER TABLE sessions ADD COLUMN expires INTEGER NOT NULL DEFAULT 0')
  }
  run('CREATE TABLE IF NOT EXISTS attempts (ip TEXT PRIMARY KEY, untilTime INTEGER, hits INTEGER)')
  return async request => {
    const url = new URL(request.url)
    if (request.method !== 'POST' || request.headers.get('origin') !== url.origin ||
        request.headers.get('content-type') !== 'application/json') return error('Solicitud inválida.',403)
    if (+request.headers.get('content-length') > 500000) return error('Historial demasiado grande.',413)
    const body = await request.json().catch(()=>null)
    if (!body || typeof body !== 'object') return error('Datos inválidos.',400)
    const now = Date.now()

    const secure = url.protocol === 'https:'
    const key = secure ? '__Host-alegria' : 'alegria'
    const cookie = value => key+'='+value+'; HttpOnly; Path=/; SameSite=Lax'+
      (!value ? '; Max-Age=0' : body.remember === true ? '; Max-Age='+ttl : '')+(secure?'; Secure':'')
    const id = digest(request.headers.get('cookie')?.split(/; */).find(x=>x.startsWith(key+'='))?.slice(key.length+1) || '')
    const path = url.pathname
    if (path === '/api/logout') {
      run('DELETE FROM sessions WHERE id=?',id)
      return result({},200,cookie(''))
    }
    if (path === '/api/register' || path === '/api/login') {
      const name = String(body.name || '').trim().toLowerCase()
      const password = body.password
      if (!/^[a-z0-9_]{3,30}$/.test(name) || typeof password !== 'string' || !password || password.length > 128)
        return error('Revisa el usuario y la longitud de la contraseña.',400)
      if (path === '/api/register' && (password.length < 8 || !/\p{L}/u.test(password) || !/\d/.test(password)))
        return error('Usa al menos 8 caracteres, una letra y un número.',400)
      const ip = digest(request.headers.get('cf-connecting-ip') || 'local')
      run('DELETE FROM attempts WHERE untilTime<=?',now)
      const [limit] = run('INSERT INTO attempts VALUES(?,?,1) ON CONFLICT(ip) DO UPDATE SET hits=hits+1 RETURNING hits',ip,now+600000)
      if (limit.hits > 12) return error('Demasiados intentos. Espera 10 minutos.',429)
      const [user] = run('SELECT salt,verifier FROM users WHERE name=?',name)
      const salt = user?.salt ?? token()
      const hash = Buffer.from(derivePassword(password,salt))
      if (path === '/api/register') {
        if (user) return error('Ese usuario ya existe.',409)
        run('INSERT INTO users(name,salt,verifier,activity) VALUES(?,?,?,?)',name,salt,hash.toString('hex'),now)
      } else if (!user || !timingSafeEqual(hash,Buffer.from(user.verifier,'hex'))) {
        return error('Usuario o contraseña incorrectos.',401)
      }
      run('DELETE FROM sessions WHERE id=? OR expires<=?',id,now)
      run('UPDATE users SET activity=? WHERE name=?',now,name)
      const raw = token()
      run('INSERT INTO sessions(id,name,expires) VALUES(?,?,?)',digest(raw),name,now+ttl*1000)
      return result({name},200,cookie(raw))
    }
    const [user] = run('SELECT users.*,sessions.expires FROM users JOIN sessions USING(name) WHERE id=? AND expires>?',id,now)
    if (!user) return error('Inicia sesión de nuevo.',401)
    const {name,version,chat} = user
    if (path === '/api/session') return result({name,version,state:JSON.parse(chat),expires:user.expires})
    if (body.name !== name || body.version !== version) return error('Sesión o historial actualizado. Recarga la página.',409)
    if (path === '/api/save') {
      const data = JSON.stringify(body.state)
      if (!Array.isArray(body.state?.messages) || Buffer.byteLength(data)>480000) return error('No se pudo guardar el historial. Revisa su tamaño.',413)
      run('UPDATE users SET chat=?,version=version+1,activity=? WHERE name=?',data,now,name)
      return result({version:version+1})
    }
    return error('Ruta desconocida.',404)
  }
}


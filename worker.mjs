import {DurableObject} from 'cloudflare:workers'
import {createApi} from './accounts.mjs'
import {workerPassword} from './worker-password.mjs'
import {cachedCloudUsage} from './cloud-usage.mjs'

export class Accounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.handle = createApi((sql,...args) => ctx.storage.sql.exec(sql,...args).toArray(), workerPassword,
      env.AI, env.ALEGRIA_UNLIMITED_AI_USER,{subject:'https://alegria.cceronn.workers.dev'},
      cachedCloudUsage({accountId:env.CF_USAGE_ACCOUNT_ID,token:env.CF_ANALYTICS_TOKEN}))
  }
  fetch(request) { return this.handle(request) }
  async tick() { await this.handle.scheduled(Date.now()) }
}

export default {
  async scheduled(controller,env) {
    await env.AUTH.getByName('accounts-v1').tick()
  },
  async fetch(request, env) {
    try {
      return await env.AUTH.getByName('accounts-v1').fetch(request)
    } catch (error) {
      const ref = request.headers.get('cf-ray') || crypto.randomUUID()
      console.error('Error del servicio de cuentas', ref, error.name)
      return Response.json({message:'No se pudo procesar la solicitud. Referencia: '+ref},
        {status:503, headers:{'Cache-Control':'no-store'}})
    }
  }
}

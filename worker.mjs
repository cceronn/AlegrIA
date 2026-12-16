import {DurableObject} from 'cloudflare:workers'
import {createApi} from './accounts.mjs'

export class Accounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.handle = createApi((sql,...args) => ctx.storage.sql.exec(sql,...args).toArray())
  }
  fetch(request) { return this.handle(request) }
}

export default {
  fetch(request, env) {
    return env.AUTH.getByName('accounts-v1').fetch(request)
  }
}

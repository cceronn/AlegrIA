import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {fileURLToPath} from 'node:url'

const wrangler=fileURLToPath(new URL('./node_modules/wrangler/bin/wrangler.js',import.meta.url))
let account=process.env.CLOUDFLARE_ACCOUNT_ID, session
class CloudflareError extends Error{
  constructor(status,code){
    super('Cloudflare HTTP '+status)
    this.status=status
    this.code=code
  }
}
async function credentials(){
  const {stdout}=await promisify(execFile)(process.execPath,[wrangler,'auth','token','--json'],{windowsHide:true,timeout:20000})
  const {token}=JSON.parse(stdout)
  if(!token)throw Error('Wrangler sin sesión')
  return {token,until:Date.now()+300000}
}
async function cloud(path,body){
  const response=await fetch('https://api.cloudflare.com/client/v4'+path,{
    headers:{Authorization:'Bearer '+session.token,'Content-Type':'application/json'},
    ...(body?{method:'POST',body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(45000)
  })
  if(!response.ok){
    if([401,403].includes(response.status))session=null
    const body=await response.json().catch(()=>null)
    throw new CloudflareError(response.status,body?.errors?.[0]?.code)
  }
  return (await response.json()).result
}
export const workersAI={
  async run(model,input){
    try{
      if(!session||session.until<Date.now())session=await credentials()
      if(!account){
        const accounts=await cloud('/accounts')
        if(accounts.length!==1)throw Error('Configura CLOUDFLARE_ACCOUNT_ID')
        account=accounts[0].id
      }
      return await cloud('/accounts/'+account+'/ai/run/'+model,input)
    }catch(error){
      if(error instanceof CloudflareError)throw error
      console.warn('Revisa la conexión y la sesión de Wrangler.')
      throw Error('IA no disponible')
    }
  }
}


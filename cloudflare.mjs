import {spawn} from 'node:child_process'
import {homedir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

export const wrangler=fileURLToPath(new URL('./node_modules/wrangler/bin/wrangler.js',import.meta.url))
const base=join(process.env.LOCALAPPDATA||join(homedir(),'.config'),'AlegrIA')
export const environment={...process.env,XDG_CONFIG_HOME:join(base,'config'),WRANGLER_CACHE_DIR:join(base,'cache')}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const command=spawn(process.execPath,[wrangler,...process.argv.slice(2)],{env:environment,stdio:'inherit'})
  command.on('exit',code=>{process.exitCode=code??1})
}

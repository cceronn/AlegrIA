export const dailyAllocation = 10000

// Account-wide Cloudflare analytics may arrive with a delay.
export async function readCloudUsage({accountId,token,now=Date.now(),fetcher=fetch}) {
  if(!accountId||!token)return {available:false}
  const day=new Date(now).toISOString().slice(0,10)
  try {
    const response=await fetcher('https://api.cloudflare.com/client/v4/graphql',{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({
        query:'query($account: String!, $day: Date!) { viewer { accounts(filter: {accountTag: $account}) { aiInferenceAdaptiveGroups(limit: 1, filter: {date: $day}) { sum { totalNeurons } } } } }',
        variables:{account:accountId,day}
      }),signal:AbortSignal.timeout(10000)
    })
    const data=await response.json()
    const accounts=data.data?.viewer?.accounts
    if(!response.ok||data.errors?.length||accounts?.length!==1||!Array.isArray(accounts[0].aiInferenceAdaptiveGroups))
      return {available:false}
    const groups=accounts[0].aiInferenceAdaptiveGroups
    const used=groups.length?Number(groups[0].sum?.totalNeurons):0
    if(!Number.isFinite(used)||used<0)return {available:false}
    return {available:true,used,allocation:dailyAllocation,day,updatedAt:now}
  }catch{return {available:false}}
}

export function cachedCloudUsage(config) {
  let cached,until=0,pending
  return async ()=>{
    const now=Date.now()
    const day=new Date(now).toISOString().slice(0,10)
    if(cached&&now<until&&cached.day===day)return cached
    if(!pending)pending=readCloudUsage({...config,now}).then(value=>{
      cached=value
      until=now+(value.available?60000:15000)
      return value
    }).finally(()=>{pending=null})
    return pending
  }
}

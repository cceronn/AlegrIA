export function notificationSummary(text){
  const clean=String(text??'').replace(/\s+/g,' ').trim()
  if(clean.length<=155)return clean
  const sentence=clean.match(/^.{35,135}?[.!?](?=\s|$)/)?.[0]
  if(sentence)return sentence
  const cut=clean.slice(0,152).lastIndexOf(' ')
  return clean.slice(0,cut>90?cut:152).trimEnd()+'…'
}

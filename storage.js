let db,opening
export const pictures=[]
function open(){
 if(!opening)opening=new Promise((resolve,reject)=>{
  const req=indexedDB.open('lumen-shots',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('frames',{keyPath:'id'})
  req.onsuccess=()=>{db=req.result;resolve(db)}
  req.onerror=req.onblocked=()=>reject(req.error)
 })
 return opening
}
async function op(method,arg){
 const conn=await open()
 return new Promise((resolve,reject)=>{
  const tx=conn.transaction('frames',method==='getAll'?'readonly':'readwrite')
  const req=tx.objectStore('frames')[method](arg)
  tx.oncomplete=()=>resolve(req.result)
  tx.onerror=tx.onabort=()=>reject(tx.error)
 })
}
function attach(p){p.url=URL.createObjectURL(p.blob);p.small=URL.createObjectURL(p.thumb||p.blob);return p}
export async function restore(){
 const all=await op('getAll',undefined)
 for(const p of all)pictures.push(attach(p))
 pictures.sort((a,b)=>b.id-a.id)
}
export const encode=(canvas,type='image/jpeg',quality=.97)=>new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('画像の書き出しに失敗しました。解像度を下げてください。')),type,quality))
export async function store(canvas,meta,type,quality){
 const blob=await encode(canvas,type,quality),t=document.createElement('canvas')
 const k=Math.min(1,320/Math.max(canvas.width,canvas.height))
 t.width=Math.round(k*canvas.width);t.height=Math.round(k*canvas.height)
 t.getContext('2d').drawImage(canvas,0,0,t.width,t.height)
 const thumb=await encode(t,'image/jpeg',.80);t.width=t.height=0
 const id=Date.now(),p={id,blob,thumb,w:canvas.width,h:canvas.height,...meta}
 p.name='LUMEN_'+(p.demo?'DEMO_':'')+id+(blob.type==='image/png'?'.png':'.jpg')
 try{await op('put',p)}catch{p.temp=true}
 pictures.unshift(attach(p))
 return p
}
export async function remove(p){
 if(!p.temp)await op('delete',p.id)
 pictures.splice(pictures.indexOf(p),1)
 URL.revokeObjectURL(p.url);URL.revokeObjectURL(p.small)
}
export function download(p){
 const a=document.createElement('a');a.href=p.url;a.download=p.name;document.body.append(a);a.click();a.remove()
}
export async function share(p){
 const file=new File([p.blob],p.name,{type:p.blob.type})
 if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return true}
 return false
}

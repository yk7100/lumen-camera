import {clamp,snap,isRange} from './engine.js'
export const props={ev:'exposureCompensation',iso:'iso',ss:'exposureTime',wb:'colorTemperature',focus:'focusDistance'}
export const demo={ev:{min:-3,max:3,step:1/3},iso:{min:50,max:6400,step:10},ss:{min:2.5,max:10000,step:0},wb:{min:2000,max:9000,step:50},focus:{min:0,max:1,step:.01}}
export const defaultValues={ev:0,iso:100,ss:80,wb:5200,focus:1}
const modeFor={iso:'exposureMode',ss:'exposureMode',wb:'whiteBalanceMode',focus:'focusMode'}
export class Camera{
 constructor(video,notify,changed){
  this.video=video;this.notify=notify;this.changed=changed;this.generation=0;this.facing='environment'
  this.disconnect()
 }
 disconnect(){
  this.generation++;this.busy=false
  this.video.srcObject?.getTracks().forEach(t=>t.stop())
  this.video.srcObject=null;this.track=null;this.caps={};this.ic=null;this.devices=[]
  this.clear()
 }
 clear(){
  this.locked={};this.failed={}
  this.values={...defaultValues};this.zoom=1;this.hardwareZoom=1;this.light=false;this.point=null
  this.pending=Promise.resolve();this.version=0
 }
 get live(){return !!this.track}
 get settings(){return this.track?.getSettings()||{}}
 get mirror(){return this.live&&(this.settings.facingMode||this.facing)==='user'}
 has(key){const r=this.caps[key];return r===true||Array.isArray(r)&&r.includes(true)}
 get canPoint(){return !!(this.caps.pointsOfInterest||this.live&&navigator.mediaDevices.getSupportedConstraints?.().pointsOfInterest)}
 get maxZoom(){return Math.max(6,Math.min(20,this.caps.zoom?.max||1))}
 get minZoom(){return isRange(this.caps.zoom)&&!this.failed.zoom?Math.max(.1,Math.min(1,this.caps.zoom.min)):1}
 get digital(){return Math.max(1,this.zoom/this.hardwareZoom)}
 get manualExposure(){return !!(this.locked.iso||this.locked.ss)}
 native(key){
  if(!this.live||this.failed[key])return false
  const mode=modeFor[key],modes=this.caps[mode]
  if(mode&&modes?.length&&!modes.includes('manual'))return false
  if(key==='ev'&&this.manualExposure)return false
  return !!isRange(this.caps[props[key]])
 }
 range(k){return this.native(k)?this.caps[props[k]]:(!this.live||k==='ev'||k==='wb')?demo[k]:null}
 async open(facing=this.facing,id){
  if(this.busy)return
  this.disconnect();const gen=this.generation
  this.busy=true;this.changed()
  let stream
  try{
   if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('SafariでHTTPSのページを直接開いてください。')
   const choice=id?{deviceId:{exact:id}}:{facingMode:{ideal:facing}}
   const video={...choice,width:{ideal:3840},height:{ideal:2880},frameRate:{ideal:30}}
   try{stream=await navigator.mediaDevices.getUserMedia({video,audio:false})}
   catch(e){if(!['TypeError','OverconstrainedError'].includes(e.name))throw e
    stream=await navigator.mediaDevices.getUserMedia({video:choice,audio:false})}
   if(gen!==this.generation||document.hidden){stream.getTracks().forEach(t=>t.stop());return}
   const t=stream.getVideoTracks()[0];this.video.srcObject=stream;this.video.muted=true
   await this.video.play()
   if(gen!==this.generation)return
   this.track=t;this.facing=this.settings.facingMode||facing
   this.caps=t.getCapabilities?.()||{}
   this.hardwareZoom=this.settings.zoom||1;this.zoom=this.hardwareZoom
   try{if(window.ImageCapture)this.ic=new ImageCapture(t)}catch{}
   t.onended=()=>{if(this.track===t){this.disconnect();this.changed();this.notify('カメラが停止しました。再度起動してください。')}}
   this.sync()
   navigator.mediaDevices.enumerateDevices().then(list=>{if(this.track===t)this.devices=list.filter(d=>d.kind==='videoinput')}).catch(()=>{})
   this.notify('カメラを起動しました。設定の「端末」で対応機能を確認できます。')
  }catch(e){
   stream?.getTracks().forEach(t=>t.stop())
   if(gen!==this.generation)return
   this.video.srcObject=null;this.track=null
   this.notify(({NotAllowedError:'カメラが許可されていません。Safariのページメニューからカメラを許可してください。',NotFoundError:'カメラが見つかりません。デモ画像で調整を試せます。',NotReadableError:'カメラを使用中のアプリを閉じて再度お試しください。',OverconstrainedError:'選んだカメラを利用できません。'})[e.name]||e.message||'カメラを起動できませんでした。')
  }finally{if(gen===this.generation){this.busy=false;this.changed()}}
 }
 sync(){
  const s=this.settings
  for(const [k,prop] of Object.entries(props)){
   if(!this.native(k))continue
   const r=this.range(k)
   this.values[k]=snap(s[prop]??this.values[k],r)
  }
 }
 build(){
  const c={}
  for(const [k,prop] of Object.entries(props)){
   if(!this.native(k))continue
   const mode=modeFor[k],manual=this.locked[k]||mode==='exposureMode'&&this.manualExposure
   if(manual||k==='ev')c[prop]=this.values[k]
   if(mode&&this.caps[mode]?.includes('manual')){
    if(manual)c[mode]='manual'
    else if(this.caps[mode].includes('continuous'))c[mode]='continuous'
   }
  }
  if(this.has('torch')&&!this.failed.light)c.torch=this.light
  if(isRange(this.caps.zoom)&&!this.failed.zoom)c.zoom=snap(this.zoom,this.caps.zoom)
  if(this.point&&this.canPoint&&!this.locked.focus)c.pointsOfInterest=[this.point]
  return c
 }
 apply(k){
  if(!this.live)return
  const ver=++this.version,t=this.track,gen=this.generation
  this.pending=this.pending.then(async()=>{
   if(ver!==this.version||gen!==this.generation)return
   const desired=this.build()
   const apply=async v=>t.applyConstraints({width:{ideal:3840},height:{ideal:2880},frameRate:{ideal:30},advanced:[v]})
   try{
    await apply(desired)
    if(gen!==this.generation)return
    const s=t.getSettings()
    const prop=props[k]||({light:'torch',zoom:'zoom'})[k]
    const want=desired[prop],actual=s[prop]
    if(want!=null&&actual!=null&&(typeof want==='boolean'?actual!==want:Math.abs(actual-want)>Math.max(.0001,(this.caps[prop]?.step||0)*.6,Math.abs(want)*.025)))throw Error('unapplied')
    const mode=modeFor[k]
    if(mode&&desired[mode]&&s[mode]&&s[mode]!==desired[mode])throw Error('mode')
    this.hardwareZoom=s.zoom||desired.zoom||1
    if(ver===this.version){
     this.sync()
     if(prop&&want!=null&&actual==null)this.notify('設定を要求しましたが、端末から実測値を取得できません。')
    }
   }catch{
    if(gen!==this.generation)return
    if(k==='point'){this.point=null;this.notify('このカメラはタップ位置を指定できません。')}
    else if(k==='reset'){this.notify('リセットを確認できません。再起動します。');return this.open()}
    else{
     this.failed[k]=true;delete this.locked[k]
     if(k==='light')this.light=false
     if(k==='zoom')this.zoom=Math.max(this.zoom,this.hardwareZoom)
     if(k in props&&!['ev','wb'].includes(k))this.values[k]=defaultValues[k]
     if(k==='ev')this.values.ev=+clamp(this.values.ev,-3,3).toFixed(3)
     if(k==='wb')this.values.wb=clamp(this.values.wb,2000,9000)
     if(k==='iso'||k==='ss'){delete this.locked.iso;delete this.locked.ss}
     this.notify(['ev','wb','zoom'].includes(k)?'本体設定を確認できないため、画像処理に切り替えました。':'端末が設定を受け付けませんでした。')
    }
    try{await apply(this.build());this.hardwareZoom=this.settings.zoom||1}catch{}
   }
   if(gen===this.generation&&ver===this.version)this.changed()
  })
 }
 set(k,n){
  const r=this.range(k);if(!r)return
  const wasManual=this.manualExposure
  if(this.live&&!wasManual&&['iso','ss'].includes(k))this.sync()
  this.locked[k]=true;this.values[k]=snap(n,r)
  if(this.live&&this.manualExposure&&!wasManual)this.values.ev=0
  if(this.native(k))this.apply(k)
 }
 lock(k){
  const list=k==='iso'?['iso','ss']:[k]
  const settings=this.settings
  if(!list.every(v=>this.native(v)&&Number.isFinite(settings[props[v]])))return false
  for(const v of list){
   this.values[v]=snap(settings[props[v]],this.range(v))
   this.locked[v]=true
  }
  if(k==='iso')this.values.ev=0
  this.apply(k)
  return true
 }
 reset(k){
  if(!k){
   this.values={...defaultValues};this.zoom=1;this.point=null;this.locked={};this.light=false
   this.sync();this.values.ev=this.native('ev')?snap(0,this.range('ev')):0
   this.apply('reset')
  }else{
   delete this.locked[k]
   if(this.live&&['iso','ss'].includes(k)){delete this.locked.iso;delete this.locked.ss;this.values.ev=0}
   if(k==='focus')this.point=null
   this.values[k]=this.native(k)?snap(defaultValues[k],this.range(k)):defaultValues[k]
   if(this.native(k))this.apply(k)
  }
 }
 zoomTo(n){
  this.zoom=clamp(n,this.minZoom,this.maxZoom)
  if(this.live&&isRange(this.caps.zoom)&&!this.failed.zoom)this.apply('zoom')
 }
 processing(){
  const v=this.values
  return {ev:(this.native('ev')?0:v.ev)+(this.live?0:Math.log2(v.iso/100*v.ss/80)),
   kelvin:this.native('wb')?5200:v.wb,iso:this.live?100:v.iso,focus:this.live?1:v.focus}
 }
}

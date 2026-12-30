import {icon,icons} from './icons.js'
import {clamp,buildScale,draw,sourceSize,crop,processFrame,histogram,neutral,timeLabel} from './engine.js'
import {Camera,props} from './camera.js'
import {pictures,restore,store,remove,download,share} from './storage.js'
const $=id=>document.getElementById(id),on=(id,fn)=>$(id).onclick=fn,wait=n=>new Promise(r=>setTimeout(r,n))
const html=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
icons()
let msgTimer
function toast(s,ms=3100){clearTimeout(msgTimer);$('notice').textContent=s;$('notice').hidden=false;msgTimer=setTimeout(()=>$('notice').hidden=true,ms)}
const frame=$('finder'),preview=$('image'),cam=new Camera($('video'),toast,update),sample=new Image()
const defaults={grid:1,hist:true,peak:false,zebra:false,level:false,mirror:true,timer:0,ratio:'FULL',long:3,blend:'average',burst:5,interval:.35,highRes:true,format:'jpeg',quality:.97,autoDownload:false,bracket:false}
let cfg={...defaults},tone={...neutral},mode='photo',key='ev',scale=[],dirty=true,lastDraw=0,lastGraph=0,busy=false,cancel=false,aspect=1,paused=false
try{cfg={...defaults,...JSON.parse(localStorage.getItem('lumen.settings.v1')),level:false}}catch{}
function savePrefs(){try{localStorage.setItem('lumen.settings.v1',JSON.stringify(cfg))}catch{}}
const labels={ev:['露出補正','EV'],iso:['ISO感度','ISO'],ss:['シャッター速度','S'],wb:['ホワイトバランス','WB'],focus:['フォーカス','FOCUS']}
const params=Object.keys(labels)
$('params').innerHTML=params.map(k=>'<button class="param" id="p-'+k+'" aria-label="'+labels[k][0]+'">'+icon(k)+'<span class="long">'+labels[k][0]+'</span><span class="short">'+labels[k][1]+'</span><strong></strong></button>').join('')
const signed=n=>(n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(1)
function format(k,n){
 if(k==='ev')return signed(n)
 if(k==='ss')return timeLabel(n)
 if(k==='wb')return Math.round(n)+'K'
 if(k==='focus')return cam.live?String(+n.toFixed(2)):Math.round(n*100)+'%'
 return String(Math.round(n))
}
function val(k){
 if(!cam.range(k))return '非対応'
 if(!cam.locked[k]&&k!=='ev'&&!(cam.live&&cam.manualExposure&&['iso','ss'].includes(k)))return k==='focus'?'AF':'AUTO'
 return format(k,cam.values[k])
}
function selected(el,state){el.classList.toggle('chosen',state);el.setAttribute('aria-pressed',String(state))}
function renderDial(){
 const r=cam.range(key),el=$('slider')
 $('dial').hidden=!r;$('note').hidden=!!r
 $('singleReset').hidden=!r;$('auto').hidden=!r
 if(!r){
  $('value').textContent='非対応'
  $('note').textContent=key==='focus'?'このカメラは手動フォーカスに対応していません。ピーキングで輪郭を確認できます。':'このカメラはブラウザからの手動設定に対応していません。'
  return
 }
 scale=buildScale(key,r)
 const n=cam.values[key],idx=scale.reduce((p,x,i)=>Math.abs(x-n)<Math.abs(scale[p]-n)?i:p,0)
 el.max=scale.length-1;el.value=idx;el.setAttribute('aria-label',labels[key][0]);el.setAttribute('aria-valuetext',format(key,n))
 const at=100*idx/(scale.length-1)
 $('needle').style.left=at+'%'
 const divisions=key==='ev'?6:key==='ss'?3:4
 const ticks=divisions* (divisions===6?8:12)
 if($('ticks').dataset.count!==String(ticks)+':'+divisions){
  $('ticks').dataset.count=String(ticks)+':'+divisions
  $('ticks').innerHTML=Array.from({length:ticks+1},(_,i)=>'<i class="'+(i%(ticks/divisions)===0?'major':i%(ticks/divisions/2)===0?'medium':'')+'" style="left:'+100*i/ticks+'%"></i>').join('')
 }
 $('labels').innerHTML=Array.from({length:divisions+1},(_,i)=>{
  const x=scale[Math.round(i*(scale.length-1)/divisions)]
  let str=format(key,x).replace(/\.0$/,'')
  if(key==='wb')str=str.replace('K','')
  return '<span class="'+(Math.abs(at-100*i/divisions)<.5?'on':'')+'" style="left:'+i*100/divisions+'%">'+str+'</span>'
 }).join('')
 const soft=cam.live&&!cam.native(key)
 const name=key==='ev'?(soft?'画像補正':cam.live?'本体':'デモ'):soft?'色補正':key==='focus'?'AF':'AUTO'
 $('auto').textContent=name;$('auto').className=key==='ev'||soft?'tag':val(key)==='AUTO'||val(key)==='AF'?'on':''
 $('auto').title=key==='ev'?'設定の情報':'自動に戻す'
 $('value').innerHTML=format(key,n)+(key==='ev'?' <small>EV</small>':'')
}
function renderControls(){
 for(const k of params){
  const el=$('p-'+k)
  selected(el,k===key);el.classList.toggle('unavailable',!cam.range(k));el.querySelector('strong').textContent=val(k)
  el.setAttribute('aria-label',labels[k][0]+' '+val(k))
 }
 renderDial();dirty=true
}
function renderZoom(){
 const zs=[...(cam.minZoom<1?[cam.minZoom]:[]),1,2,3]
 const z=+cam.zoom.toFixed(1)
 const nearest=zs.reduce((p,n)=>Math.abs(n-z)<Math.abs(p-z)?n:p)
 $('zoom').innerHTML=zs.map(n=>'<button data-z="'+n+'" aria-label="'+n+'倍" aria-pressed="'+(n===nearest)+'" class="'+(n===nearest?'chosen'+(String(z).length>2?' wide':''):'')+'">'+(n===nearest?z+'×':n)+'</button>').join('')
}
function layout(){
 const w=$('stage').clientWidth,h=$('stage').clientHeight
 if(!w||!h)return
 let a=w/h
 if(cfg.ratio==='元比率'){
  const [x,y]=sourceSize(cam.live?cam.video:sample)
  if(x&&y)a=x/y
 }else if(cfg.ratio!=='FULL'){
  const [x,y]=cfg.ratio.split(':').map(Number);a=window.innerHeight>window.innerWidth?y/x:x/y
 }
 frame.style.width=Math.min(w,h*a)+'px';frame.style.height=Math.min(h,w/a)+'px'
 aspect=a;dirty=true
}
function update(){
 document.body.classList.toggle('starting',cam.busy)
 $('connectText').textContent=cam.busy?'起動中…':cam.live?'停止':'カメラを起動'
 $('connect').disabled=cam.busy||busy
 $('connect').classList.toggle('live',cam.live)
 $('connect').firstElementChild.innerHTML=icon(cam.live?'pause':'camera')
 $('source').textContent=cam.busy?'接続中':cam.live?'LIVE':'デモ'
 $('source').classList.toggle('streaming',cam.live)
 $('timer').innerHTML=icon('timer')+(cfg.timer?'<b>'+cfg.timer+'</b>':'')
 $('light').innerHTML=icon(cam.light?'flash':'flashOff')
 $('ratio').firstElementChild.textContent=cfg.ratio
 for(const [id,value] of Object.entries({hist:cfg.hist,grid:cfg.grid,timer:cfg.timer,light:cam.light})){
  $(id).classList.toggle('on',!!value);$(id).setAttribute('aria-pressed',String(!!value))
 }
 $('lines').hidden=!cfg.grid;$('lines').className=cfg.grid===2?'fine':''
 $('graph').hidden=!cfg.hist;$('level').hidden=!cfg.level
 $('flags').textContent=[mode==='long'?cfg.long+'秒':mode==='burst'?cfg.burst+'枚':cfg.bracket?'BKT':'',cfg.peak?'PK':'',cfg.zebra?'ZB':''].filter(Boolean).join(' · ')
 document.querySelectorAll('[data-mode]').forEach(b=>selected(b,b.dataset.mode===mode))
 renderControls();renderZoom();layout()
}
function animate(now){
 requestAnimationFrame(animate)
 if(document.hidden||paused||!sample.naturalWidth&&!cam.live)return
 if(!dirty&&(!cam.live||now-lastDraw<33))return
 if(cam.live&&($('video').readyState<2||!$('video').videoWidth))return
 const c=draw(preview,cam.live?$('video'):sample,aspect,cam.digital,cam.mirror&&cfg.mirror,cam.live?1400000:2000000)
 const edits={...cam.processing(),tone}
 processFrame(c,edits)
 if(cfg.hist&&(dirty||now-lastGraph>160)){histogram(preview,$('graph'));lastGraph=now}
 if(cfg.zebra||cfg.peak)processFrame(c,{zebra:cfg.zebra,peak:cfg.peak})
 lastDraw=now;dirty=false
}
sample.onload=layout;sample.src='tokyo.jpg'
cam.video.onresize=layout
new ResizeObserver(layout).observe($('stage'))
window.addEventListener('resize',layout)
function target(x=.5,y=.5){
 $('target').style.left=x*100+'%';$('target').style.top=y*100+'%'
 $('target').animate?.([{scale:'1.22',opacity:.5},{scale:'1',opacity:1}],{duration:230})
}
for(const k of params)on('p-'+k,()=>{key=k;renderControls()
 if(cam.live&&!cam.native(k)&&cam.range(k))toast(k==='ev'?'明るさを画像処理で補正します。':'色温度は画像処理による目安です。')
 if(!cam.live&&['iso','ss','focus'].includes(k))toast('デモ写真で効果を再現しています。実際の対応はカメラ起動時に判定します。')
})
$('slider').oninput=e=>{cam.set(key,scale[Number(e.target.value)]);renderControls()}
on('auto',()=>{if(key==='ev')settings('device');else{cam.reset(key);renderControls()}})
on('singleReset',()=>{cam.reset(key);renderControls()})
function reset(){cam.reset();tone={...neutral};mode='photo';cfg.timer=0;cfg.bracket=false;key='ev';target();savePrefs();update();toast('撮影設定をリセットしました。')}
on('reset',reset)
function start(facing,id){key='ev';target();cam.open(facing,id)}
on('connect',()=>{if(cam.live){cam.disconnect();target();update()}else start()})
on('swap',()=>{
 if(cam.live&&cam.devices.length===1){toast('利用できるカメラは1台です。');return}
 const next=cam.live&&cam.mirror?'environment':'user'
 start(next)
})
on('source',()=>settings('device'));on('gear',()=>settings());on('assist',()=>colors())
on('light',()=>{
 if(!cam.live)return toast('カメラを起動するとライトの対応を確認できます。')
 if(!cam.has('torch')||cam.failed.light)return toast('このカメラではライトを制御できません。')
 cam.light=!cam.light;cam.apply('light');update()
})
on('timer',()=>choices('セルフタイマー',[0,2,3,5,10],cfg.timer,n=>n?n+'秒':'オフ',v=>cfg.timer=v))
on('ratio',()=>choices('アスペクト比',['FULL','元比率','4:3','3:2','16:9','1:1'],cfg.ratio,n=>n==='FULL'?'FULL　画面に合わせる':n==='元比率'?'元比率　映像の縦横比を維持':n,v=>cfg.ratio=v))
on('grid',()=>{cfg.grid=cfg.grid?0:1;savePrefs();update()})
on('hist',()=>{cfg.hist=!cfg.hist;savePrefs();update()})
on('expand',()=>{
 const clean=document.body.classList.toggle('clean')
 $('expand').innerHTML=icon(clean?'shrink':'expand')
 $('expand').setAttribute('aria-label',clean?'元に戻す':'ファインダーを拡大');layout()
})
function zoom(n){if(busy)return;cam.zoomTo(n);renderZoom();dirty=true}
on('zoom',e=>{const b=e.target.closest('button');if(b)zoom(Number(b.dataset.z))})
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{
 if(mode===b.dataset.mode&&mode!=='photo')return settings('capture')
 mode=b.dataset.mode;update()
 if(mode!=='photo')toast((mode==='long'?'複数フレームを合成します。':'連続で撮影します。')+'もう一度タップで設定を変更できます。')
}
const fingers=new Map()
let pinch=0,baseZoom=1,dragged=false,origin
function fingerDist(){
 const [a,b]=[...fingers.values()]
 return Math.hypot(a.x-b.x,a.y-b.y)
}
frame.onpointerdown=e=>{
 if(e.target.closest('button')||busy)return
 frame.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(fingers.size===1){dragged=false;origin={x:e.clientX,y:e.clientY,ev:cam.values.ev}}
 else if(fingers.size===2){pinch=fingerDist();baseZoom=cam.zoom;dragged=true}
}
frame.onpointermove=e=>{
 if(!fingers.has(e.pointerId))return
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(fingers.size===2&&pinch)zoom(baseZoom*fingerDist()/pinch)
 else if(fingers.size===1&&!pinch&&Math.abs(origin.y-e.clientY)>9){
  dragged=true;key='ev';const r=cam.range('ev')
  cam.set('ev',origin.ev+(origin.y-e.clientY)*(r.max-r.min)/frame.clientHeight);renderControls()
 }
}
frame.onpointerup=e=>{
 if(!fingers.delete(e.pointerId))return
 if(!fingers.size)pinch=0
 if(dragged||fingers.size)return
 const bounds=frame.getBoundingClientRect(),x=(e.clientX-bounds.left)/bounds.width,y=(e.clientY-bounds.top)/bounds.height
 target(x,y)
 if(cam.canPoint){
  const [w,h]=sourceSize($('video')),region=crop(w,h,aspect,cam.digital)
  cam.point={x:(region[0]+(cam.mirror&&cfg.mirror?1-x:x)*region[2])/w,y:(region[1]+y*region[3])/h}
  delete cam.locked.focus;cam.apply('point');renderControls()
 }else toast(cam.live?'タップAFは非対応です。上下にスワイプで明るさを変更できます。':'デモ画像です。上下にスワイプで明るさを変更できます。',2100)
}
frame.onpointercancel=()=>{fingers.clear();pinch=0}
frame.onwheel=e=>{e.preventDefault();zoom(cam.zoom*Math.exp(-e.deltaY*.002))}

// A native sheet also traps focus and supports dismissal with Escape.
const sheet=$('sheet'),body=$('sheetBody')
function panel(title,content,style=''){
 $('sheetTitle').textContent=title
 sheet.className=style;body.innerHTML=content
 $('notice').hidden=true
 if(!sheet.open)sheet.showModal()
 sheet.scrollTop=0
}
on('close',()=>sheet.close())
sheet.onclick=e=>{if(e.target===sheet){const b=sheet.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)sheet.close()}}
sheet.onclose=()=>{paused=false;dirty=true;body.innerHTML=''}
function choices(title,opts,current,label,set){
 panel(title,opts.map((v,i)=>'<button class="row" data-index="'+i+'">'+label(v)+(v===current?icon('check'):'')+'</button>').join(''))
 body.querySelectorAll('button').forEach(b=>b.onclick=()=>{set(opts[+b.dataset.index]);savePrefs();update();sheet.close()})
}
function check(k,title){
 return '<label class="row">'+title+'<input type="checkbox" role="switch" data-opt="'+k+'" '+(cfg[k]?'checked':'')+'></label>'
}
function select(k,label,opts,format=String,current=cfg[k]){
 return '<label class="row">'+label+'<select data-opt="'+k+'">'+opts.map(v=>'<option value="'+html(v)+'" '+(v===current?'selected':'')+'>'+html(format(v))+'</option>').join('')+'</select></label>'
}
const row=(a,b)=>'<div class="row"><span>'+html(a)+'</span><span>'+html(b)+'</span></div>'
function info(){
 let s=''
 if(!cam.live){
  s='<h3>デモ画像を表示中</h3><p>AIで生成した東京の風景です。ISOとシャッター速度は明るさ、フォーカスはぼけの変化を再現します。デモ撮影した画像はギャラリーで区別します。</p><div class="group"><button class="primary" id="startHere">カメラを起動</button></div>'
 }else{
  const caps=cam.caps
  s='<h3>使用中のカメラ</h3><p>'+html(cam.track.label)+'</p>'+row('映像サイズ',cam.video.videoWidth+' × '+cam.video.videoHeight)+row('静止画API',cam.ic?.takePhoto?'利用可':'映像から取得')
  if(cam.devices.length>1)s+=select('device','カメラ選択',cam.devices.map(d=>d.deviceId),id=>cam.devices.find(d=>d.deviceId===id).label||'カメラ',cam.settings.deviceId)
  s+='<h3>本体の手動制御</h3>'
  for(const k of params){
   const r=cam.range(k),v=cam.settings[props[k]]
   s+=row(labels[k][0],cam.native(k)?format(k,r.min)+' 〜 '+format(k,r.max)+(v!=null?' / 現在 '+format(k,v):' / 実測値なし'):r?'画像補正':'非対応')
  }
  s+=row('ズーム',caps.zoom&&!cam.failed.zoom?caps.zoom.min+'〜'+caps.zoom.max+'倍 ＋ 画像拡大':'画像拡大のみ')+row('タップ位置の指定',cam.canPoint?'要求可':'非対応')+row('ライト',cam.has('torch')&&!cam.failed.light?'対応':'非対応')
 }
 return s+'<h3>撮影について</h3><p>端末とブラウザが公開する範囲でカメラ本体を制御します。ISOとシャッター速度は露出モードを共有します。手動露出時のEVは画像の明るさを補正します。画像補正の色温度は目安です。絞りの変更、RAW・ProRAWでの記録はできません。</p><p>写真はブラウザ内だけに保存されます。サイトデータの消去に備え、大切な写真はギャラリーから書き出してください。画面を離れるとカメラを停止します。</p>'
}
function lockControls(){
 if(!cam.live)return ''
 const locks={iso:'露出を固定（AE-L）',focus:'ピントを固定（AF-L）',wb:'色温度を固定（AWB-L）'}
 const settings=cam.settings
 const available=k=>cam.native(k)&&Number.isFinite(settings[props[k]])
 const list=Object.keys(locks).filter(k=>available(k)&&(k!=='iso'||available('ss')))
 if(!list.length)return ''
 return '<h3>現在の値で固定</h3>'+list.map(k=>'<label class="row">'+locks[k]+'<input type="checkbox" role="switch" data-lock="'+k+'" '+((k==='iso'?cam.manualExposure:cam.locked[k])?'checked':'')+'></label>').join('')
}
function settings(tab='capture'){
 const tabs={capture:'撮影',view:'表示',device:'端末'}
 let s='<div class="tabs">'+Object.entries(tabs).map(([k,v])=>'<button class="'+(k===tab?'chosen':'')+'" data-tab="'+k+'">'+v+'</button>').join('')+'</div>'
 if(tab==='capture'){
  s+=lockControls()
  s+=check('highRes','高解像度の静止画を優先')+'<p>対応端末での単写時に使用。画角や明るさがプレビューと少し変わる場合があります。</p>'
  s+=select('format','保存形式',['jpeg','png'],v=>v.toUpperCase())
  if(cfg.format==='jpeg')s+=select('quality','JPEG品質',[.85,.92,.97,1],n=>Math.round(n*100)+'%')
  s+=check('autoDownload','単写後にダウンロード')+check('mirror','前面カメラを左右反転して撮影')
  s+='<h3>写真</h3>'+check('bracket','明るさを変えて3枚保存')+'<p>本体の露出補正に対応していれば順に設定して撮影します。非対応時や手動露出時は1枚の映像から明るさを3段階に補正します。</p>'
  s+='<h3>連写</h3>'+select('burst','撮影枚数',[3,5,10,20],v=>v+'枚')+select('interval','撮影間隔の目安',[.2,.35,.5,1,2,5,10,30],v=>v+'秒')
  s+='<h3>長秒合成</h3>'+select('long','撮影時間',[1,2,3,5,10,15,30],v=>v+'秒')+select('blend','合成方法',['average','lighten'],v=>v==='average'?'平均（ノイズ低減）':'比較明（光跡）')+'<p>端末を固定してください。複数の映像フレームを重ねて1枚にします。連写・合成モードでは映像を使用します。</p>'
 }else if(tab==='view'){
  s+=select('grid','グリッド',[0,1,2],n=>['オフ','3 × 3','4 × 4'][n])+check('hist','輝度ヒストグラム')+check('zebra','ゼブラ（白とび警告）')+check('peak','フォーカスピーキング')+check('level','水準器')
  s+='<p>明るすぎる部分に赤い縞、輪郭が強い部分に緑色を重ねます。撮影補助は保存した写真に写りません。</p><h3>操作</h3><p>ピンチでズーム、上下スワイプで露出補正。対応機種では画面タップでピント位置を指定できます。パソコンではスペースキーでも撮影できます。</p>'
 }else s+=info()
 s+='<div class="group"><button id="resetHere">撮影設定をリセット</button></div>'
 panel('設定',s)
 body.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>settings(b.dataset.tab))
 body.querySelectorAll('[data-lock]').forEach(el=>el.onchange=async()=>{
  const k=el.dataset.lock
  if(el.checked){if(!cam.lock(k))el.checked=false}
  else cam.reset(k)
  el.disabled=true;await cam.pending;el.disabled=false
  el.checked=!!(k==='iso'?cam.manualExposure:cam.locked[k])
  update()
 })
 if($('startHere'))on('startHere',()=>{sheet.close();start()})
 on('resetHere',()=>{reset();sheet.close()})
 body.querySelectorAll('[data-opt]').forEach(el=>el.onchange=async()=>{
  const k=el.dataset.opt
  if(k==='device'){sheet.close();start(cam.facing,el.value);return}
  cfg[k]=el.type==='checkbox'?el.checked:typeof cfg[k]==='number'?Number(el.value):el.value
  if(k==='level'&&cfg.level){
   try{
    if(!window.DeviceOrientationEvent||DeviceOrientationEvent.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')throw Error()
    levelSeen=false;setTimeout(()=>{if(cfg.level&&!levelSeen)levelOff()},1800)
   }catch{levelOff()}
  }
  savePrefs();update()
  if(k==='format')settings(tab)
 })
}
let levelSeen=false
function levelOff(){
 cfg.level=false;update();const el=body.querySelector('[data-opt=level]');if(el){el.checked=false;el.parentElement.firstChild.data='水準器（センサー利用不可）'}else toast('傾きセンサーを利用できません。')
}
window.addEventListener('deviceorientation',e=>{
 if(!cfg.level||e.gamma==null||e.beta==null)return
 levelSeen=true
 const b=e.beta*Math.PI/180,g=e.gamma*Math.PI/180
 const a=Math.atan2(Math.sin(g)*Math.cos(b),Math.sin(b))*180/Math.PI
 const rot=(a+(screen.orientation?.angle??window.orientation??0)+450)%180-90
 const line=$('level').firstElementChild
 line.style.transform='rotate('+rot+'deg)';line.style.background=Math.abs(rot)<1.5?'#72efab':'#ffca4b'
})
function colors(){
 const names={tint:'色かぶり補正',contrast:'コントラスト',sat:'彩度',shadows:'シャドウ',high:'ハイライト',sharp:'シャープネス'}
 panel('画づくり',Object.entries(names).map(([k,v])=>'<label class="colorControl">'+v+'<output>'+tone[k]+'</output><input data-color="'+k+'" type="range" min="'+(k==='sharp'?0:-100)+'" max="100" value="'+tone[k]+'"></label>').join('')+'<div class="group"><button id="neutral">リセット</button><button id="mono">白黒</button><button id="ok" class="primary">完了</button></div>','tone')
 body.querySelectorAll('input').forEach(el=>el.oninput=()=>{tone[el.dataset.color]=+el.value;el.previousElementSibling.value=el.value;dirty=true})
 on('neutral',()=>{tone={...neutral};dirty=true;colors()})
 on('mono',()=>{tone.sat=-100;dirty=true;colors()});on('ok',()=>sheet.close())
}
function thumbnail(){
 const el=$('album'),p=pictures[0]
 el.style.backgroundImage=p?'url("'+p.small+'")':'none'
 el.firstElementChild.hidden=!!p
 el.setAttribute('aria-label','ギャラリー '+pictures.length+'枚')
}
function gallery(){
 paused=true
 panel('ギャラリー　'+pictures.length+'枚',pictures.length?'<div id="gallery">'+pictures.map((p,i)=>'<button aria-label="'+(i+1)+'枚目" data-i="'+i+'"><img loading="lazy" src="'+p.small+'" alt="">'+(p.demo||p.temp?'<b>'+(p.temp?(p.demo?'デモ・一時保存':'一時保存'):'デモ')+'</b>':'')+'</button>').join('')+'</div><p>写真をタップして共有・保存できます。このブラウザのサイトデータを消去すると写真も削除されます。</p>':'<p>まだ写真がありません。白いシャッターで撮った写真がここに並びます。</p>','gallery')
 body.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>detail(pictures[+b.dataset.i]))
}
function detail(p){
 const pos=pictures.indexOf(p)
 panel((p.demo?'デモ画像　':'写真　')+(pos+1)+' / '+pictures.length,
  '<img id="large" src="'+p.url+'" alt="撮影した画像">'+(p.temp?'<p class="exportMsg">一時保存中です。このページを閉じる前に書き出してください。</p>':'')+
  '<p>'+new Date(p.id).toLocaleString('ja-JP')+'　'+p.w+' × '+p.h+'　'+(p.blob.size/1e6).toFixed(2)+' MB<br>'+html(p.caption)+'</p>'+
  '<div class="group"><button id="share" class="primary">'+icon('share')+'共有・保存</button><button id="download">'+icon('download')+'ダウンロード</button></div>'+
  '<div class="group"><button id="back">一覧</button><button id="del" class="danger">'+icon('trash')+'削除</button></div><p id="exportNote">iPhoneでは「共有・保存」から「画像を保存」を選択してください。</p>','gallery')
 on('share',async()=>{try{if(!await share(p))$('exportNote').textContent='共有メニューは利用できません。画像を長押しするか、ダウンロードを選んでください。'}catch(e){if(e.name!=='AbortError')$('exportNote').textContent='共有できませんでした。ダウンロードをお試しください。'}})
 on('download',()=>download(p));on('back',gallery)
 on('del',async()=>{
  if(!$('del').dataset.confirm){$('del').textContent='本当に削除する';$('del').dataset.confirm=1;return}
  $('del').disabled=true
  try{await remove(p);thumbnail();gallery()}catch{$('exportNote').textContent='削除に失敗しました。'}
 })
}
on('album',gallery)

const ready=restore().catch(()=>toast('ギャラリーの永続保存が使えません。撮影後に写真を書き出してください。')).then(thumbnail)
const canvas=()=>document.createElement('canvas')
function checkShot(){if(cancel||document.hidden)throw new DOMException('撮影を中止しました。','AbortError')}
async function delay(ms){
 const end=performance.now()+ms
 do{await wait(Math.min(80,Math.max(0,end-performance.now())));checkShot()}while(performance.now()<end)
}
function count(s){$('count').hidden=!s;$('count').textContent=s}
async function still(){
 if(!cam.live)return [sample,'デモ']
 const t=cam.track
 if(t.muted||cam.video.readyState<2||t.readyState!=='live')throw Error('映像の準備ができていません。再度お試しください。')
 if(cam.ic?.takePhoto&&cfg.highRes&&mode==='photo'&&!cfg.bracket){
  let url
  try{
   const blob=await Promise.race([cam.ic.takePhoto(),wait(4500).then(()=>{throw Error('timeout')})])
   const img=new Image();url=URL.createObjectURL(blob);img.src=url;await img.decode()
   const [w,h]=sourceSize(img)
   if(w*h>=cam.video.videoWidth*cam.video.videoHeight&&(w>h)===(cam.video.videoWidth>cam.video.videoHeight))return [img,'静止画']
  }catch{}finally{if(url)URL.revokeObjectURL(url)}
 }
 return [cam.video,'映像フレーム']
}
async function stack(capture){
 const out=canvas(),src=capture.demo?sample:cam.video
 let c,shots=0
 const begin=performance.now()
 try{
  do{
   checkShot()
   if(!capture.demo&&(cam.track!==capture.track||cam.track.muted))throw Error('映像が中断されました。')
   if(!shots)c=draw(out,src,capture.aspect,capture.zoom,capture.mirror,3600000)
   else{
    c.globalCompositeOperation=cfg.blend==='lighten'?'lighten':'source-over'
    c.globalAlpha=cfg.blend==='lighten'?1:1/(shots+1)
    draw(out,src,capture.aspect,capture.zoom,capture.mirror,3600000,false)
   }
   shots++
   count(Math.max(0,cfg.long-(performance.now()-begin)/1000).toFixed(1)+'s')
   await delay(Math.max(65,cfg.long*1000/120))
  }while(performance.now()-begin<cfg.long*1000)
  c.globalAlpha=1;c.globalCompositeOperation='source-over';count('')
  return [out,shots+'枚の'+(cfg.blend==='lighten'?'比較明':'平均')+'合成']
 }catch(e){out.width=out.height=0;throw e}
}
function blink(){$('blink').animate?.([{opacity:.75},{opacity:0}],{duration:200})}
async function shoot(){
 if(busy){cancel=true;return}
 if(cam.busy||sheet.open)return
 if(!cam.live&&!sample.naturalWidth)return toast('デモ画像の読み込み中です。')
 busy=true;cancel=false;document.body.classList.add('busy');$('shot').setAttribute('aria-label','撮影中止')
 $('notice').hidden=true;let saved=0,temporary=false
 const bracket=cfg.bracket&&mode==='photo',realBkt=bracket&&cam.native('ev')
 const startEv=cam.values.ev,locked=cam.locked.ev,original=cam.track
 try{
  await Promise.all([ready,cam.pending]);checkShot()
  for(let t=cfg.timer;t>0;t--){count(t);await delay(1000)}
  count('')
  const capture={demo:!cam.live,track:cam.track,aspect,zoom:cam.digital,mirror:cam.mirror&&cfg.mirror}
  const total=mode==='burst'?cfg.burst:bracket?3:1
  let base
  for(let i=0;i<total;i++){
   const startTime=performance.now();checkShot()
   if(total>1)count((i+1)+' / '+total)
   let offset=bracket?i-1:0
   if(realBkt){
    cam.set('ev',startEv+offset);await cam.pending
    if(!cam.native('ev'))throw Error('露出補正を適用できなかったので撮影を中止しました。')
    await delay(350);offset=0
   }
   const [src,how]=mode==='long'?await stack(capture):await still()
   checkShot()
   const out=canvas()
   try{
    if(bracket&&!realBkt&&!base){
     base=canvas();draw(base,src,capture.aspect,capture.zoom,capture.mirror,12000000)
    }
    const final=mode==='long'||base
    const c=draw(out,base||src,capture.aspect,final?1:capture.zoom,final?false:capture.mirror,15000000)
    if(mode==='long')src.width=src.height=0
    const edits=cam.processing()
    processFrame(c,{...edits,ev:edits.ev+offset,tone})
    blink()
    const summary=how+'　'+signed(cam.values.ev+offset)+' EV　'+cam.zoom.toFixed(1)+'×　ISO '+val('iso')+'　S '+val('ss')+'　WB '+val('wb')
    const p=await store(out,{demo:capture.demo,caption:summary},cfg.format==='png'?'image/png':'image/jpeg',cfg.quality)
    temporary||=!!p.temp
    saved++;thumbnail()
    if(cfg.autoDownload&&total===1)download(p)
   }finally{out.width=out.height=0}
   if(i<total-1)await delay(Math.max(50,(mode==='burst'?cfg.interval*1000:180)-(performance.now()-startTime)))
  }
  if(base)base.width=base.height=0
  toast(temporary?'一時保存のみです。ギャラリーから今すぐ書き出してください。':(capture.demo?'デモ画像を':'写真を')+saved+'枚、ギャラリーに保存しました。')
 }catch(e){toast(e.name==='AbortError'?'撮影を中止しました。'+(saved?saved+'枚保存済みです。':''):e.message||'撮影に失敗しました。')}
 finally{
  if(realBkt&&original===cam.track){cam.values.ev=startEv;cam.locked.ev=locked;cam.apply('ev');await cam.pending}
  busy=false;count('');document.body.classList.remove('busy');$('shot').setAttribute('aria-label','シャッター');update()
 }
}
on('shot',shoot);on('minimalShot',shoot)
document.addEventListener('keydown',e=>{
 if(sheet.open||e.repeat)return
 if(e.code==='Space'&&!e.target.closest('input,select,button')){e.preventDefault();shoot()}
 if(e.key==='Escape'){if(busy)cancel=true;else if(document.body.classList.contains('clean'))$('expand').click()}
})
function leave(){
 cancel=true
 if(cam.live||cam.busy){
  cam.disconnect();update();preview.getContext('2d').clearRect(0,0,preview.width,preview.height)
  if(sheet.open&&$('sheetTitle').textContent==='設定')sheet.close()
 }
}
window.addEventListener('pagehide',leave)
document.addEventListener('visibilitychange',()=>{if(document.hidden)leave();else{dirty=true;layout()}})
update();requestAnimationFrame(animate)
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{})


// Units of exposureTime are 1/10000 s in MediaStream Image Capture.
export const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
export const isRange=r=>r && Number.isFinite(r.min)&&Number.isFinite(r.max)&&r.max>r.min
export const snap=(x,r)=>+clamp(r.step>0?r.min+Math.round((x-r.min)/r.step)*r.step:x,r.min,r.max).toFixed(6)
export function crop(w,h,aspect,z=1){
 const width=Math.min(w,h*aspect)/z, height=width/aspect
 return [(w-width)/2,(h-height)/2,width,height]
}
export function sourceSize(frame){return [frame.videoWidth||frame.naturalWidth||frame.width,frame.videoHeight||frame.naturalHeight||frame.height]}
export function draw(canvas,frame,aspect,z,mirror,limit,initial=true){
 const [w,h]=sourceSize(frame)
 if(!w||!h||!aspect)throw Error('映像を取得できません。カメラを起動し直してください。')
 const region=crop(w,h,aspect,z)
 const scale=Math.min(1,Math.sqrt(limit/(region[2]*region[3])))
 const W=Math.max(1,Math.round(region[2]*scale)),H=Math.max(1,Math.round(region[3]*scale))
 if(initial&&(canvas.width!==W||canvas.height!==H)){canvas.width=W;canvas.height=H}
 const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
 c.save()
 if(mirror){c.translate(canvas.width,0);c.scale(-1,1)}
 c.drawImage(frame,...region,0,0,canvas.width,canvas.height)
 c.restore()
 return c
}
export const neutral={tint:0,contrast:0,sat:0,shadows:0,high:0,sharp:0}
export function processFrame(c,{ev=0,kelvin=5200,iso=100,focus=1,tone=neutral,peak=false,zebra=false}){
 const {tint,contrast,sat,shadows,high,sharp}=tone
 const edited=ev||kelvin!==5200||iso>100||focus<1||Object.values(tone).some(Boolean)
 if(!edited&&!peak&&!zebra)return
 const w=c.canvas.width,h=c.canvas.height
 if(focus<1){
   const t=document.createElement('canvas')
   t.width=Math.max(4,Math.round(w/(1+(1-focus)*w/110)));t.height=Math.round(h*t.width/w)
   t.getContext('2d').drawImage(c.canvas,0,0,t.width,t.height)
   c.drawImage(t,0,0,w,h); t.width=t.height=0
 }
 const photo=c.getImageData(0,0,w,h),d=photo.data
 if(edited){
  const shift=(kelvin-5200)/4400, gain=2**(ev/2.2),s=1+sat/100
  const rc=gain*(1+shift*.38+tint*.002), gc=gain*(1-Math.abs(shift)*.065-tint*.002),bc=gain*(1-shift*.46+tint*.002)
  let noise=Math.max(0,Math.log2(iso/100))*3,seed=24273
  const lut=new Float32Array(256)
  for(let i=0;i<256;i++){
   const l=i/255
   lut[i]=(i-128)*contrast*.009+shadows*.98*(1-l)**3+high*.9*l**3
  }
  for(let i=0;i<d.length;i+=4){
   const l=(54*d[i]+183*d[i+1]+19*d[i+2])>>8
   const change=lut[l]+(noise?noise*(((seed=Math.imul(16807,seed))>>>0)/4294967296-.5):0)
   const base=l*(1-s)+change
   d[i]=(d[i]*s+base)*rc;d[i+1]=(d[i+1]*s+base)*gc;d[i+2]=(d[i+2]*s+base)*bc
  }
 }
 if(peak||sharp){
  const gray=new Uint8Array(w*h)
  for(let i=0,j=0;i<d.length;i+=4,j++)gray[j]=(d[i]*54+d[i+1]*183+d[i+2]*19)>>8
  for(let k=w+1;k<gray.length-w-1;k++){
   const i=k*4, edge=4*gray[k]-gray[k-w]-gray[k+w]-gray[k-1]-gray[k+1]
   if(peak&&Math.abs(edge)>84){d[i]=70;d[i+1]=252;d[i+2]=136}
   else if(sharp){const boost=sharp*.004*edge;d[i]+=boost;d[i+1]+=boost;d[i+2]+=boost}
  }
 }
 if(zebra)for(let y=0,j=0;y<h;y++)for(let x=0;x<w;x++,j+=4)
   if(((x+y)%12)<6&&d[j]*.21+d[j+1]*.72+d[j+2]*.07>242){d[j]=255;d[j+1]=42;d[j+2]=82}
 c.putImageData(photo,0,0)
}
const histSample=typeof document==='undefined'?null:document.createElement('canvas')
export function histogram(canvas,target){
 histSample.width=192;histSample.height=108
 const ctx=histSample.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(canvas,0,0,192,108)
 const data=ctx.getImageData(0,0,192,108).data,values=new Uint32Array(128)
 for(let i=0;i<data.length;i+=4)values[(data[i]*54+data[i+1]*183+data[i+2]*19)>>9]++
 const g=target.getContext('2d'),w=target.width,h=target.height,max=Math.max(...values)
 g.clearRect(0,0,w,h);g.fillStyle='#ffffff40'
 for(let i=1;i<4;i++)g.fillRect(i*w/4,0,1,h)
 g.beginPath();g.moveTo(0,h)
 for(let i=0;i<128;i++)g.lineTo(i*w/127,h-Math.pow(values[i]/max,.52)*(h-4))
 g.lineTo(w,h);g.closePath();g.fillStyle='#ffffffe0';g.fill()
}
export function buildScale(key,r){
 const isLog=['iso','ss'].includes(key)&&r.min>0
 const standardSS=[1,1.25,1.6,2,2.5,3.125,4,5,6.25,8,10,12.5,16,20,25,31.25,40,50,62.5,80,100,125,160,200,250,333.3333,400,500,666.6667,800,1000,1250,1666.6667,2000,2500,3333.3333,4000,5000,6250,8000,10000,13000,16000,20000,25000,32000,40000,50000,60000,80000,100000,150000,200000,300000]
 const n=Math.min(400,Math.ceil((r.max-r.min)/(r.step||((r.max-r.min)/100))))
 const vals=key==='ss'?[r.min,...standardSS.filter(v=>v>r.min&&v<r.max),r.max]:
   Array.from({length:n+1},(_,i)=>isLog?r.min*(r.max/r.min)**(i/n):r.min+(r.max-r.min)*(i/n))
 return [...new Set(vals.map(x=>snap(x,r)))]
}
export function timeLabel(v){
 if(v<=0)return 'AUTO'
 return v<10000?'1/'+Math.round(10000/v):+(v/10000).toFixed(2)+'s'
}


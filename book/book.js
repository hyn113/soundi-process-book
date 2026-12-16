const $ = s => document.querySelector(s)
const intro=$('#intro'), solid=$('#solid'), reader=$('#reader'), stage=$('#stage')
const picker=$('#picker'), numbers=$('#numbers')
let flip, current=5, single, size, busy=false
const src=i=>i===0?'book/flap-inside.webp':i===117?'book/rear-inside.webp':'book/pages/'+i+'.webp'
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
function measure(){
  single=innerWidth<720 && innerHeight>innerWidth
  size=Math.floor(Math.min(single?innerWidth-82:(innerWidth-(innerWidth<720?148:192))/2,innerHeight-220,760))
  size=Math.max(135,size)
  intro.style.setProperty('--size',size+'px')
  document.documentElement.style.setProperty('--leaf',Math.min(size,innerWidth*.45)+'px')
}
measure()
let yaw=-21,pitch=12,roll=-4,gesture=null,angle=0
const wrap=a=>a-360*Math.round(a/360)
function pose(x,y,z){
  solid.style.transform='rotateX('+x+'deg) rotateY('+y+'deg) rotateZ('+z+'deg)'
}
function lift(degrees){
  angle=degrees
  intro.style.setProperty('--angle',-degrees+'deg')
}
function front(){return Math.abs(wrap(yaw))<55 && Math.abs(wrap(pitch))<55}
function shift(progress){
  const offset=(single?0:size/2)-(innerWidth<720?19:0)
  intro.style.transform='translateX('+offset*progress+'px)'
}
function rest(){
  intro.classList.remove('dragging')
  pose(pitch,yaw,roll)
  lift(0)
  shift(0)
}

let zoom=1
function setZoom(value){
  zoom=Math.min(1.5,Math.max(.8,value))
  document.documentElement.style.setProperty('--zoom',zoom)
}
window.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||picker.contains(e.target))return
  e.preventDefault()
  if(busy||gesture||pull)return
  setZoom(zoom*Math.exp(-Math.sign(e.deltaY)*Math.min(.14,Math.abs(e.deltaY)*(e.deltaMode?.04:.0015))))
  pan(e)
},{passive:false})
function pan(e){
  if(!flip||inside.hidden===false||e.buttons)return
  const w=size*(single?1:2)*zoom
  const dx=Math.max(0,(w-innerWidth+(single?82:190))/2)
  const dy=Math.max(0,(size*zoom-stage.clientHeight+60)/2)
  const limit=t=>Math.max(-1,Math.min(1,t))
  $('#pages').style.translate=dx*limit((.5-e.clientX/innerWidth)*3)+'px '+dy*limit((.5-e.clientY/innerHeight)*3)+'px'
}
stage.addEventListener('pointermove',pan)
function hover(e){
  if(busy||e.pointerType!=='mouse')return
  const r=intro.getBoundingClientRect()
  const x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5
  if(!reduced)pose(pitch-y*22,yaw+x*24,roll)
}
intro.onpointerenter=hover
intro.onpointerleave=()=>{if(!busy&&!gesture)pose(pitch,yaw,roll)}
intro.onpointerdown=e=>{
  if(busy||gesture||e.button!==0)return
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
  intro.setPointerCapture(e.pointerId)
}
intro.onpointermove=e=>{
  const g=gesture
  if(!g)return hover(e)
  if(g.id!==e.pointerId)return
  const dx=e.clientX-g.x,dy=e.clientY-g.y
  if(!g.moved&&Math.hypot(dx,dy)<4)return
  intro.classList.add('dragging')
  g.moved=true
  g.yaw=yaw+dx*265/(size*zoom)
  g.pitch=pitch-dy*265/(size*zoom)
  pose(g.pitch,g.yaw,roll)
}
intro.onpointerup=e=>{
  const g=gesture
  if(!g||g.id!==e.pointerId)return
  gesture=null
  intro.classList.remove('dragging')
  if(!g.moved){openBook();return}
  pitch=g.pitch;yaw=g.yaw
  rest()
}
intro.onpointercancel=()=>{gesture=null;rest()}
intro.onclick=e=>{if(e.detail===0)openBook()}
function update(i){
  current=i
  const end=i<=1||i>=116
  stage.style.visibility=end?'hidden':''
  inside.hidden=!end
  if(end){
    inside.classList.add('endpaper')
    inside.classList.toggle('rear',i>=116)
    inside.setAttribute('aria-label',i>=116?'뒷표지 안쪽':'앞표지 안쪽')
    $('#enter').setAttribute('aria-label',i>=116?'책 덮기':'다음 내지')
    settle(false)
  }
  if(single || Math.floor(selected/2)!==Math.floor(i/2)) selected=clamp(i)
  paint(selected)
  const first=single?i:i-i%2
  const label=clamp(first)
  if(!end)reader.style.setProperty('--half-book',size/2+'px')
  $('#count').textContent=label+' / 116'
  document.querySelectorAll('.sheet').forEach((el,n)=>{
    const img=el.firstChild
    if(Math.abs(n-i)<=5){if(!img.hasAttribute('src'))img.src=src(n)}
    else img.removeAttribute('src')
  })
}
function build(){
  const pages=$('#pages')
  for(let i=0;i<118;i++){
    const sheet=document.createElement('div'), img=new Image()
    sheet.className='sheet'
    img.alt=i===0?'앞표지':i===117?'뒤표지':i+'쪽'
    sheet.append(img);pages.append(sheet)
  }
  flip=new St.PageFlip(pages,{useMouseEvents:!single,width:size,height:size,size:'stretch',minWidth:size,maxWidth:size,minHeight:size,maxHeight:size,usePortrait:true,autoSize:false,startPage:current,flippingTime:reduced?100:680,maxShadowOpacity:.32})
  pages.style.width=size*(single?1:2)+'px'
  pages.style.height=size+'px'
  if(single){
    let start
    pages.onpointerdown=e=>{
      start=e.clientX
      pages.setPointerCapture(e.pointerId)
    }
    pages.onpointercancel=()=>{start=null}
    pages.onpointerup=e=>{
      if(start==null)return
      const dx=e.clientX-start
      const forward=Math.abs(dx)>20?dx<0:start>pages.getBoundingClientRect().left+size/2
      start=null
      if(forward)flip.flipNext()
      else flip.flipPrev()
    }
  }
  flip.on('flip',e=>update(e.data))
  const target=current
  flip.loadFromHTML(pages.querySelectorAll('.sheet'))
  const ui=flip.getUI()
  const toLocal=ui.getMousePos.bind(ui)
  ui.getMousePos=(x,y)=>{
    const point=toLocal(x,y)
    return {x:point.x/zoom,y:point.y/zoom}
  }
  selected=clamp(target)
  update(target)
}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,reduced?0:ms))
const inside=$('#inside'), flap=$('#flap')
let pull=null, unfolded=false
const direction=()=>inside.classList.contains('rear')?-1:1
function fold(t){
  const leaf=inside.offsetWidth/2
  const scale=2/(2+.756*t)
  const transform='translateX('+(direction()*.378*leaf*t*scale)+'px) scale('+scale+')'
  $('#spread').style.transform=transform
  if(inside.classList.contains('endpaper'))reader.style.setProperty('--half-book',leaf*scale/2+'px')
  flap.style.transform='rotateY('+(-180*t*direction())+'deg)'
  flap.style.boxShadow='2px 0 '+(5+32*Math.sin(t*Math.PI))+'px #0003'
}
function settle(open){
  unfolded=open
  pull=null
  inside.classList.remove('pulling')
  fold(open?1:0)
  flap.setAttribute('aria-expanded',open)
  flap.setAttribute('aria-label',open?'책 날개 접기':'책 날개 펼치기')
}
flap.onpointerenter=e=>{
  if(!busy&&!pull&&!unfolded&&direction()<0&&e.pointerType==='mouse')settle(true)
}
flap.onpointerdown=e=>{
  if(busy||e.button!==0)return
  flap.setPointerCapture(e.pointerId)
  inside.classList.add('pulling')
  pull={x:e.clientX,t:+unfolded}
}
flap.onpointermove=e=>{
  if(!pull)return
  pull.t=Math.max(0,Math.min(1,+unfolded+direction()*(pull.x-e.clientX)/flap.offsetWidth))
  fold(pull.t)
}
flap.onpointerup=()=>{if(pull)settle(pull.t>.5)}
flap.onpointercancel=()=>settle(unfolded)
flap.onclick=e=>{if(!e.detail)settle(!unfolded)}
async function openBook(){
  if(busy||intro.hidden)return
  busy=true
  setZoom(1)
  pose(pitch-wrap(pitch),yaw-wrap(yaw),0)
  inside.classList.remove('endpaper','rear')
  inside.setAttribute('aria-label','앞표지 안쪽')
  $('#enter').setAttribute('aria-label','내지 열기')
  inside.hidden=false
  inside.classList.add('turning')
  inside.style.visibility='hidden'
  settle(false)
  const leaf=inside.offsetWidth/2
  intro.style.transform='translateX('+leaf/2+'px) scale('+leaf/size+')'
  await delay(angle>46?150:480)
  intro.classList.add('opening')
  lift(180)
  inside.style.visibility='visible'
  await delay(660)
  inside.classList.remove('turning')
  intro.hidden=true
  $('#close').hidden=false
  busy=false
}
$('#enter').onclick=()=>{
  if(busy||pull)return
  if(flip){
    if(direction()<0){closeBook(true);return}
    jump(2)
    return
  }
  inside.hidden=true
  reader.hidden=false
  current=6
  build()
  picker.focus({preventScroll:true})
}
function closeBook(spine=false){
  if(busy||!intro.hidden)return
  if(flip){
    flip.destroy()
    flip=null
    stage.innerHTML='<div id="pages"></div>'
  }
  reader.hidden=inside.hidden=$('#close').hidden=true
  intro.hidden=false
  intro.classList.remove('opening')
  setZoom(1)
  yaw=spine?108:-21;pitch=spine?6:12;roll=spine?0:-4
  rest()
}
$('#close').onclick=()=>closeBook()
let selected=5
const clamp=n=>Math.max(1,Math.min(116,n))
for(let i=1;i<=116;i++){
  const row=document.createElement('div')
  row.textContent=i
  numbers.append(row)
}
const step=()=>picker.getBoundingClientRect().height/5
function paint(value){
  const n=Math.round(value)
  numbers.style.transform='translateY('+((3-value)*step())+'px)'
  numbers.querySelector('.active')?.classList.remove('active')
  numbers.children[n-1].classList.add('active')
  picker.setAttribute('aria-valuenow',n)
}
function jump(n){
  selected=clamp(Math.round(n))
  if(single?current!==selected:Math.floor(current/2)!==Math.floor(selected/2))flip.turnToPage(selected)
  paint(selected)
}
let drag, wheel=0, reset
picker.onwheel=e=>{
  e.preventDefault()
  if(!e.deltaY||drag)return
  wheel+=e.deltaMode?Math.sign(e.deltaY)*48:e.deltaY
  clearTimeout(reset)
  reset=setTimeout(()=>wheel=0,130)
  if(Math.abs(wheel)>=40){jump(selected+Math.sign(wheel));wheel=0}
}
picker.onpointerdown=e=>{
  picker.setPointerCapture(e.pointerId)
  drag={y:e.clientY,n:selected}
}
picker.onpointermove=e=>{
  if(!drag||Math.abs(drag.y-e.clientY)<3)return
  picker.classList.add('moving')
  paint(clamp(drag.n+(drag.y-e.clientY)/step()))
}
picker.onpointerup=e=>{
  if(!drag)return
  const rect=picker.getBoundingClientRect()
  const delta=drag.y-e.clientY
  const offset=Math.abs(delta)<4?e.clientY-rect.top-rect.height/2:delta
  picker.classList.remove('moving')
  jump(drag.n+offset/step())
  drag=null
}
picker.onpointercancel=()=>{drag=null;picker.classList.remove('moving');paint(selected)}
picker.onkeydown=e=>{
  const keys={ArrowUp:selected-1,ArrowDown:selected+1,Home:1,End:116}
  if(e.key in keys){e.preventDefault();jump(keys[e.key])}
}
window.onkeydown=e=>{
  if(busy)return
  if(e.key==='Escape'){closeBook();return}
  if(!flip)return
  if(e.key==='ArrowRight')current>=116?closeBook(true):flip.flipNext()
  if(e.key==='ArrowLeft')flip.flipPrev()
}
let timer
window.onresize=()=>{clearTimeout(timer);timer=setTimeout(()=>{
  measure()
  if(!inside.hidden)settle(unfolded)
  if(flip){flip.destroy();stage.innerHTML='<div id="pages"></div>';build()}
},180)}
const pointer=$('#pointer'), root=document.documentElement
const labels={rotate:'Drag to rotate',open:'Click to open the book',prev:'← Previous page',next:'Next page →',pick:'Scroll to select',close:'Close',drag:'Drag to unfold',read:'Open',link:'Visit SOUNDI ↗'}
let mouseX=0,mouseY=0,cx=0,cy=0,frame=0
function modeAt(target){
  if(busy||!target)return ''
  if(target.closest('#intro')){
    const rect=intro.getBoundingClientRect()
    const x=(mouseX-rect.left)/rect.width-.5
    const sign=Math.cos(yaw*Math.PI/180)>0?1:-1
    return !gesture&&x*sign>.28?'open':'rotate'
  }
  if(target.closest('#flap'))return 'drag'
  if(target.closest('#enter'))return direction()<0?'close':'read'
  if(target.closest('#close'))return 'close'
  if(target.closest('#picker'))return 'pick'
  if(target.closest('a'))return 'link'
  if(target.closest('#pages')){
    const r=$('#pages').getBoundingClientRect()
    return mouseX<r.left+r.width/2?'prev':'next'
  }
  return ''
}
function refreshPointer(){
  if(!root.classList.contains('custom'))return
  const mode=modeAt(document.elementFromPoint(mouseX,mouseY))
  const label=mode==='drag'&&unfolded?'Drag to fold':labels[mode]||''
  const hint=$('#openHint')
  if(hint.textContent!==label)hint.textContent=label
  pointer.classList.toggle('left',mouseX+hint.offsetWidth+22>innerWidth)
  pointer.style.setProperty('--offset',Math.max(20-mouseY,Math.min(0,innerHeight-20-mouseY))+'px')
  pointer.dataset.mode=mode
}
function track(){
  const speed=reduced?1:.58
  cx+=(mouseX-cx)*speed
  cy+=(mouseY-cy)*speed
  pointer.style.transform='translate3d('+cx+'px,'+cy+'px,0)'
  frame=Math.abs(mouseX-cx)+Math.abs(mouseY-cy)>.25?requestAnimationFrame(track):0
}
function hidePointer(){
  root.classList.remove('custom')
}
window.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse')return hidePointer()
  mouseX=e.clientX;mouseY=e.clientY
  if(!root.classList.contains('custom')){
    cx=mouseX;cy=mouseY
    root.classList.add('custom')
  }
  refreshPointer()
  if(!frame)track()
})
window.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='mouse')return hidePointer()
},true)
window.addEventListener('pointerup',()=>{
  requestAnimationFrame(refreshPointer)
})
root.addEventListener('pointerleave',hidePointer)
window.addEventListener('blur',hidePointer)
new MutationObserver(refreshPointer).observe($('main'),{attributes:true,subtree:true,attributeFilter:['hidden']})

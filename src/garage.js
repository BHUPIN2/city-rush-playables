const $=id=>document.getElementById(id)
const catalog=[
 [
  ['Himal RS',0,'Street coupé','sport',1,1,1],
  ['Khumbu RX',1400,'Rally hatch  /  +8% grip','rally',1.018,1.04,1.08],
  ['Valley V8',3600,'Fastback  /  +12% launch','tuner',1.07,1.12,1.01],
  ['Annapurna GT',6500,'Supercar  /  +12% speed','gt',1.12,1.11,1.053],
  ['Pulse R',0,'Twin-turbo V8  /  Rear drive','pulse',1.134,1.147,1.059],
  ['Ridge 4X',1800,'Expedition SUV  /  All-wheel drive','ridge',.989,1.067,1.144],
  ['Vortex S',4200,'High-revving V8  /  Rear drive','vortex',1.136,1.142,1.092]
 ],[
  ['Vermilion',0,'',0xee2415],['Rally gold',0,'',0xffb509],['Glacier',0,'',0x1898ff],['Pearl',0,'',0xf0eee4],
  ['Midnight',350,'',0x151a2d],['Jade',450,'',0x05ac80],['Orchid',550,'',0x812df7],['Hot pink',650,'',0xf42075]
 ],[
  ['Street',0,'Silver alloys  /  Standard grip',1],
  ['Sport',550,'Bronze wheels  /  +6% grip',1.06],
  ['Rally',950,'White wheels  /  +11% grip',1.11],
  ['Track slicks',1850,'Red trim  /  +16% grip',1.16]
 ],[
  ['Quick shift',800,'+6% acceleration'],
  ['Turbocharger',1750,'+6% top speed'],
  ['Nitrous tank',1200,'+35% boost duration'],
  ['Lightweight kit',2100,'+5% acceleration and grip']
 ]]
const names=['Cars','Paint','Tires','Mods']

export const money=n=>n.toLocaleString('en-US')+' CR'
export class Career{
 constructor(platform){
  this.platform=platform
  const saved=platform?.state.career
  const d=this.data={cr:0,earned:0,owned:catalog.map(list=>list.map(a=>!a[1])),equipped:[4,0,0,[false,false,false,false]],difficulty:'hard',finishes:0}
  if(!saved)return
  for(const key of ['cr','finishes','earned'])if(Number.isSafeInteger(saved[key])&&saved[key]>=0)d[key]=saved[key]
  if(['normal','hard','expert'].includes(saved.difficulty))d.difficulty=saved.difficulty
  // Keep indices stable when new garage entries are appended.
  for(let i=0;i<d.owned.length;i++){
    d.owned[i]=d.owned[i].map((free,j)=>free||saved.owned?.[i]?.[j]===true)
    const n=saved.equipped?.[i]
    if(i===3)d.equipped[i]=d.owned[i].map((has,j)=>has&&n?.[j]===true)
    else if(Number.isInteger(n)&&d.owned[i][n])d.equipped[i]=n
  }
 }
 save(){
   this.platform.state.career=this.data
   this.platform.change()
 }
 reward(place,bonus=0){
   const x=this.data
   const won=[0,3300,2200,1500][place]+bonus+({normal:0,hard:300,expert:700}[x.difficulty]||0)
   x.cr+=won;x.earned=Math.min(Number.MAX_SAFE_INTEGER,x.earned+won)
   x.finishes++;this.save();return won
 }
 active(i,j){return i===3?this.data.equipped[i][j]:this.data.equipped[i]===j}
 pay(i,j){

   const d=this.data
   if(!d.owned[i][j]){
    const price=catalog[i][j][1]
    if(d.cr<price)return false
    d.cr-=price;d.owned[i][j]=true
   }
   if(i===3)d.equipped[i][j]=!d.equipped[i][j]
   else d.equipped[i]=j
   this.save();return true
 }
 setup(i=-1,j=0){
   const [ci,pi,ti,m]=this.data.equipped
   const c=catalog[0][i===0?j:ci],t=i===2?j:ti,p=catalog[1][i===1?j:pi]
   const use=k=>i===3&&j===k?true:m[k]
   return {type:c[3],color:p[3],tire:t,difficulty:this.data.difficulty,
    top:c[4]*(use(1)?1.06:1),accel:c[5]*(1+use(0)*.06+use(3)*.05),
    grip:c[6]*catalog[2][t][3]*(use(3)?1.05:1),nitro:use(2)?1.35:1}
 }
}
export function makeGarage(profile,preview){
 let tab=0,pick=0
 const x=profile.data
 const buttons=(id,labels,selected,fun)=>{
  $(id).innerHTML=''
  labels.forEach((name,i)=>{
   let b=document.createElement('button')
   b.textContent=name;b.setAttribute('aria-pressed',String(i===selected))
   b.onclick=()=>fun(i);$(id).appendChild(b)
  })
 }
 function header(){
  $('funds').textContent=$('wallet').textContent=money(x.cr)
  $('garageHint').textContent='Finish races to earn credits. Upgrades work on every car.'
  document.querySelectorAll('#swatches button').forEach((el,i)=>el.setAttribute('aria-pressed',String(x.equipped[1]===i)))
  const levels=['normal','hard','expert']
  buttons('level',levels,levels.indexOf(x.difficulty),k=>{x.difficulty=levels[k];profile.save();header()})
 }
 function draw(){
   header();buttons('tabs',names,tab,open)
   const list=$('inventory')
   list.innerHTML='';list.className=tab===1?'inks':tab===0?'garageCars':''
   catalog[tab].forEach(([label,price,note,color],n)=>{
    const b=document.createElement('button')
    b.className='option';b.setAttribute('aria-pressed',String(n===pick))
    if(tab===1)b.innerHTML='<i style="background:#'+color.toString(16).padStart(6,'0')+'"></i>'
    let status=profile.active(tab,n)?'Fitted':x.owned[tab][n]?'Owned':money(price)
    b.innerHTML+='<span>'+label+(note?'<small>'+note+'</small>':'')+'</span><strong>'+status+'</strong>'
    b.onclick=()=>{pick=n;const y=list.scrollTop;draw();list.scrollTop=y};list.appendChild(b)
   })
   const price=catalog[tab][pick][1],owned=x.owned[tab][pick],on=profile.active(tab,pick)
   const spec=profile.setup(tab,pick)
   $('fit').disabled=owned?on&&tab!==3:x.cr<price
   $('fit').textContent=owned?(on?tab===3?'REMOVE MOD':'EQUIPPED':tab===3?'INSTALL MOD':'EQUIP'):x.cr<price?'NEED '+money(price-x.cr):'BUY & EQUIP   ·   '+money(price)
   $('tuning').innerHTML=[['Speed',Math.round(spec.top*132.3)+' km/h'],['Launch',Math.round(spec.accel*100)+'%'],['Grip',Math.round(spec.grip*100)+'%'],['Nitro',(spec.nitro/.242).toFixed(1)+' s']].map(([title,value])=>'<span>'+title+'<b>'+value+'</b></span>').join('')
   if(tab===0)$('garageHint').textContent=catalog[0][pick][2]+(owned?'':'  ·  Try it free before buying.')
   preview(spec)
   if(tab===0)list.children[pick].scrollIntoView({block:'nearest'})
   $('tryCar').hidden=tab!==0||on
   $('tryCar').onclick=()=>{if(tab===0)window.dispatchEvent(new CustomEvent('try-car',{detail:spec}))}
 }
 function open(i=0){tab=i;pick=i===3?0:x.equipped[i];draw()}
 $('fit').onclick=()=>{profile.pay(tab,pick);draw()}
 document.querySelectorAll('#swatches button').forEach((el,i)=>el.onclick=()=>{profile.pay(1,i);header();preview(profile.setup())})
 header();return {open,header}
}

const terms = ['Persuasion','Exigence','Stasis','Contradiction','Logos','Ethos','Pathos','Agency','Style','Delivery'];
const parts = ['Hands','Stomach','Ears','Shoulders','Brain','Spine','Heart','Feet','Tongue','Voice box'];
const partKey = name => name.toLowerCase().replace(' ','-');
const $ = id => document.getElementById(id);
const cache = new Map();
function file(path) {
  if (!cache.has(path)) cache.set(path, fetch(path).then(r => {
    if (!r.ok) throw Error('Could not load '+path);
    return r.text();
  }).catch(error => {cache.delete(path); throw error;}));
  return cache.get(path);
}
let selected = -1, focused = false, renderedPage, generation = 0;
const wheel = $('wheel');
parts.forEach((part, i) => {
  const angle = 2*Math.PI*i/10;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'stop '+(i===0?'north':i===5?'south':i>5?'left':'');
  b.style.left = `calc(50% + var(--radius) * ${Math.sin(angle)})`;
  b.style.top = `calc(50% - var(--radius) * ${Math.cos(angle)})`;
  b.innerHTML = '<span>'+part+'</span>';
  b.setAttribute('aria-label',part+' · '+terms[i]);
  b.onclick = e => { if(!dragged || e.detail===0) select(i); };
  wheel.append(b);
  const midpoint = angle + Math.PI / parts.length;
  const arrow = document.createElement('span');
  arrow.className = 'dial-arrow';
  arrow.setAttribute('aria-hidden','true');
  arrow.style.left = `calc(50% + var(--radius) * ${Math.sin(midpoint)})`;
  arrow.style.top = `calc(50% - var(--radius) * ${Math.cos(midpoint)})`;
  arrow.style.transform = 'translate(-50%, -50%) rotate('+midpoint+'rad)';
  wheel.append(arrow);
});
function select(i, direct=false, replace=false) {
  focused=direct;
  const hash=i<0?'#explore':'#explore/'+terms[i].toLowerCase();
  if(location.hash!==hash) history[replace?'replaceState':'pushState'](null,'',hash);
  render();
}
function step(by) {select(selected<0?(by>0?0:9):(selected+by+10)%10);}
$('next').onclick=()=>step(1);
$('prev').onclick=()=>step(-1);
$('reset').onclick=()=>select(-1);
let dragging=null, dragged=false;
function fromPoint(e) {
  const r=wheel.getBoundingClientRect(), dx=e.clientX-r.left-r.width/2, dy=e.clientY-r.top-r.height/2;
  const i=(Math.round(Math.atan2(dx,-dy)*10/(2*Math.PI))+10)%10;
  if(i!==selected) select(i,false,dragging.changed);
  dragging.changed=true;
}
wheel.addEventListener('pointerdown',e=>{
  dragged=false;
  const b=wheel.getBoundingClientRect();
  const radius=Math.hypot(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2);
  const trackRadius = wheel.querySelector('.track').offsetWidth / 2;
  if (!e.target.closest('.stop') && Math.abs(radius-trackRadius)>22) return;
  dragging={x:e.clientX,y:e.clientY,id:e.pointerId,changed:false};
});
wheel.addEventListener('pointermove',e=>{
  if(!dragging||dragging.id!==e.pointerId)return;
  if(!dragged && Math.hypot(e.clientX-dragging.x,e.clientY-dragging.y)<4)return;
  dragged=true;wheel.setPointerCapture(e.pointerId);fromPoint(e);
});
window.addEventListener('pointerup',e=>{
  if(dragging&&!dragged&&e.target===wheel.querySelector('.track'))fromPoint(e);
  dragging=null;
});
window.addEventListener('pointercancel',()=>{dragging=null;});
wheel.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowDown','ArrowRight','ArrowUp','Home','End'].includes(e.key))return;
  e.preventDefault();
  if(e.key==='Home'||e.key==='End') select(e.key==='Home'?0:9);
  else step(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1);
  wheel.querySelectorAll('button')[selected].focus();
});
const mapReady = file('body.svg').then(html=>{
  $('map').innerHTML=html;
  $('map').querySelectorAll('[data-part]').forEach(node=>{
    const i=parts.findIndex(p=>partKey(p)===node.dataset.part);
    node.setAttribute('tabindex','0');node.setAttribute('role','button');
    node.setAttribute('aria-label',parts[i]+' · '+terms[i]);
    node.addEventListener('click',()=>select(i,true));
    node.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i,true);}
    });
  });
});
function updateMap(){
  $('map').querySelector('svg').classList.toggle('focused',focused&&selected>=0);
  $('map').querySelectorAll('[data-part]').forEach(n=>{
    const active=selected>=0&&n.dataset.part===partKey(parts[selected]);
    n.classList.toggle('active',active);n.setAttribute('aria-pressed',String(active));
  });
}
async function render() {
  const turn=++generation;
  let [page,slug]=location.hash.slice(1).split('/');
  if(!['start','explore','works','letter'].includes(page))page='start';
  const changed=page!==renderedPage;
  renderedPage=page;
  document.querySelectorAll('main > section').forEach(s=>s.hidden=s.id!==page);
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash==='#'+page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  if(changed) window.scrollTo(0,0);
  selected=page==='explore'?terms.findIndex(t=>t.toLowerCase()===slug):-1;
  if(page==='explore'){
    const index=selected;
    const title=index>=0?terms[index]+' · '+parts[index]:'Full body · How to explore';
    $('readingtitle').textContent=title;
    document.title=title+' | Anatomy of Rhetoric';
    $('overview').hidden = index >= 0;
    $('entry').replaceChildren();
    $('reader').scrollTop=0;
    wheel.querySelectorAll('.stop').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    await mapReady;
    if(turn!==generation)return;
    updateMap();
    if(index>=0){
      const html=await file('content/'+terms[index].toLowerCase()+'.html');
      if(turn===generation)$('entry').innerHTML=html;
    }
  }else{
    document.title=(page==='start'?'':(page==='works'?'Works Cited':'Letter to Professor Hanson')+' | ')+'Anatomy of Rhetoric';
    const name={start:'introduction',letter:'letter',works:'works'}[page];
    const dest={start:'introtxt',letter:'lettertxt',works:'workstxt'}[page];
    const html=await file('content/'+name+'.html');
    if(turn!==generation)return;
    $(dest).innerHTML=html;
  }
}
window.addEventListener('hashchange',()=>{focused=false;render();});
document.querySelector('.skip').onclick=e=>{e.preventDefault();$('main').focus();};
render();

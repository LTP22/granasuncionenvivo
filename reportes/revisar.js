// Página para analizar cada reporte antes de autorizarlo: <dirección del servicio>/revisar
// __MAPA__ se reemplaza por la dirección del mapa, de donde salen los niveles y los barrios para comparar.
export default `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Revisar reportes</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<style>
:root{color-scheme:light dark;--papel:light-dark(#fff,#12181c);--fondo:light-dark(#eef2f4,#0b1013);--tinta:light-dark(#13222c,#e9f0f3);--suave:light-dark(#53646f,#9fb0b9);--linea:light-dark(#dde3e6,#2a353c);--bien:light-dark(#1e6b46,#6fcf9b);--ojo:light-dark(#b9320f,#ff8f75)}
*{box-sizing:border-box}body{margin:0;padding:20px 16px 60px;background:var(--fondo);color:var(--tinta);font:16px/1.45 Barlow,system-ui,sans-serif}
main{max-width:1080px;margin:auto}h1{margin:0 0 4px;font-size:24px}h2{margin:32px 0 12px;font-size:18px}p,ul{margin:0;padding:0}ul{list-style:none}
#lista,#ya{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,310px),1fr));gap:16px;align-items:start}
article{background:var(--papel);border-radius:14px;overflow:hidden}
article img{display:block;width:100%;max-height:420px;min-height:180px;object-fit:contain;background:#0b1013}
article div{padding:12px 14px 14px;display:grid;gap:4px}small{color:var(--suave);font-size:14px}a{color:inherit}
article b{font-size:18px}article ul{display:grid;gap:6px;margin:8px 0;padding:10px 0;border-block:1px solid var(--linea);font-size:15px;line-height:1.35}
article li{display:grid;grid-template-columns:20px 1fr}li::before{content:"–";color:var(--suave)}li.bien::before{content:"✓";color:var(--bien);font-weight:700}li.ojo::before{content:"!";color:var(--ojo);font-weight:700}li.ojo{color:var(--ojo)}
article .fila{display:flex;flex-wrap:wrap;gap:8px;padding:6px 0 0}
button,input{font:inherit;min-height:44px;border-radius:10px;border:0;padding:0 16px}button{cursor:pointer;font-weight:600;background:var(--fondo);color:inherit}
.si{background:var(--tinta);color:var(--papel);flex:1}button:disabled{opacity:.5}
form{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}input{flex:1;min-width:200px;background:var(--papel);color:inherit;border:1px solid var(--linea)}
#dice{margin-top:12px;min-height:1.5em}[hidden]{display:none!important}:focus-visible{outline:3px solid #3fa9d8;outline-offset:2px}
</style></head><body><main>
<h1>Revisar reportes</h1><p>Nada aparece en el mapa hasta que lo autorices. Mirá que la foto muestre lo que dice el reporte y que no tenga caras, chapas, nombres ni documentos. Las comprobaciones ayudan, pero no alcanzan solas.</p>
<form id="entrar"><input type="password" id="clave" aria-label="Clave" placeholder="Clave" autocomplete="current-password" required><button class="si" style="flex:none">Entrar</button></form>
<p id="dice" role="status"></p>
<section id="todo" hidden><h2 id="t1"></h2><div id="lista"></div><h2 id="t2"></h2><div id="ya"></div></section>
</main><script>
const $=i=>document.getElementById(i),MAPA='__MAPA__',AGUA={seco:'Sin agua',piso:'El agua moja el piso',tobillo:'Agua al tobillo',rodilla:'Agua a la rodilla',cintura:'Agua a la cintura',mas:'Agua por encima de la cintura'};
let clave=sessionStorage.getItem('clave')||'',mapa=null,todos=[];const huellas=new Map();
const pedir=(u,m)=>fetch('/revision/'+u,{method:m||'GET',headers:{authorization:'Bearer '+clave}});
const el=(t,x,c)=>{const e=document.createElement(t);if(x)e.textContent=x;if(c)e.className=c;return e};
const m1=n=>n.toFixed(1).replace('.',',')+' m';
const tiempo=m=>m<2?'unos segundos':m<60?Math.round(m)+' min':m<2880?Math.round(m/60)+' h':Math.round(m/1440)+' días';

// Los mismos datos que usa el mapa: a qué nivel se inunda cada punto, el río de hoy y los barrios
async function traerMapa(){
  const [png,txt,geo]=await Promise.all([fetch(MAPA+'/capas/niveles.png').then(r=>r.blob()),fetch(MAPA+'/datos/nivel.js').then(r=>r.text()),fetch(MAPA+'/datos/barrios.json').then(r=>r.json())]);
  const im=await createImageBitmap(png,{colorSpaceConversion:'none',premultiplyAlpha:'none'}),rio=JSON.parse(txt.match(/"valores":(\\[[^\\]]*\\])/)[1]).filter(x=>x!==null).at(-1);
  const c=document.createElement('canvas');c.width=c.height=1;const g=c.getContext('2d',{willReadFrequently:true});
  const mx=lo=>(lo+180)/360,my=la=>.5-Math.asinh(Math.tan(la*Math.PI/180))/(2*Math.PI),x0=mx(-57.78),y0=my(-25.06),w=mx(-57.42)-x0,h=my(-25.5)-y0;
  const dentro=(p,a)=>{let d=false;for(let i=0,j=a.length-1;i<a.length;j=i++){const [x,y]=a[i],[z,v]=a[j];if(y>p[1]!==v>p[1]&&p[0]<(z-x)*(p[1]-y)/(v-y)+x)d=!d}return d};
  return {rio,nivel(r){g.clearRect(0,0,1,1);g.drawImage(im,Math.floor((mx(r.lon)-x0)/w*im.width),Math.floor((my(r.lat)-y0)/h*im.height),1,1,0,0,1,1);const d=g.getImageData(0,0,1,1).data,n=1+d[0]/25;return n<=10?n:10+140*(d[2]/255)**2},
    barrio(r){const f=geo.features.find(f=>f.geometry.coordinates.some(p=>dentro([r.lon,r.lat],p[0])));return f?f.properties.n+', '+f.properties.d:''}};
}
// Huella de 64 puntos: dos fotos casi iguales dan huellas casi iguales
function huella(im){const c=document.createElement('canvas');c.width=9;c.height=8;const g=c.getContext('2d');g.drawImage(im,0,0,9,8);const d=g.getImageData(0,0,9,8).data,l=i=>d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11,h=[];for(let y=0;y<8;y++)for(let x=0;x<8;x++)h.push(l(y*9+x)>l(y*9+x+1));return h}
const metros=(a,b)=>Math.hypot((a.lon-b.lon)*100600,(a.lat-b.lat)*110800);

function comprobar(r){
  const q=[],hay=r.agua!=='seco';
  q.push(r.gps?['bien','Usó la ubicación del teléfono.']:['','Marcó el lugar a mano en el mapa.']);
  if(r.tomada===null)q.push(['','La foto no trae la fecha: puede ser una captura o venir de un chat.']);
  else if(r.tomada<-10)q.push(['ojo','La fecha de la foto es posterior al envío.']);
  else q.push(r.tomada<=360?['bien','La foto se sacó '+tiempo(Math.max(0,r.tomada))+' antes de mandarla.']:[r.tomada>1440?'ojo':'','La foto se sacó '+tiempo(r.tomada)+' antes de mandarla.']);
  if(r.lejos!==null)q.push(r.lejos<=500?['bien','La foto se sacó cerca del lugar marcado.']:[r.lejos>1000?'ojo':'','La foto se sacó a '+(r.lejos<1000?r.lejos+' m':(r.lejos/1000).toFixed(1).replace('.',',')+' km')+' del lugar marcado.']);
  if(mapa){
    const n=mapa.nivel(r),d=n-mapa.rio,nec=n>10?'un río de unos '+Math.round(n)+' m':'el río en unos '+m1(n);
    if(n<1.9)q.push(['ojo','El lugar marcado es el propio río o una laguna.']);
    else if(Math.abs(d)<=1)q.push([hay===d<=0?'bien':'','Es zona de borde: el mapa calcula que se inunda con '+nec+', y hoy está en '+m1(mapa.rio)+'.']);
    else if(hay===d<0)q.push(['bien','Coincide con el mapa, que lo calcula '+(hay?'con agua':'seco')+'.']);
    else q.push(['ojo',hay?(n>10?'El río no llega a esta zona: si hay agua, sería un raudal.':'El mapa lo calcula seco: haría falta '+nec+'. También puede ser un raudal.'):'El mapa lo calcula con agua: se inunda con '+nec+'.']);
  }else q.push(['','No se pudo comparar con el mapa.']);
  const c=todos.filter(x=>x.id!==r.id&&metros(x,r)<300&&Math.abs(new Date(x.fecha)-new Date(r.fecha))<48*36e5),si=c.filter(x=>(x.agua!=='seco')===hay).length;
  if(c.length)q.push([si>c.length/2?'bien':'ojo',c.length===1?'Hay otro reporte cerca de las mismas 48 h y dice lo '+(si?'mismo.':'contrario.'):'Cerca y en las mismas 48 h, '+(si||'ninguno')+' de '+c.length+' reportes '+(si>1?'dicen':'dice')+' lo mismo.']);
  const h=huellas.get(r.id);if(h)for(const [id,o] of huellas)if(id!==r.id&&h.filter((x,i)=>x!==o[i]).length<=5){q.push(['ojo','La foto es casi igual a la de otro reporte.']);break}
  return q;
}
function ficha(r){
  const a=el('article'),img=el('img'),d=el('div'),f=el('div'),m=el('a','Ver el lugar en un mapa'),u=el('ul');
  const pintar=()=>u.replaceChildren(...comprobar(r).map(([c,t])=>{const l=el('li','',c);l.append(el('span',t));return l}));r.pintar=pintar;pintar();
  img.alt='Foto del reporte';img.onload=()=>{huellas.set(r.id,huella(img));todos.forEach(x=>x.pintar&&x.pintar())};
  pedir('foto/'+r.id).then(x=>x.ok?x.blob():null).then(b=>{if(b)img.src=URL.createObjectURL(b);else img.alt='La foto todavía no está lista. Recargá en un minuto.'});
  m.href='https://www.google.com/maps?q='+r.lat+','+r.lon;m.target='_blank';m.rel='noopener noreferrer';f.className='fila';
  const boton=(t,metodo,pregunta)=>{const b=el('button',t,metodo==='PUT'?'si':'');b.onclick=async()=>{if(pregunta&&!confirm(pregunta))return;b.disabled=true;const x=await pedir('reportes/'+r.id,metodo).catch(()=>null);if(x&&x.ok)cargar();else{b.disabled=false;$('dice').textContent='No se pudo guardar el cambio. Probá de nuevo.'}};f.append(b)};
  if(!r.publicado)boton('Autorizar','PUT');
  boton(r.publicado?'Sacar del mapa y borrar':'Rechazar y borrar','DELETE','¿Borrar este reporte y su foto? No se puede deshacer.');
  const b=mapa?mapa.barrio(r):'';d.append(el('b',AGUA[r.agua]),el('small',(b?b+' · ':'')+new Date(r.fecha).toLocaleString('es-PY',{dateStyle:'medium',timeStyle:'short'})),u,m,f);a.append(img,d);return a;
}
async function cargar(){
  $('dice').textContent='Cargando…';
  const x=await pedir('reportes').catch(()=>null);
  if(!x||!x.ok){$('todo').hidden=true;$('entrar').hidden=false;$('dice').textContent=x?(await x.json()).error:'Sin conexión.';if(x&&x.status===401)sessionStorage.removeItem('clave');return}
  sessionStorage.setItem('clave',clave);$('entrar').hidden=true;
  todos=(await x.json()).reportes;if(!mapa)mapa=await traerMapa().catch(()=>null);
  $('todo').hidden=false;$('dice').textContent='';
  const p=todos.filter(q=>!q.publicado),y=todos.filter(q=>q.publicado);
  $('t1').textContent=p.length?'Para revisar: '+p.length:'No hay reportes para revisar';$('t2').textContent=y.length?'En el mapa: '+y.length:'';
  $('lista').replaceChildren(...p.map(ficha));$('ya').replaceChildren(...y.map(ficha));
}
$('entrar').onsubmit=e=>{e.preventDefault();clave=$('clave').value;$('clave').value='';cargar()};
if(clave)cargar();
</script></body></html>`;

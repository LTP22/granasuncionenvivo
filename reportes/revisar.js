// Página para revisar los reportes antes de publicarlos: <dirección del servicio>/revisar
export default `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Revisar reportes</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<style>
:root{color-scheme:light dark;--papel:light-dark(#fff,#12181c);--fondo:light-dark(#eef2f4,#0b1013);--tinta:light-dark(#13222c,#e9f0f3);--suave:light-dark(#53646f,#9fb0b9);--linea:light-dark(#dde3e6,#2a353c)}
*{box-sizing:border-box}body{margin:0;padding:20px 16px 60px;background:var(--fondo);color:var(--tinta);font:16px/1.45 Barlow,system-ui,sans-serif}
main{max-width:1080px;margin:auto}h1{margin:0 0 4px;font-size:24px}h2{margin:32px 0 12px;font-size:18px}p{margin:0}
#lista,#ya{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:16px}
article{display:flex;flex-direction:column;background:var(--papel);border-radius:14px;overflow:hidden}
article img{width:100%;max-height:420px;min-height:180px;object-fit:contain;background:#0b1013}
article div{padding:12px 14px 14px;display:grid;gap:4px}small{color:var(--suave);font-size:14px}a{color:inherit}
article .fila{display:flex;gap:8px;padding:8px 0 0}
button,input{font:inherit;min-height:44px;border-radius:10px;border:0;padding:0 16px}button{cursor:pointer;font-weight:600;background:var(--fondo);color:inherit}
.si{background:var(--tinta);color:var(--papel);flex:1}button:disabled{opacity:.5}
form{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}input{flex:1;min-width:200px;background:var(--papel);color:inherit;border:1px solid var(--linea)}
#dice{margin-top:12px;min-height:1.5em}[hidden]{display:none!important}:focus-visible{outline:3px solid #3fa9d8;outline-offset:2px}
</style></head><body><main>
<h1>Revisar reportes</h1><p>Publicá solo fotos sin caras, chapas, nombres ni documentos.</p>
<form id="entrar"><input type="password" id="clave" aria-label="Clave" placeholder="Clave" autocomplete="current-password" required><button class="si" style="flex:none">Entrar</button></form>
<p id="dice" role="status"></p>
<section id="todo" hidden><h2 id="t1"></h2><div id="lista"></div><h2 id="t2"></h2><div id="ya"></div></section>
</main><script>
const $=i=>document.getElementById(i),AGUA={seco:'Está seco',piso:'El agua moja el piso',tobillo:'Hasta el tobillo',rodilla:'Hasta la rodilla',cintura:'Hasta la cintura',mas:'Más arriba de la cintura'};
let clave=sessionStorage.getItem('clave')||'';
const pedir=(u,m)=>fetch('/revision/'+u,{method:m||'GET',headers:{authorization:'Bearer '+clave}});
const el=(t,x)=>{const e=document.createElement(t);if(x)e.textContent=x;return e};
function ficha(r){
  const a=el('article'),img=el('img'),d=el('div'),f=el('div'),m=el('a','Ver el lugar');
  img.alt='Foto del reporte';pedir('foto/'+r.id).then(x=>x.ok?x.blob():null).then(b=>{if(b)img.src=URL.createObjectURL(b);else img.alt='La foto todavía no está lista. Recargá en un minuto.'});
  m.href='https://www.google.com/maps?q='+r.lat+','+r.lon;m.target='_blank';m.rel='noopener noreferrer';
  f.className='fila';
  const hacer=(b,metodo)=>async()=>{if(metodo==='DELETE'&&!confirm('¿Borrar este reporte y su foto? No se puede deshacer.'))return;b.disabled=true;const x=await pedir('reportes/'+r.id,metodo).catch(()=>null);if(x&&x.ok)cargar();else{b.disabled=false;$('dice').textContent='No se pudo guardar el cambio. Probá de nuevo.'}};
  if(!r.publicado){const b=el('button','Publicar');b.className='si';b.onclick=hacer(b,'PUT');f.append(b)}
  const x=el('button','Borrar');x.onclick=hacer(x,'DELETE');f.append(x);
  d.append(el('b',AGUA[r.agua]),el('small',new Date(r.fecha).toLocaleString('es-PY',{dateStyle:'medium',timeStyle:'short'})));
  if(r.ref)d.append(el('span',r.ref));d.append(m,f);a.append(img,d);return a;
}
async function cargar(){
  $('dice').textContent='Cargando…';
  const x=await pedir('reportes').catch(()=>null);
  if(!x||!x.ok){$('todo').hidden=true;$('entrar').hidden=false;$('dice').textContent=x?(await x.json()).error:'Sin conexión.';if(x&&x.status===401)sessionStorage.removeItem('clave');return}
  sessionStorage.setItem('clave',clave);$('entrar').hidden=true;$('todo').hidden=false;$('dice').textContent='';
  const r=(await x.json()).reportes,p=r.filter(q=>!q.publicado),y=r.filter(q=>q.publicado);
  $('t1').textContent=p.length?'Para revisar: '+p.length:'No hay reportes para revisar';$('t2').textContent=y.length?'Publicados: '+y.length:'';
  $('lista').replaceChildren(...p.map(ficha));$('ya').replaceChildren(...y.map(ficha));
}
$('entrar').onsubmit=e=>{e.preventDefault();clave=$('clave').value;$('clave').value='';cargar()};
if(clave)cargar();
</script></body></html>`;

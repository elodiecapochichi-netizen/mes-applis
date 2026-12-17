import { startStore, signIn, signOutNow } from './store.js';
{

const TYPES=[
 {k:'blanc',n:'Vin blanc',cl:12.5,abv:12},
 {k:'rouge',n:'Vin rouge',cl:12.5,abv:13},
 {k:'rose',n:'Rosé',cl:12.5,abv:12},
 {k:'bulles',n:'Champagne',cl:12.5,abv:12},
 {k:'biere',n:'Bière',cl:25,abv:5},
 {k:'rhum',n:'Rhum',cl:4,abv:40},
 {k:'fort',n:'Alcool fort',cl:4,abv:40},
 {k:'cocktail',n:'Cocktail',cl:15,abv:12},
 {k:'autre',n:'Autre',cl:10,abv:10}
];
const MAIN=[{k:'blanc',u:'verre',us:'verres',cl:12.5,abv:12},{k:'rouge',u:'verre',us:'verres',cl:12.5,abv:13},{k:'cocktail',u:'cocktail',us:'cocktails',cl:15,abv:12},{k:'rhum',u:'shot',us:'shots',cl:4,abv:40}];
const QTY=[0];for(let v=0.5;v<=10;v+=0.5)QTY.push(v);QTY.push(11,12,13,14,15,20);
const MAINK=MAIN.map(m=>m.k);
const PRESETS_OLD={blanc:[[12.5,'1 verre'],[25,'2 verres'],[37.5,'3 verres'],[75,'1 bouteille']],rouge:[[12.5,'1 verre'],[25,'2 verres'],[37.5,'3 verres'],[75,'1 bouteille']],rose:[[12.5,'1 verre'],[25,'2 verres'],[37.5,'3 verres'],[75,'1 bouteille']],bulles:[[12.5,'1 flûte'],[25,'2 flûtes'],[37.5,'3 flûtes']],biere:[[25,'25 cl'],[33,'33 cl'],[50,'50 cl (pinte)']],rhum:[[2,'2 cl'],[4,'4 cl (1 shot)'],[8,'8 cl']],fort:[[2,'2 cl'],[4,'4 cl (1 shot)'],[8,'8 cl']],cocktail:[[15,'1 cocktail'],[30,'2 cocktails']],autre:[[10,'10 cl'],[25,'25 cl']]};
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(k,n)=>{const d=parse(k);d.setDate(d.getDate()+n);return key(d)};
const diff=(a,b)=>Math.round((parse(b)-parse(a))/864e5);
const today=()=>key(new Date());
const std=dr=>((dr.cl||0)*10*((dr.abv||0)/100)*0.8)/10;
const fmt=(n,d=1)=>n.toLocaleString('fr-FR',{maximumFractionDigits:d});
const vol=cl=>cl>=100?fmt(cl/100,2)+' L':fmt(cl,1)+' cl';
const tname=k=>(TYPES.find(t=>t.k===k)||{n:k}).n;
const MOIS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const JOURS=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];

let days={};let settings={};let sel=today();let month=sel.slice(0,7);let type='blanc';let period='w';
let db=null,base=null,ready=false;

function msg(t){const m=$('msg');m.textContent=t||'';m.classList.toggle('show',!!t)}

function startKey(){
  if(settings.start)return settings.start;
  const ks=Object.keys(days).sort();return ks[0]||today();
}

function renderStats(){
  const t=today(),s=startKey();
  const total=Math.max(1,diff(s,t)+1);
  let no=0,yes=0;
  for(const k in days){if(k<s||k>t)continue;if(days[k].drank===true)yes++;else if(days[k].drank===false)no++}
  const none=total-no-yes;
  $('sDays').textContent=total;$('sNo').textContent=no;$('sYes').textContent=yes;
  let streak=0,k=t;
  if(!days[k]||days[k].drank==null)k=addDays(k,-1);
  while(k>=s&&days[k]&&days[k].drank===false){streak++;k=addDays(k,-1)}
  $('sStreak').textContent=streak;
  $('bNo').style.width=(no/total*100)+'%';$('bYes').style.width=(yes/total*100)+'%';
  const d=parse(s);
  $('since').textContent=ready?('Suivi depuis le '+d.getDate()+' '+MOIS[d.getMonth()]+' '+d.getFullYear()+'.'):'Chargement de tes données…';
  $('leg').textContent=total?(Math.round(no/total*100)+' % sans alcool · '+Math.round(yes/total*100)+' % avec'+(none?' · '+none+' jour'+(none>1?'s':'')+' non renseigné'+(none>1?'s':''):'')):'';
}

function renderDay(){
  const d=parse(sel),t=today();
  $('dayTitle').textContent=sel===t?"Aujourd'hui":sel===addDays(t,-1)?'Hier':JOURS[d.getDay()]+' '+d.getDate()+' '+MOIS[d.getMonth()];
  $('dateIn').value=sel;$('dateIn').max=t;$('next').disabled=sel>=t;
  const e=days[sel]||{};
  $('btnNo').classList.toggle('on',e.drank===false);
  $('btnYes').classList.toggle('on',e.drank===true);
  $('drinks').classList.toggle('show',e.drank===true);
  const list=e.drinks||[];
  for(const m of MAIN){
    const dr=list.find(x=>x.type===m.k),q=dr?(dr.qty!=null?dr.qty:+(dr.cl/m.cl).toFixed(1)):0;
    const inp=$('q_'+m.k);if(document.activeElement!==inp){const v=q?fmtIn(q):'';if(v&&![...inp.options].some(o=>o.value===v)){const op=document.createElement('option');op.value=v;op.textContent=fmt(q)+' '+(q>=2?m.us:m.u);inp.add(op)}inp.value=v}
    $('o_'+m.k).classList.toggle('on',q>0);
    $('s_'+m.k).textContent=q>0?vol(q*m.cl)+' · '+fmt(std({cl:q*m.cl,abv:m.abv}))+' verre(s) std':'1 '+m.u+' = '+fmt(m.cl)+' cl';
  }
  const o=list.find(x=>x.type==='autre')||{};
  for(const[id,v]of[['oDetail',o.detail||''],['oCl',o.cl?fmtIn(o.cl):''],['oAbv',o.abv!=null&&o.cl?fmtIn(o.abv):'']]){if(document.activeElement!==$(id))$(id).value=v}
  $('oSv').textContent=o.cl?vol(o.cl)+(o.abv!=null?' · '+fmt(std(o))+' verre(s) std':''):'';
  const legacy=list.map((dr,i)=>[dr,i]).filter(([dr])=>!MAINK.includes(dr.type)&&dr.type!=='autre');
  $('legacy').innerHTML=legacy.map(([dr,i])=>'<li><div><b>'+esc(tname(dr.type))+(dr.detail?' – '+esc(dr.detail):'')+'</b><br><small>'+esc(fmt(dr.cl))+' cl à '+esc(fmt(dr.abv))+' %</small></div><button data-i="'+i+'">Supprimer</button></li>').join('');
  const tot=list.reduce((a,b)=>a+std(b),0),tcl=list.reduce((a,b)=>a+(b.cl||0),0);
  $('daytot').textContent=list.length?('Total du jour : '+fmt(tot)+' verres standard · '+vol(tcl)):'';
}
function buildOpts(){
  $('opts').innerHTML=MAIN.map(m=>'<div class="opt" id="o_'+m.k+'"><div><b>'+tname(m.k)+'</b><small id="s_'+m.k+'"></small></div><select id="q_'+m.k+'" data-k="'+m.k+'" aria-label="Quantité de '+tname(m.k)+'">'+QTY.map(v=>'<option value="'+(v||'')+'">'+(v?fmt(v)+' '+(v>=2?m.us:m.u):'—')+'</option>').join('')+'</select></div></div>').join('');
}
const fmtIn=n=>String(+(+n).toFixed(2));
const num=v=>{const n=parseFloat(String(v).replace(',','.'));return isFinite(n)&&n>0?n:0};
function renderCal(){
  const [y,m]=month.split('-').map(Number);
  $('mTitle').textContent=MOIS[m-1].replace(/^./,c=>c.toUpperCase())+' '+y;
  const first=new Date(y,m-1,1),n=new Date(y,m,0).getDate(),off=(first.getDay()+6)%7,t=today();
  let h=['L','M','M','J','V','S','D'].map(x=>'<div class="h">'+x+'</div>').join('');
  for(let i=0;i<off;i++)h+='<div></div>';
  for(let d=1;d<=n;d++){const k=month+'-'+pad(d),e=days[k];const c=(e&&e.drank===true?'y':e&&e.drank===false?'n':'')+(k>t?' out':'')+(k===sel?' sel':'');h+='<button data-k="'+k+'" class="'+c+'">'+d+'</button>'}
  $('cal').innerHTML=h;
  $('mNext').disabled=month>=t.slice(0,7);
}

function renderVol(){
  const t=today();const from=period==='w'?addDays(t,-6):period==='m'?addDays(t,-29):startKey();
  let s=0,c=0,dd=0;const by={};
  for(const k in days){if(k<from||k>t)continue;const e=days[k];if(e.drank!==true)continue;dd++;for(const dr of (e.drinks||[])){const v=std(dr);s+=v;c+=dr.cl;const lab=dr.type==='autre'&&dr.detail?dr.detail:tname(dr.type);by[lab]=(by[lab]||0)+v}}
  $('vStd').textContent=fmt(s);$('vVol').textContent=vol(c);$('vDays').textContent=dd;
  const arr=Object.entries(by).sort((a,b)=>b[1]-a[1]);const mx=arr.length?arr[0][1]:1;
  $('byType').innerHTML=arr.length?arr.map(([n,v])=>'<div class="row"><span>'+esc(n)+'</span><div class="t"><i style="width:'+(v/mx*100)+'%"></i></div><span class="v">'+esc(fmt(v))+' std</span></div>').join(''):'<p class="note">Rien sur cette période.</p>';
  $('repere').innerHTML=period==='w'?'Repère Santé publique France : 10 verres standard maximum par semaine, 2 par jour maximum, et des jours sans alcool.':'';
}

function render(){renderStats();renderDay();renderCal();renderVol()}

async function save(k,e){
  if(!db){msg("Connecte-toi pour enregistrer tes données.");return}
  days[k]=e;render();
  try{await base.days.doc(k).set(e)}catch(err){msg("L'enregistrement a échoué. Réessaie dans un instant.")}
}

$('btnNo').onclick=()=>{const e=days[sel]||{};if(e.drank===false)return;if(e.drinks&&e.drinks.length&&!$('btnNo').dataset.c){$('btnNo').dataset.c=1;$('btnNo').textContent='Effacer les boissons ? Touche encore';setTimeout(()=>{delete $('btnNo').dataset.c;$('btnNo').textContent="Je n'ai pas bu"},3000);return}delete $('btnNo').dataset.c;$('btnNo').textContent="Je n'ai pas bu";save(sel,{date:sel,drank:false,drinks:[],ts:Date.now()})};
$('btnYes').onclick=()=>{const e=days[sel]||{};if(e.drank===true)return;save(sel,{date:sel,drank:true,drinks:[],ts:Date.now()})};
let saveT=null;
function collect(){
  const e=days[sel]||{date:sel,drank:true,drinks:[]};
  const keep=(e.drinks||[]).filter(dr=>!MAINK.includes(dr.type)&&dr.type!=='autre');
  const out=[];
  for(const m of MAIN){const q=num($('q_'+m.k).value);if(q)out.push({type:m.k,qty:q,unit:m.u,cl:+(q*m.cl).toFixed(2),abv:m.abv})}
  const ocl=num($('oCl').value),det=$('oDetail').value.trim();
  if(ocl||det){const ab=parseFloat(String($('oAbv').value).replace(',','.'));out.push({type:'autre',detail:det,cl:ocl,abv:isFinite(ab)?ab:null})}
  return {date:sel,drank:true,drinks:[...out,...keep],ts:Date.now()};
}
function changed(){
  const k=sel,e=collect();days[k]=e;renderStats();renderCal();renderVol();renderDay();
  $('saved').textContent='Enregistrement…';
  clearTimeout(saveT);saveT=setTimeout(async()=>{
    if(!db){$('saved').textContent='';msg("Connecte-toi pour enregistrer tes données.");return}
    try{await base.days.doc(k).set(days[k]);$('saved').textContent='Enregistré ✓'}catch(err){$('saved').textContent='';msg("L'enregistrement a échoué. Réessaie dans un instant.")}
  },700);
}
$('opts').onchange=ev=>{if(ev.target.matches('select'))changed()};
for(const id of ['oDetail','oCl','oAbv'])$(id).oninput=changed;
$('legacy').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;const e=days[sel];const dr=[...e.drinks];dr.splice(+b.dataset.i,1);save(sel,{...e,drinks:dr,ts:Date.now()})};
const go=k=>{if(k>today())return;if(saveT){clearTimeout(saveT);saveT=null;const kk=sel;if(db&&days[kk])base.days.doc(kk).set(days[kk]).catch(()=>msg("L'enregistrement a échoué."))}$('saved').textContent='';sel=k;month=k.slice(0,7);render()};
$('prev').onclick=()=>go(addDays(sel,-1));
$('next').onclick=()=>go(addDays(sel,1));
$('dateIn').onchange=()=>{if($('dateIn').value)go($('dateIn').value)};
$('cal').onclick=ev=>{const b=ev.target.closest('button');if(b){go(b.dataset.k);$('day').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}};
$('mPrev').onclick=()=>{const[y,m]=month.split('-').map(Number);const d=new Date(y,m-2,1);month=d.getFullYear()+'-'+pad(d.getMonth()+1);renderCal()};
$('mNext').onclick=()=>{const[y,m]=month.split('-').map(Number);const d=new Date(y,m,1);month=d.getFullYear()+'-'+pad(d.getMonth()+1);renderCal()};
$('seg').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;period=b.dataset.p;for(const x of $('seg').children)x.classList.toggle('on',x===b);renderVol()};
$('startSave').onclick=async()=>{const v=$('startIn').value;if(!v||!db)return;settings={...settings,start:v};render();try{await base.settings.set(settings);msg('Date de début enregistrée.');setTimeout(()=>msg(''),2500)}catch(e){msg("L'enregistrement a échoué.")}};

function exportData(){
  const ks=Object.keys(days).sort();
  return {app:'suivi-alcool',schema:1,exportedAt:new Date().toISOString(),start:startKey(),
    days:ks.map(k=>({date:k,drank:days[k].drank,drinks:(days[k].drinks||[]).map(dr=>({type:dr.type,label:tname(dr.type),detail:dr.detail||'',qty:dr.qty??null,unit:dr.unit||'',cl:dr.cl,abv:dr.abv,stdDrinks:+std(dr).toFixed(2)}))}))};
}
function toCsv(){
  const q=v=>{v=v==null?'':String(v);return /[";\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const rows=[['date','a_bu','boisson','precision','quantite','unite','cl','degre','verres_standard']];
  for(const d of exportData().days){if(!d.drinks.length)rows.push([d.date,d.drank===true?'oui':d.drank===false?'non':'','','','','','','',''])
    for(const dr of d.drinks)rows.push([d.date,'oui',dr.label,dr.detail,dr.qty??'',dr.unit,String(dr.cl).replace('.',','),dr.abv==null?'':String(dr.abv).replace('.',','),String(dr.stdDrinks).replace('.',',')])}
  return '﻿'+rows.map(r=>r.map(q).join(';')).join('\n');
}
function dl(name,data,type){
  try{const u=URL.createObjectURL(new Blob([data],{type}));const l=document.createElement('a');l.href=u;l.download=name;document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);$('expMsg').textContent='Fichier '+name+' téléchargé.'}
  catch(e){$('expMsg').textContent="Le téléchargement n'a pas abouti. Utilise « Copier » à la place."}
}
$('impBtn').onclick=()=>$('impFile').click();
$('impFile').onchange=async()=>{
  const f=$('impFile').files[0];if(!f)return;
  try{
    const j=JSON.parse(await f.text());if(!j||!Array.isArray(j.days))throw new Error('format');
    if(!db){$('expMsg').textContent='Connecte-toi avant d\'importer.';return}
    let n=0;
    for(const d of j.days){if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date))continue;
      const drinks=(d.drinks||[]).map(x=>{const o={type:String(x.type||'autre'),cl:+x.cl||0,abv:x.abv==null?null:+x.abv};if(x.detail)o.detail=String(x.detail).slice(0,60);if(x.qty!=null){o.qty=+x.qty;o.unit=String(x.unit||'')}return o});
      const e={date:d.date,drank:d.drank===true?true:d.drank===false?false:null,drinks,ts:Date.now()};
      days[d.date]=e;await base.days.doc(d.date).set(e);n++}
    if(j.start&&/^\d{4}-\d{2}-\d{2}$/.test(j.start)&&!settings.start){settings={...settings,start:j.start};await base.settings.set(settings)}
    render();$('expMsg').textContent=n+' jour(s) importé(s).';
  }catch(e){$('expMsg').textContent="Ce fichier n'a pas pu être importé."}
  $('impFile').value='';
};
$('expJson').onclick=()=>dl('suivi-alcool-'+today()+'.json',JSON.stringify(exportData(),null,2),'application/json');
$('expCsv').onclick=()=>dl('suivi-alcool-'+today()+'.csv',toCsv(),'text/csv');
$('expCopy').onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(exportData(),null,2));$('expMsg').textContent='Données copiées.'}catch(e){$('expMsg').textContent='La copie a été refusée par le navigateur.'}};
buildOpts();render();

startStore({
  onUser(u){
    $('login').classList.toggle('show',!u);$('who').textContent=u?(u.email||''):'';$('logout').style.display=u?'':'none';
    if(!u){db=null;base=null;days={};settings={};ready=false;render();}
  },
  onReady(adapter){db=adapter;base=adapter;},
  onDays(o){if(saveT&&days[sel])o[sel]=days[sel];days=o;ready=true;msg('');render()},
  onSettings(s){settings=s||{};if(settings.start)$('startIn').value=settings.start;render()},
  onError(t){msg(t)}
});
$('loginBtn').onclick=()=>signIn().catch(()=>msg("La connexion n'a pas abouti. Réessaie."));
$('logout').onclick=()=>signOutNow();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}

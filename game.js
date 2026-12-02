'use strict';
const VERSION = '2.0.0';
const KEY = 'barcode-rpg-v2';
const heroes = ['リネット','フレア','ミレイ','ルチカ','ノエル','シエラ','ルミナ','ネリネ'];
const elements = ['風','炎','水','雷','土','氷','光','闇'];
const gear = ['旅人の剣','青銅のコンパス','風切りの弓','守護の盾','氷晶の斧','翠石の冠','紅玉の杖','月影の短剣'];
const CAP = 480;
const MINUTE = 60000;
const $ = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const initial = () => ({gold:20,floor:1,team:[0],units:[{skin:0,atk:16,rank:3,xp:0}],owned:[],auto:false,loot:0,tick:Date.now(),log:[]});
function load() {
  const saved = localStorage.getItem(KEY);
  if (saved) return JSON.parse(saved);
  const old = JSON.parse(localStorage.getItem('cloud-barcode-demo-v1'));
  if (!old?.units?.length) return initial();
  return {...initial(),gold:old.gold,floor:old.floor,team:[old.active],
    units:old.units.map(u=>({...u,skin:Math.max(0,elements.indexOf(u.element)),gear:u.gear?1:null})),
    owned:old.units.some(u=>u.gear)?[1]:[],log:old.log||[]};
}
let state;
try { state=load(); } catch { state=initial(); }
let busy=false;
let view='';
const save=()=>{try { localStorage.setItem(KEY,JSON.stringify(state)); } catch {}};
const level=u=>1+Math.floor(u.xp/3);
const strength=u=>u.atk+4*(level(u)-1)+(u.gear==null?0:7+u.gear);
const power=()=>state.team.reduce((sum,i)=>sum+strength(state.units[i]),0);
const name=u=>heroes[u.skin]+(u.code?'・'+u.code.slice(-3):'');
const rate=()=>2+Math.floor((state.floor-1)/5);
const enemy=()=>12+state.floor*4;
function accrue(){
  const now=Date.now();
  const minutes=Math.max(0,Math.floor((now-state.tick)/MINUTE));
  if(!minutes)return false;
  state.loot=Math.min(CAP,state.loot+minutes);
  state.tick+=minutes*MINUTE;
  return true;
}
function record(message){
  state.log.unshift(message);
  state.log=state.log.slice(0,40);
  save();
}
const portrait=u=>'<img alt="" src="assets/hero-'+u.skin+'.webp">';
function render(){
  $('power').textContent='⚔ 戦力 '+power();
  $('gold').textContent='● '+state.gold+' G';
  $('stage').textContent='第 '+state.floor+' 層　敵戦力 '+enemy();
  $('team').innerHTML=state.team.map(i=>{
    const u=state.units[i];
    return '<figure>'+portrait(u)+'<figcaption>'+name(u)+' Lv.'+level(u)+'</figcaption></figure>';
  }).join('');
  $('auto').textContent='自動周回 '+(state.auto?'ON':'OFF');
  $('auto').setAttribute('aria-pressed',state.auto);
  $('loot').textContent='宝箱 '+(state.loot===CAP?'MAX':state.loot+'分');
  $('fight').disabled=busy;
}
function battle(){
  if(busy||document.hidden)return;
  busy=true;
  render();
  const floor=state.floor;
  document.querySelector('.arena').classList.add('hit');
  $('effect').textContent='味方の攻撃！ −'+power();
  setTimeout(()=>{
    const win=power()>=enemy();
    state.team.forEach(i=>{state.units[i].xp+=win?2:1});
    if(accrue())save();
    state.gold+=win?12:3;
    if(win)state.floor++;
    const result='第 '+floor+' 層 '+(win?'勝利　+12 G':'敗北　+3 G');
    record(result);
    $('effect').textContent=result;
    document.querySelector('.arena').classList.remove('hit');
    busy=false;
    render();
    if(dialog.open&&['編成','装備','戦歴'].includes(view))open(view);
  },380);
}
function open(next,note=''){
  view=next;
  $('title').textContent=view;
  const p=$('panel');
  const contents={
    '編成':()=>'<p>最大3人で出撃します。</p>'+state.units.map((u,i)=>'<div class="entry">'+portrait(u)+'<div class="info">'+name(u)+'<small>'+elements[u.skin]+'属性 ★'+u.rank+' ／ Lv.'+level(u)+' ／ 戦力 '+strength(u)+'</small></div><button data-team="'+i+'">'+(state.team.includes(i)?'外す':'編成')+'</button></div>').join(''),
    '装備':()=>'<p>装備する仲間 <select id="wearer">'+state.units.map((u,i)=>'<option value="'+i+'">'+name(u)+'</option>').join('')+'</select></p>'+gear.map((g,i)=>'<div class="entry"><img alt="" src="assets/gear-'+i+'.webp"><div class="info">'+g+'<small>戦力 +'+(7+i)+'</small></div><button data-gear="'+i+'">'+(state.owned.includes(i)?'装備':'購入 '+(20+i*8)+' G')+'</button></div>').join(''),
    '召喚':()=>'<form id="summon"><label for="code">バーコード番号</label><p><input id="code" inputmode="numeric" pattern="[0-9]{8}|[0-9]{13}" maxlength="13" placeholder="8桁または13桁" required></p><button class="primary">召喚する</button></form><p><button id="sample">サンプル番号</button></p>',
    '戦歴':()=>state.log.length?state.log.map(l=>'<div class="entry"></div>').join(''):'<p>戦闘や召喚の記録がここに残ります。</p>',
    '放置報酬':()=>'<p>蓄積 '+state.loot+'分 ／ 最大8時間</p><progress max="480" value="'+state.loot+'"></progress><p>受け取り額 '+state.loot*rate()+' G</p><button class="primary" id="claim" '+(!state.loot?'disabled':'')+'>受け取る</button>',
    '更新':()=>'<p>プレイ中のバージョン '+VERSION+'</p>'
  };
  p.innerHTML=contents[view]();
  if(view==='戦歴')p.querySelectorAll('.entry').forEach((row,i)=>{row.textContent=state.log[i]});
  if(note){const message=document.createElement('p');message.className='note';message.setAttribute('role','status');message.textContent=note;p.prepend(message)}
  if(!dialog.open)dialog.showModal();
}
function summon(code){
  if(!/^([0-9]{8}|[0-9]{13})$/.test(code))return;
  if(state.units.some(u=>u.code===code)){open('召喚','この番号の仲間は召喚済みです。');return;}
  const hash=[...code].reduce((h,c)=>Math.imul(h^Number(c),16777619)>>>0,2166136261);
  const u={code,skin:hash%8,atk:14+(hash>>>12)%15,rank:1+(hash>>>8)%5,xp:0};
  state.units.push(u);
  if(state.team.length<3)state.team.push(state.units.length-1);
  record(name(u)+'を召喚');
  render();
  open('編成',name(u)+'が仲間になりました。');
}
function equip(i,unitIndex){
  const u=state.units[unitIndex];
  const cost=20+i*8;
  const owned=state.owned.includes(i);
  if(!owned&&state.gold<cost){open('装備','Gが足りません。');$('wearer').value=unitIndex;return;}
  if(!owned){state.gold-=cost;state.owned.push(i);}
  state.units.forEach(ally=>{if(ally.gear===i)ally.gear=null;});
  u.gear=i;
  record(name(u)+'が'+gear[i]+'を装備');
  render();
  open('装備',gear[i]+'を装備しました。');
  $('wearer').value=unitIndex;
}
async function update(){
  open('更新','最新版を確認中…');
  try{
    const response=await fetch('version.json?t='+Date.now(),{cache:'no-store'});
    if(!response.ok)throw new Error();
    const {version}=await response.json();
    if(!/^\d+\.\d+\.\d+$/.test(version))throw new Error();
    if(!dialog.open||view!=='更新')return;
    if(version===VERSION){open('更新','このバージョンが公開中の最新版です。');return;}
    open('更新','公開中のバージョン '+version+' を読み込みます。');
    const button=document.createElement('button');
    button.className='primary';
    button.textContent='最新版を読み込む';
    button.onclick=()=>{save();const url=new URL(location.href);url.searchParams.set('v',version);location.replace(url.href);};
    $('panel').append(button);
  }catch{
    if(dialog.open&&view==='更新')open('更新','確認できませんでした。公開URLで再試行してください。');
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  if(button.dataset.view)open(button.dataset.view);
  if(button.dataset.team!==undefined){
    const i=Number(button.dataset.team);
    if(state.team.includes(i)){
      if(state.team.length===1){open('編成','最低1人は編成してください。');return;}
      state.team=state.team.filter(index=>index!==i);
    }else{
      if(state.team.length===3){open('編成','先に編成を1人外してください。');return;}
      state.team.push(i);
    }
    save();render();open('編成');
  }
  if(button.dataset.gear!==undefined)equip(Number(button.dataset.gear),Number($('wearer').value));
  if(button.id==='sample'){$('code').value='4901234567894';$('code').focus();}
  if(button.id==='claim'){
    accrue();
    const amount=state.loot*rate();
    state.gold+=amount;state.loot=0;
    record('放置報酬 '+amount+' G を受け取り');
    render();open('放置報酬',amount+' G を受け取りました。');
  }
});
document.addEventListener('submit',e=>{
  if(e.target.id==='summon'){e.preventDefault();summon($('code').value);}
});
$('fight').onclick=battle;
$('auto').onclick=()=>{state.auto=!state.auto;save();render();if(state.auto&&!dialog.open)battle();};
$('loot').onclick=()=>{if(accrue())save();render();open('放置報酬');};
$('update').onclick=update;
document.addEventListener('visibilitychange',()=>{if(accrue())save();render();});
setInterval(()=>{
  if(accrue()){save();render();if(dialog.open&&view==='放置報酬')open(view);}
  if(state.auto&&!dialog.open)battle();
},4300);
accrue();save();render();
$('effect').textContent='戦闘開始、または自動周回を選択';

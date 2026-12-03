'use strict';
const VERSION = '2.6.0';
const KEY = 'barcode-rpg-v2';
const heroes = ['リネット','フレア','ミレイ','ルチカ','ノエル','シエラ','ルミナ','ネリネ'];
const elements = ['風','炎','水','雷','土','氷','光','闇'];
const gear = ['旅人の剣','青銅のコンパス','風切りの弓','守護の盾','氷晶の斧','翠石の冠','紅玉の杖','月影の短剣'];
const relics = [
  {name:'古代の護衛剣',art:0,bonus:18,enemy:'石の番兵',power:26},
  {name:'蒼晶の戦斧',art:4,bonus:28,enemy:'蒼晶の守護者',power:80},
  {name:'星喰いの杖',art:6,bonus:42,enemy:'星喰いの竜',power:160},
  {name:'月鏡の剣',art:0,bonus:56,enemy:'月蝕の騎士',power:850},
  {name:'雷鳴の弓',art:2,bonus:70,enemy:'天雷のグリフォン',power:1120},
  {name:'深淵の杖',art:6,bonus:88,enemy:'深淵の古竜',power:1450}
];
const shopSize=gear.length;
gear.push(...relics.map(item=>item.name));
const gearBonus=i=>i<shopSize?7+i:relics[i-shopSize].bonus;
const gearImage=i=>i<shopSize?i:relics[i-shopSize].art;
const classes = ['彩花の魔法使い','魔導学院生','焔剣士','月影の忍','星読みの念術士','森の獣使い','黒曜の魔女','聖盾騎士','機装戦士','竜翼の戦士'];
const classElements = ['光','雷','炎','闇','光','土','闇','光','氷','風'];
const monsters = ['ドラゴン','ビースト','ナイト','マシン','ゴースト','バード','スライム','ラビ'];
const areas = ['闘技場・昼','闘技場・夜','天空の神殿','火山の闘技場','古代遺跡','呪われた城','氷晶の回廊','氷の遺跡','神秘の森'];
const galleryTabs = ['仲間','魔物','舞台'];
let galleryTab = '仲間';
const CAP = 480;
const GACHA_COST = 100;
const roster = [
  ...heroes.map((_,skin)=>({skin,rank:3})),
  ...classes.map((_,kind)=>({kind,rank:6})),
  ...classes.map((_,kind)=>({kind,rank:7}))
];
const MINUTE = 60000;
const $ = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const initial = () => ({gold:20,tickets:3,floor:1,team:[0],units:[{skin:0,atk:16,rank:3,xp:0}],owned:[],auto:false,loot:0,tick:Date.now(),log:[]});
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
state.tickets ??= 3;
state.units = state.units.map(({code, ...unit}) => {
  if (unit.kind != null && unit.rank < 6) {
    unit.skin = Math.max(0, elements.indexOf(classElements[unit.kind]));
    delete unit.kind;
  }
  return unit;
});
let busy=false;
let wearer=null;
let teamFilter='all';
let teamSort='power';
let replaceSlot=null;
let view='';
const save=()=>{try { localStorage.setItem(KEY,JSON.stringify(state)); } catch {}};
const level=u=>1+Math.floor(u.xp/3);
const strength=u=>u.atk+4*(level(u)-1)+(u.gear==null?0:gearBonus(u.gear));
const power=()=>state.team.reduce((sum,i)=>sum+strength(state.units[i]),0);
const unitTitle=u=>u.kind==null?heroes[u.skin]:classes[u.kind];
const attribute=u=>u.kind==null?elements[u.skin]:classElements[u.kind];
const name=unitTitle;
const rarity=rank=>rank===7?'★∞':'★'+rank;
const art=u=>u.kind==null?'hero-'+u.skin:(u.rank===7?'infinity-':'legend-')+u.kind;
const foeIndex=()=>Math.floor((state.floor-1)/5)%monsters.length;
const areaIndex=()=>Math.floor((state.floor-1)/5)%areas.length;
const rate=()=>2+Math.floor((state.floor-1)/5);
const enemy=()=>12+state.floor*4;
function formation(){
  const slots=Array.from({length:3},(_,slot)=>{
    const i=state.team[slot];
    if(i===undefined)return '<div class="party-slot empty">空き枠</div>';
    const unit=state.units[i];
    return '<article class="party-slot">'+portrait(unit)+'<strong>'+name(unit)+'</strong><small>Lv.'+level(unit)+'</small>'+
      '<button data-replace="'+slot+'" aria-pressed="'+(replaceSlot===slot)+'">'+(replaceSlot===slot?'交代先を選択':'交代')+'</button>'+
      '<button data-remove="'+slot+'" '+(state.team.length===1?'disabled':'')+'>外す</button></article>';
  }).join('');
  const candidates=state.units.map((unit,i)=>({unit,i})).filter(({unit,i})=>
    !state.team.includes(i)&&(teamFilter==='all'||attribute(unit)===teamFilter));
  const compare=teamSort==='rank'?(a,b)=>b.unit.rank-a.unit.rank||strength(b.unit)-strength(a.unit):
    (a,b)=>strength(b.unit)-strength(a.unit);
  candidates.sort(compare);
  const options=['all',...elements].map(el=>'<option value="'+el+'" '+(teamFilter===el?'selected':'')+'>'+(el==='all'?'全属性':el)+'</option>').join('');
  const cards=candidates.map(({unit,i})=>'<article class="reserve-card">'+portrait(unit)+'<strong>'+name(unit)+'</strong><small>'+
    attribute(unit)+' ・ '+rarity(unit.rank)+' ・ 戦力 '+strength(unit)+'</small><button data-reserve="'+i+'">'+
    (replaceSlot!==null?'交代':state.team.length<3?'編成':'枠を選択')+'</button></article>').join('');
  return '<h3>出撃中 '+state.team.length+' / 3</h3><div class="party-grid">'+slots+'</div>'+
    '<div class="roster-controls"><label>属性 <select id="teamFilter">'+options+'</select></label>'+
    '<label>並び順 <select id="teamSort"><option value="power" '+(teamSort==='power'?'selected':'')+'>戦力順</option>'+
    '<option value="rank" '+(teamSort==='rank'?'selected':'')+'>レア度順</option></select></label></div>'+
    '<h3>控え '+candidates.length+'人</h3><div class="reserve-grid">'+(cards||'<p>該当する仲間がいません。</p>')+'</div>';
}
const expeditions=[
  {star:'盾の星座',island:'古代遺跡',foe:2,stage:4},
  {star:'翼の星座',island:'氷の遺跡',foe:5,stage:7},
  {star:'竜の星座',island:'火山の闘技場',foe:0,stage:3},
  {star:'月鏡の星座',island:'夜の闘技場',foe:2,stage:1,floor:100,affinity:'光'},
  {star:'雷鳴の星座',island:'天空の神殿',foe:5,stage:2,floor:125,affinity:'土'},
  {star:'深淵の星座',island:'呪われた城',foe:0,stage:5,floor:150,affinity:'水'}
];
const restored=i=>state.owned.includes(shopSize+i);
const FIRST_CHAPTER=3;
const chapterCount=(start,end)=>expeditions.slice(start,end).filter((_,i)=>restored(start+i)).length;
const firstComplete=()=>chapterCount(0,FIRST_CHAPTER)===FIRST_CHAPTER;
function expeditionLock(i){
  const route=expeditions[i];
  if(!route.floor||restored(i))return '';
  if(!firstComplete())return '第1章をクリアすると解放';
  if(i>FIRST_CHAPTER&&!restored(i-1))return expeditions[i-1].star+'の復元で解放';
  if(state.floor<route.floor)return '第'+route.floor+'層に到達すると解放（現在 '+state.floor+'層）';
  return '';
}
function expeditionPower(i){
  const affinity=expeditions[i].affinity;
  const bonus=state.team.reduce((sum,index)=>{
    const unit=state.units[index];
    return sum+(attribute(unit)===affinity?Math.floor(strength(unit)*0.25):0);
  },0);
  return power()+bonus;
}
function routeCard(item,i){
  const route=expeditions[i];
  const lock=expeditionLock(i);
  const reward=restored(i)?'復元済み ・ 再探索 '+(route.floor?60:30)+' G':item.name+' ・ 戦力 +'+item.bonus;
  const affinity=route.affinity?'<small>有利 '+route.affinity+'属性 +25% ／ 出撃戦力 '+expeditionPower(i)+'</small>':'';
  return '<div class="entry"><img alt="" src="assets/gear-'+item.art+'.webp"><div class="info">'+route.star+
    '<small>'+route.island+' ／ '+item.enemy+'（敵戦力 '+item.power+'）</small><small>'+reward+'</small>'+affinity+
    (lock?'<small>'+lock+'</small>':'')+'</div><button data-delve="'+i+'" '+(lock?'disabled':'')+'>'+
    (lock?'未解放':restored(i)?'再探索':'出撃')+'</button></div>';
}
function dungeonMenu(){
  const chapterTwo=relics.slice(FIRST_CHAPTER).map((item,i)=>routeCard(item,i+FIRST_CHAPTER)).join('');
  const chapterOne=relics.slice(0,FIRST_CHAPTER).map(routeCard).join('');
  return '<h3>第2章　星の裂け目</h3><p>航路の先に、三つの星座を覆う裂け目が見つかった。守護者ごとに有利な属性を編成しよう。</p>'+
    chapterTwo+'<h3>第1章　浮遊島の航路</h3>'+chapterOne;
}
function equipment(){
  wearer??=state.team[0];
  const order=[...state.team,...state.units.keys()].filter((i,pos,all)=>all.indexOf(i)===pos);
  const unit=state.units[wearer];
  const cards=order.map(i=>'<button class="wearer-card" aria-pressed="'+(i===wearer)+'" data-wearer="'+i+'">'+
    portrait(state.units[i])+'<span>'+name(state.units[i])+'</span><small>'+
    (state.team.includes(i)?'出撃中':'控え')+'</small></button>').join('');
  return '<h3>装備する仲間</h3><div class="wearer-list">'+cards+'</div>'+
    '<p>'+name(unit)+' ／ '+(unit.gear==null?'装備なし':gear[unit.gear])+'</p>'+
    gear.map((g,i)=>{
      const owned=state.owned.includes(i);
      const current=unit.gear===i;
      const label=current?'装備中':owned?'装備':i>=shopSize?'発掘で入手':'購入 '+(20+i*8)+' G';
      const holder=state.units.find(u=>u.gear===i&&u!==unit);
      return '<div class="entry"><img alt="" src="assets/gear-'+gearImage(i)+'.webp"><div class="info">'+g+
        '<small>戦力 +'+gearBonus(i)+(holder?' ／ '+name(holder)+'が装備中':'')+'</small></div>'+
        '<button data-gear="'+i+'" '+(current||(!owned&&i>=shopSize)?'disabled':'')+'>'+label+'</button></div>';
    }).join('');
}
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
const portrait=u=>'<img loading="lazy" alt="" src="assets/'+art(u)+(u.kind==null?'':'-thumb')+'.webp">';
function gallery(){
  const tabs=galleryTabs.map(tab=>'<button data-gallery="'+tab+'" aria-pressed="'+(galleryTab===tab)+'">'+tab+'</button>').join('');
  let cards;
  let count='';
  if(galleryTab==='仲間'){
    const owned=new Set(state.units.map(art));
    count='<p>発見 '+owned.size+' / '+roster.length+'</p>';
    cards=roster.map((u,i)=>{
      const unlocked=owned.has(art(u));
      return '<button class="gallery-card" data-card="'+i+'">'+portrait(u)+'<span>'+unitTitle(u)+'</span><small>'+(u.rank>=6?rarity(u.rank)+'　':'')+(unlocked?'入手済み':'未入手')+'</small></button>';
    });
  }else{
    const isFoe=galleryTab==='魔物';
    cards=(isFoe?monsters:areas).map((label,i)=>'<button class="gallery-card" data-card="'+i+'"><img loading="lazy" alt="" src="assets/'+(isFoe?'enemy-'+i+'.png':'area-'+i+'.webp')+'"><span>'+label+'</span></button>');
  }
  return '<div class="gallery-tabs">'+tabs+'</div>'+count+'<div class="gallery">'+cards.join('')+'</div>';
}
function showCard(i){
  const unit=galleryTab==='仲間';
  const isFoe=galleryTab==='魔物';
  const card=unit?roster[i]:null;
  const filename=unit?art(card)+'.webp':isFoe?'enemy-'+i+'.png':'stage-'+i+'.webp';
  const label=unit?unitTitle(card):(isFoe?monsters:areas)[i];
  $('title').textContent=label;
  $('panel').innerHTML='<img class="gallery-large" alt="" src="assets/'+filename+'"><p>'+(unit?attribute(card)+'属性　'+rarity(card.rank):'')+'</p><button data-view="図鑑">図鑑に戻る</button>';
}
function render(expedition=null){
  $('power').textContent='⚔ 戦力 '+power();
  $('gold').textContent='● '+state.gold+' G　／　券 '+state.tickets;
  const route=expedition===null?null:expeditions[expedition];
  const foe=route?.foe??foeIndex();
  const foeName=route?relics[expedition].enemy:monsters[foe];
  const title=route?route.star+' ・ '+route.island:'第 '+state.floor+' 層 ・ '+areas[areaIndex()];
  $('stage').textContent=title+'　敵 '+(route?relics[expedition].power:enemy());
  const foes=$('foes');
  if(foes.dataset.stage!==foe+':'+foeName){
    foes.dataset.stage=foe+':'+foeName;
    foes.innerHTML='<figure><img alt="" src="assets/enemy-'+foe+'.png"><figcaption>'+foeName+'</figcaption></figure>';
  }
  const arena=document.querySelector('.arena');
  const stage=String(route?.stage??areaIndex());
  if(arena.dataset.stage!==stage){
    arena.dataset.stage=stage;
    arena.style.setProperty('--stage','url(assets/stage-'+stage+'.webp)');
  }
  $('stars').textContent=firstComplete()
    ?'第2章 '+chapterCount(FIRST_CHAPTER,expeditions.length)+' / 3'
    :'第1章 '+chapterCount(0,FIRST_CHAPTER)+' / 3';
  $('team').innerHTML=state.team.map(i=>{
    const u=state.units[i];
    return '<figure>'+portrait(u)+'<figcaption>'+name(u)+' Lv.'+level(u)+'</figcaption></figure>';
  }).join('');
  $('auto').textContent='自動周回 '+(state.auto?'ON':'OFF');
  $('auto').setAttribute('aria-pressed',state.auto);
  $('loot').textContent='宝箱 '+(state.loot===CAP?'MAX':state.loot+'分');
  $('fight').disabled=busy;
  $('dungeon').disabled=busy;
}
let activeExpedition=null;
function battle(expedition=null){
  if(busy||document.hidden)return;
  if(expedition!==null&&(!expeditions[expedition]||expeditionLock(expedition)))return;
  if(expedition!==null&&dialog.open)dialog.close();
  busy=true;
  activeExpedition=expedition;
  const isDungeon=expedition!==null;
  const floor=state.floor;
  const allyPower=isDungeon?expeditionPower(expedition):power();
  const win=allyPower>=(isDungeon?relics[expedition].power:enemy());
  render(expedition);
  const arena=document.querySelector('.arena');
  arena.classList.add('hit');
  $('effect').textContent=(isDungeon?'守護者と交戦中':'探索隊が攻撃')+'　戦力 '+allyPower;
  setTimeout(()=>{
    accrue();
    let result;
    if(isDungeon){
      const item=relics[expedition];
      result=item.enemy+'に敗北';
      if(win&&restored(expedition)){
        const repeatGold=expeditions[expedition].floor?60:30;
        state.gold+=repeatGold;
        result='再探索成功　+'+repeatGold+' G';
      }else if(win){
        state.owned.push(shopSize+expedition);
        result=expeditions[expedition].star+'を復元 ・ '+item.name+'を入手';
        if(expedition===FIRST_CHAPTER-1&&firstComplete())result+=' ／ 第1章完了';
        if(expedition===expeditions.length-1)result+=' ／ 星の裂け目を封印';
      }
    }else{
      state.team.forEach(i=>{state.units[i].xp+=win?2:1;});
      state.gold+=win?12:3;
      const milestone=win&&floor%5===0;
      if(win)state.floor++;
      if(milestone)state.tickets++;
      result='第 '+floor+' 層 '+(win?'勝利　+12 G':'敗北　+3 G')+(milestone?'・券 +1':'');
    }
    record(result);
    $('effect').textContent=result;
    arena.classList.remove('hit');
    busy=false;
    activeExpedition=null;
    render(expedition);
  },isDungeon?1400:600);
}
function open(next,note=''){
  view=next;
  dialog.classList.toggle('formation-dialog',next==='編成');
  $('title').textContent=view;
  const p=$('panel');
  const contents={
    '編成':formation,
    '武器発掘':dungeonMenu,
    '装備':equipment,
    'ガチャ':gachaPanel,
    '図鑑':gallery,
    '戦歴':()=>state.log.length?state.log.map(l=>'<div class="entry"></div>').join(''):'<p>戦闘やガチャの記録がここに残ります。</p>',
    '放置報酬':()=>'<p>蓄積 '+state.loot+'分 ／ 最大8時間</p><progress max="480" value="'+state.loot+'"></progress><p>受け取り額 '+state.loot*rate()+' G</p><button class="primary" id="claim" '+(!state.loot?'disabled':'')+'>受け取る</button>',
    '更新':()=>'<p>プレイ中のバージョン '+VERSION+'</p>'
  };
  p.innerHTML=contents[view]();
  if(view==='戦歴')p.querySelectorAll('.entry').forEach((row,i)=>{row.textContent=state.log[i]});
  if(note){const message=document.createElement('p');message.className='note';message.setAttribute('role','status');message.textContent=note;p.prepend(message)}
  if(!dialog.open)dialog.showModal();
}
function gachaPanel(){
  return '<p>所持チケット '+state.tickets+' 枚 ／ '+state.gold+' G</p>'+
    '<p>通常 94.5% ・ ★6 5% ・ ★∞ 0.5%<br>5層を突破するごとにチケット1枚を獲得します。</p>'+
    '<button class="primary" data-draw="tickets" '+(!state.tickets?'disabled':'')+'>チケット1枚で引く</button>'+
    '<button class="primary" data-draw="gold" '+(state.gold<GACHA_COST?'disabled':'')+'>'+GACHA_COST+' Gで引く</button>';
}
function draw(currency){
  const cost=currency==='tickets'?1:GACHA_COST;
  if(state[currency]<cost)return;
  state[currency]-=cost;
  const roll=Math.random();
  const rank=roll<0.005?7:roll<0.055?6:3;
  const pool=roster.filter(entry=>entry.rank===rank);
  const unit={...pool[Math.floor(Math.random()*pool.length)],atk:rank===7?44:rank===6?34:20,xp:0};
  const existing=state.units.find(ally=>art(ally)===art(unit));
  if(existing){
    existing.xp+=3;
  }else{
    state.units.push(unit);
    if(state.team.length<3)state.team.push(state.units.length-1);
  }
  const result=rarity(rank)+' '+name(unit)+(existing?'　重複ボーナス：経験値 +3':' が仲間になりました。');
  record(result);
  render();
  open('ガチャ',result);
  const picture=document.createElement('img');
  picture.className='gacha-result';
  picture.src='assets/'+art(unit)+'.webp';
  picture.alt=name(unit);
  $('panel').prepend(picture);
}
function equip(i,unitIndex){
  const u=state.units[unitIndex];
  const cost=20+i*8;
  const owned=state.owned.includes(i);
  if(!owned&&i>=shopSize)return;
  if(!owned&&state.gold<cost){open('装備','Gが足りません。');return;}
  if(!owned){state.gold-=cost;state.owned.push(i);}
  state.units.forEach(ally=>{if(ally.gear===i)ally.gear=null;});
  u.gear=i;
  record(name(u)+'が'+gear[i]+'を装備');
  render();
  open('装備',gear[i]+'を装備しました。');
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
  if(button.dataset.view){
    if(busy)return;
    if(button.dataset.view==='編成')replaceSlot=null;
    open(button.dataset.view);
  }
  if(button.dataset.delve!==undefined)battle(Number(button.dataset.delve));
  if(button.dataset.wearer!==undefined){wearer=Number(button.dataset.wearer);open('装備');}
  if(button.dataset.gallery){galleryTab=button.dataset.gallery;open('図鑑');}
  if(button.dataset.card!==undefined)showCard(Number(button.dataset.card));
  if(button.dataset.replace!==undefined){
    const slot=Number(button.dataset.replace);
    replaceSlot=replaceSlot===slot?null:slot;
    open('編成',replaceSlot===null?'':'控えから交代する仲間を選んでください。');
  }
  if(button.dataset.remove!==undefined&&state.team.length>1){
    state.team.splice(Number(button.dataset.remove),1);
    replaceSlot=null;save();render();open('編成');
  }
  if(button.dataset.reserve!==undefined){
    const i=Number(button.dataset.reserve);
    if(state.team.includes(i))return;
    if(replaceSlot!==null)state.team[replaceSlot]=i;
    else if(state.team.length<3)state.team.push(i);
    else {open('編成','先に出撃枠の「交代」を押してください。');return;}
    replaceSlot=null;save();render();open('編成');
  }
  if(button.dataset.gear!==undefined)equip(Number(button.dataset.gear),wearer);
  if(button.dataset.draw)draw(button.dataset.draw);
  if(button.id==='claim'){
    accrue();
    const amount=state.loot*rate();
    state.gold+=amount;state.loot=0;
    record('放置報酬 '+amount+' G を受け取り');
    render();open('放置報酬',amount+' G を受け取りました。');
  }
});
document.addEventListener('change',e=>{
  if(e.target.id==='teamFilter')teamFilter=e.target.value;
  else if(e.target.id==='teamSort')teamSort=e.target.value;
  else return;
  open('編成');
});
$('fight').onclick=()=>battle();
$('auto').onclick=()=>{state.auto=!state.auto;save();render();if(state.auto&&!dialog.open)battle();};
$('loot').onclick=()=>{if(accrue())save();render();open('放置報酬');};
$('update').onclick=update;
document.addEventListener('visibilitychange',()=>{if(accrue())save();render(activeExpedition);});
setInterval(()=>{
  if(accrue()){save();render(activeExpedition);if(dialog.open&&view==='放置報酬')open(view);}
  if(state.auto&&!dialog.open)battle();
},4300);
accrue();save();render();
$('effect').textContent='探索先を選んで、星図を復元しよう';

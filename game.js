'use strict';
const VERSION = '2.4.0';
const KEY = 'barcode-rpg-v2';
const heroes = ['リネット','フレア','ミレイ','ルチカ','ノエル','シエラ','ルミナ','ネリネ'];
const elements = ['風','炎','水','雷','土','氷','光','闇'];
const gear = ['旅人の剣','青銅のコンパス','風切りの弓','守護の盾','氷晶の斧','翠石の冠','紅玉の杖','月影の短剣'];
const relics = [
  {name:'古代の護衛剣',art:0,bonus:18,enemy:'石の番兵',power:26},
  {name:'蒼晶の戦斧',art:4,bonus:28,enemy:'蒼晶の守護者',power:80},
  {name:'星喰いの杖',art:6,bonus:42,enemy:'星喰いの竜',power:160}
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
let encounter=null;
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
function dungeonMenu(){
  return '<p>手動戦闘で守護者を倒すと、初回は専用武器、再クリアでは30 Gを獲得できます。</p>'+
    relics.map((item,i)=>'<div class="entry"><img alt="" src="assets/gear-'+item.art+'.webp"><div class="info">'+item.enemy+
    '<small>'+item.name+' ・ 戦力 +'+item.bonus+' ／ 敵戦力 '+item.power+'</small></div>'+
    '<button data-delve="'+i+'">'+(state.owned.includes(shopSize+i)?'再挑戦':'挑戦')+'</button></div>').join('');
}
function startEncounter(dungeon=null){
  if(busy||encounter)return;
  const target=dungeon===null?enemy():relics[dungeon].power;
  const allyPower=power();
  const hp=allyPower*3;
  const foeHp=target*3;
  encounter={dungeon,target,allyPower,hp,maxHp:hp,foeHp,maxFoeHp:foeHp,focus:0,turn:0,floor:state.floor};
  open('手動戦闘');
}
function combatPanel(){
  const e=encounter;
  const threat=e.turn%3===2?'次は強攻撃。防御で被ダメージを大きく抑えます。':'通常攻撃を構えています。';
  const meter=(label,hp,max)=>'<label>'+label+' '+hp+' / '+max+'<progress max="'+max+'" value="'+hp+'"></progress></label>';
  return '<p>'+(e.dungeon===null?'第 '+e.floor+' 層 ／ '+monsters[foeIndex()]:relics[e.dungeon].enemy)+'</p>'+
    meter('味方HP',e.hp,e.maxHp)+meter('敵HP',e.foeHp,e.maxFoeHp)+
    '<p>'+threat+' ／ 気力 '+e.focus+' / 2</p><div class="combat-actions">'+
    '<button data-action="attack">攻撃</button><button data-action="skill" '+(e.focus<2?'disabled':'')+'>スキル</button>'+
    '<button data-action="guard">防御</button></div><p><button data-action="retreat">撤退</button></p>';
}
function combatTurn(action){
  const e=encounter;
  if(!e)return;
  if(action==='retreat'){encounter=null;open(e.dungeon===null?'戦闘結果':'武器発掘','撤退しました。');return;}
  if(action==='skill'&&e.focus<2)return;
  const defending=action==='guard';
  const damage=defending?0:Math.round(e.allyPower*(action==='skill'?2.25:1));
  e.focus=action==='skill'?0:Math.min(2,e.focus+1);
  e.foeHp=Math.max(0,e.foeHp-damage);
  if(!e.foeHp){finishEncounter(true);return;}
  const strong=e.turn%3===2;
  const impact=Math.max(1,Math.round(e.target*(strong?1.6:0.65)*(defending?0.22:1)));
  e.hp=Math.max(0,e.hp-impact);
  e.turn++;
  if(!e.hp){finishEncounter(false);return;}
  open('手動戦闘',(defending?'防御':damage+' ダメージ')+' ／ 被ダメージ '+impact);
}
function finishEncounter(win){
  const e=encounter;
  encounter=null;
  let result;
  if(e.dungeon===null){
    const milestone=win&&e.floor%5===0;
    state.team.forEach(i=>{state.units[i].xp+=win?2:1;});
    state.gold+=win?12:3;
    if(win)state.floor++;
    if(milestone)state.tickets++;
    result='第 '+e.floor+' 層 '+(win?'勝利　+12 G':'敗北　+3 G')+(milestone?'・券 +1':'');
  }else{
    const index=shopSize+e.dungeon;
    result=relics[e.dungeon].enemy+'に敗北';
    if(win){
      if(state.owned.includes(index)){
        state.gold+=30;
        result='発掘成功　+30 G';
      }else{
        state.owned.push(index);
        result='発掘成功　'+gear[index]+' を入手。装備画面で使えます。';
      }
    }
  }
  record(result);
  $('effect').textContent=result;
  render();
  open(e.dungeon===null?'戦闘結果':'武器発掘',result);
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
function render(){
  $('power').textContent='⚔ 戦力 '+power();
  $('gold').textContent='● '+state.gold+' G　／　券 '+state.tickets;
  $('stage').textContent='第 '+state.floor+' 層 ・ '+areas[areaIndex()]+'　敵 '+enemy();
  const foes=$('foes');
  if(foes.dataset.stage!==String(foeIndex())){
    foes.dataset.stage=foeIndex();
    foes.innerHTML='<figure><img alt="" src="assets/enemy-'+foeIndex()+'.png"><figcaption>'+monsters[foeIndex()]+'</figcaption></figure>';
  }
  const arena=document.querySelector('.arena');
  const stage=String(areaIndex());
  if(arena.dataset.stage!==stage){
    arena.dataset.stage=stage;
    arena.style.setProperty('--stage','url(assets/stage-'+stage+'.webp)');
  }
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
function battle(){
  if(busy||encounter||document.hidden)return;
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
    const milestone=win&&floor%5===0;
    if(win)state.floor++;
    if(milestone)state.tickets++;
    const result='第 '+floor+' 層 '+(win?'勝利　+12 G':'敗北　+3 G')+(milestone?'・券 +1':'');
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
  dialog.classList.toggle('formation-dialog',next==='編成');
  $('title').textContent=view;
  const p=$('panel');
  const contents={
    '編成':formation,
    '武器発掘':dungeonMenu,
    '手動戦闘':combatPanel,
    '戦闘結果':()=>'<button data-retry>次の戦闘</button>',
    '装備':()=>'<p>装備する仲間 <select id="wearer">'+state.units.map((u,i)=>'<option value="'+i+'">'+name(u)+'</option>').join('')+'</select></p>'+gear.map((g,i)=>'<div class="entry"><img alt="" src="assets/gear-'+gearImage(i)+'.webp"><div class="info">'+g+'<small>戦力 +'+gearBonus(i)+'</small></div><button data-gear="'+i+'" '+(i>=shopSize&&!state.owned.includes(i)?'disabled':'')+'>'+(state.owned.includes(i)?'装備':i>=shopSize?'発掘で入手':'購入 '+(20+i*8)+' G')+'</button></div>').join(''),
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
  if(button.dataset.view){
    if(busy)return;
    if(button.dataset.view==='編成')replaceSlot=null;
    open(button.dataset.view);
  }
  if(button.dataset.delve!==undefined)startEncounter(Number(button.dataset.delve));
  if(button.dataset.action)combatTurn(button.dataset.action);
  if(button.hasAttribute('data-retry'))startEncounter();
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
  if(button.dataset.gear!==undefined)equip(Number(button.dataset.gear),Number($('wearer').value));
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
dialog.addEventListener('close',()=>{encounter=null;});
$('fight').onclick=()=>startEncounter();
$('auto').onclick=()=>{state.auto=!state.auto;save();render();if(state.auto&&!dialog.open)battle();};
$('loot').onclick=()=>{if(accrue())save();render();open('放置報酬');};
$('update').onclick=update;
document.addEventListener('visibilitychange',()=>{if(accrue())save();render();});
setInterval(()=>{
  if(accrue()){save();render();if(dialog.open&&view==='放置報酬')open(view);}
  if(state.auto&&!dialog.open)battle();
},4300);
accrue();save();render();
$('effect').textContent='手動戦闘、または自動周回を選択';

/* NEKOMI — первый игровой прототип */
(function(){
"use strict";
const KEY="nekomi_save_v1";
const pets=[
{id:"aventurine",name:"Авантюрин",rarity:"rare",emoji:"💎",mood:"Любопытный"},
{id:"dan-heng",name:"Дань Хэн • Пермансор Терраэ",rarity:"uncommon",emoji:"🐉",mood:"Спокойный"},
{id:"blade",name:"Блейд",rarity:"rare",emoji:"🗡️",mood:"Задумчивый"},
{id:"kafka",name:"Кафка",rarity:"epic",emoji:"🎻",mood:"Невозмутимая"},
{id:"topaz",name:"Топаз",rarity:"common",emoji:"✨",mood:"Бодрая"},
{id:"acheron",name:"Ахерон",rarity:"legendary",emoji:"🌌",mood:"Задумчивая"},
{id:"ratio",name:"Доктор Рацио",rarity:"common",emoji:"📚",mood:"Серьёзный"},
{id:"sunday",name:"Воскресенье",rarity:"rare",emoji:"☁️",mood:"Умиротворённый"},
{id:"robin",name:"Зарянка",rarity:"uncommon",emoji:"🎤",mood:"Весёлая"},
{id:"mydei",name:"Мидей",rarity:"uncommon",emoji:"👑",mood:"Гордый"},
{id:"yaoguang",name:"Яо Гуан",rarity:"common",emoji:"🌸",mood:"Хитрая"},
{id:"phainon",name:"Фаенон",rarity:"epic",emoji:"🔥",mood:"Воодушевлённый"},
{id:"march",name:"Март 7",rarity:"common",emoji:"📷",mood:"Радостная"},
{id:"cipher",name:"Цифер",rarity:"common",emoji:"🪙",mood:"Озорная"},
{id:"stelle",name:"Стелла",rarity:"uncommon",emoji:"⭐",mood:"Сонная"},
{id:"caelus",name:"Келус",rarity:"uncommon",emoji:"🌙",mood:"Любопытный"}
];
const rarities={
common:{label:"Обычное",price:100,egg:"🥚"},
uncommon:{label:"Необычное",price:250,egg:"🍃"},
rare:{label:"Редкое",price:500,egg:"💜"},
epic:{label:"Эпическое",price:1000,egg:"🌷"},
legendary:{label:"Легендарное",price:2500,egg:"🌟"}
};
const pairScripts={
"aventurine|ratio":[["Доктор Рацио","Ты снова переставил мои вещи?"],["Авантюрин","Я бы назвал это небольшим улучшением обстановки."],["Доктор Рацио","Верни всё на место."],["Авантюрин","Как скажешь. Но признавайся, стало красивее."]],
"caelus|stelle":[["Стелла","Ты опять забрал мою подушку?"],["Келус","Она сама оказалась у меня."],["Стелла","Удивительное совпадение."],["Келус","Я тоже так думаю."]],
"robin|sunday":[["Зарянка","Хочешь послушать новую мелодию?"],["Воскресенье","С удовольствием. Здесь очень спокойно."],["Зарянка","Тогда устраивайся поудобнее."],["Воскресенье","Я уже приготовил чай."]],
"blade|kafka":[["Кафка","Ты опять выбрал самое тёмное место?"],["Блейд","Там тихо."],["Кафка","Мог бы хотя бы поздороваться."],["Блейд","...Здравствуй."]]
};
let state;
function fresh(){return {coins:300,eggs:[],owned:[],rooms:{},meet:[],lastDaily:""}}
function load(){try{const x=JSON.parse(localStorage.getItem(KEY)||"null");state=x&&typeof x==="object"?Object.assign(fresh(),x):fresh()}catch(e){state=fresh()}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function getPet(id){return pets.find(p=>p.id===id)}
function ownedPet(id){return state.owned.find(p=>p.uid===id)}
function coin(n){return Number(n||0).toLocaleString("ru-RU")}
function tag(r){return '<span class="nk-rarity nk-'+r+'">'+rarities[r].label+'</span>'}
function open(){const panel=document.getElementById("panel"),dock=document.querySelector(".dock");if(dock)dock.style.display="none";panel.style.display="block";render("home")}
function render(tab){
const c=document.getElementById("panelContent");if(!c)return;
let h='<div class="nk-shell"><header class="nk-head"><div><div class="nk-kicker">ТВОЙ МАЛЕНЬКИЙ МИР</div><h2>NEKOMI <span>♡</span></h2></div><div class="nk-wallet">⭐ '+coin(state.coins)+'</div></header><nav class="nk-tabs">';
[["home","Домой"],["collection","Коллекция"],["shop","Яйца"],["meet","Meet Room"]].forEach(t=>h+='<button class="'+(tab===t[0]?"active":"")+'" onclick="nekomiTab(\''+t[0]+'\')">'+t[1]+'</button>');
h+='</nav>';
if(tab==="home")h+=homeView();
if(tab==="collection")h+=collectionView();
if(tab==="shop")h+=shopView();
if(tab==="meet")h+=meetView();
h+='<div class="nk-foot">У каждого питомца своя комнатка. Встречи — только по твоему приглашению ♡</div></div>';
c.innerHTML=h;
}
function homeView(){
let rooms="";
state.owned.forEach(p=>{const d=getPet(p.petId);rooms+='<button class="nk-pet-row" onclick="nekomiRoom(\''+p.uid+'\')"><span class="nk-face">'+d.emoji+'</span><span class="nk-grow"><b>'+esc(d.name)+'</b><small>'+esc(p.mood||d.mood)+' · своя комнатка</small></span><span>›</span></button>'});
if(!rooms)rooms='<div class="nk-empty"><div class="nk-big-emoji">🥚</div><b>Здесь пока тихо</b><p>Купи первое яйцо и познакомься со своим питомцем!</p><button class="nk-primary" onclick="nekomiTab(\'shop\')">Посмотреть яйца</button></div>';
return '<section class="nk-hero"><div class="nk-kicker">WELCOME TO</div><h3>Твой уютный уголок</h3><p>Здесь каждый питомец живёт в собственной комнате, отдыхает, играет и ждёт твоего внимания.</p><div class="nk-stats"><span>🐾 '+state.owned.length+' питомцев</span><span>🥚 '+state.eggs.length+' яиц</span></div></section><div class="nk-section-title"><b>Мои комнатки</b><span>'+state.owned.length+'/16+</span></div><div class="nk-list">'+rooms+'</div><section class="nk-task"><div><b>Ежедневное поручение</b><p>Забери звёздочки на новые яйца.</p></div><button class="nk-secondary" onclick="nekomiDaily()">+50 ⭐</button></section>';
}
function collectionView(){
let cards="";pets.forEach(p=>{const n=state.owned.filter(o=>o.petId===p.id).length;cards+='<div class="nk-card '+(n?"":"locked")+'"><div class="nk-card-art">'+(n?p.emoji:"?")+'</div><b>'+(n?esc(p.name):"Неизвестный питомец")+'</b>'+tag(p.rarity)+'<small>'+(n?"В коллекции: "+n:"Пока не найден")+'</small></div>'});
const found=new Set(state.owned.map(o=>o.petId)).size;
return '<div class="nk-section-title"><b>Альбом питомцев</b><span>'+found+'/16 открыто</span></div><div class="nk-collection">'+cards+'</div>';
}
function shopView(){
let cards="";Object.keys(rarities).forEach(r=>{const v=rarities[r];cards+='<div class="nk-egg-card"><div class="nk-egg-art nk-egg-'+r+'">'+v.egg+'</div><div class="nk-grow"><b>'+v.label+' яйцо</b><small>Питомец случайный, редкость гарантирована</small><strong>⭐ '+coin(v.price)+'</strong></div><button class="nk-buy" onclick="nekomiBuy(\''+r+'\')">Купить</button></div>'});
let inv="";state.eggs.forEach(e=>{inv+='<div class="nk-inventory-row"><span class="nk-egg-mini">'+rarities[e.rarity].egg+'</span><span class="nk-grow"><b>'+rarities[e.rarity].label+' яйцо</b><small>Готово к вылуплению</small></span><button class="nk-primary" onclick="nekomiHatch(\''+e.uid+'\')">Вылупить</button></div>'});
if(!inv)inv='<p class="nk-muted">Пока нет яиц. Выбери одно в магазине ♡</p>';
return '<div class="nk-section-title"><b>Магазин яиц</b><span>Только Starry ⭐</span></div><div class="nk-egg-list">'+cards+'</div><div class="nk-section-title"><b>Мои яйца</b><span>'+state.eggs.length+'</span></div><div class="nk-inventory">'+inv+'</div>';
}
function meetView(){
let options="";state.owned.forEach(p=>{const d=getPet(p.petId);options+='<label class="nk-choice"><input type="checkbox" value="'+p.uid+'" '+(state.meet.includes(p.uid)?"checked":"")+' onchange="nekomiSelectMeet(\''+p.uid+'\',this.checked)"><span>'+d.emoji+' '+esc(d.name)+'</span></label>'});
let body=options?'<div class="nk-choices">'+options+'</div><button class="nk-primary nk-wide" onclick="nekomiStartMeet()">Позвать в общую комнату</button>':'<div class="nk-empty"><div class="nk-big-emoji">🐾</div><b>Пока некому встретиться</b><p>Сначала вылупи хотя бы двух питомцев.</p><button class="nk-secondary" onclick="nekomiTab(\'shop\')">В магазин яиц</button></div>';
return '<section class="nk-hero nk-meet-hero"><div class="nk-kicker">MEET ROOM</div><h3>Комната встреч</h3><p>Приглашай любых питомцев — даже тех, кто ещё не знаком. У каждого остаётся собственная комнатка, а сюда они приходят только по твоему желанию.</p></section><div class="nk-section-title"><b>Кого пригласим?</b><span>'+state.meet.length+' выбрано</span></div>'+body+'<div id="nk-meet-scene"></div>';
}
function nekomiTab(t){render(t)}
function nekomiDaily(){const today=new Date().toISOString().slice(0,10);if(state.lastDaily===today){alert("Ты уже забрала сегодняшнюю награду ♡");return}state.lastDaily=today;state.coins+=50;save();render("home")}
function nekomiBuy(r){const price=rarities[r].price;if(state.coins<price){alert("Пока не хватает Starry. Выполни ежедневное поручение и возвращайся ♡");return}state.coins-=price;state.eggs.push({uid:"egg-"+Date.now()+"-"+Math.random().toString(36).slice(2,6),rarity:r});save();render("shop")}
function nekomiHatch(uid){
const egg=state.eggs.find(e=>e.uid===uid);if(!egg)return;
const list=pets.filter(p=>p.rarity===egg.rarity),chosen=list[Math.floor(Math.random()*list.length)];
const pet={uid:"pet-"+Date.now()+"-"+Math.random().toString(36).slice(2,6),petId:chosen.id,mood:chosen.mood,level:1,roomName:"Моя комнатка",bond:0};
state.owned.push(pet);state.eggs=state.eggs.filter(e=>e.uid!==uid);save();
document.getElementById("panelContent").innerHTML='<div class="nk-shell nk-hatch"><div class="nk-kicker">ТВОЁ ЯЙЦО ВЫЛУПИЛОСЬ</div><div class="nk-hatch-egg">'+rarities[egg.rarity].egg+'</div><div class="nk-hatch-pet">'+chosen.emoji+'</div><h2>'+esc(chosen.name)+'</h2>'+tag(chosen.rarity)+'<p>Добро пожаловать домой! У тебя теперь есть новый маленький друг ♡</p><button class="nk-primary nk-wide" onclick="nekomiRoom(\''+pet.uid+'\')">Познакомиться</button><button class="nk-secondary nk-wide" onclick="nekomiTab(\'collection\')">В альбом</button></div>';
}
function nekomiRoom(uid){
const p=ownedPet(uid);if(!p)return;const d=getPet(p.petId),room=state.rooms[uid]||{};
document.getElementById("panelContent").innerHTML='<div class="nk-shell"><button class="nk-back" onclick="nekomiTab(\'home\')">← Все комнатки</button><section class="nk-room-scene"><div class="nk-room-window">☾ ✦</div><div class="nk-room-pet">'+d.emoji+'</div><div class="nk-room-caption">'+esc(d.name)+' '+tag(d.rarity)+'</div><div class="nk-room-floor">♡ уютная комнатка ♡</div></section><h2 class="nk-room-title">'+esc(p.roomName||"Моя комнатка")+'</h2><p class="nk-muted">'+esc(p.mood||d.mood)+' · уровень '+(p.level||1)+' · привязанность '+(p.bond||0)+'</p><div class="nk-actions"><button onclick="nekomiCare(\''+uid+'\',\'pet\')">♡ Погладить</button><button onclick="nekomiCare(\''+uid+'\',\'play\')">✧ Поиграть</button><button onclick="nekomiRenameRoom(\''+uid+'\')">✎ Назвать комнату</button></div><div class="nk-task"><div><b>Настроение</b><p>'+(room.note||"Питомец спокойно отдыхает в своей комнате.")+'</p></div></div><button class="nk-secondary nk-wide" onclick="nekomiInvite(\''+uid+'\')">Пригласить в Meet Room</button></div>';
}
function nekomiCare(uid,action){const p=ownedPet(uid);if(!p)return;p.bond=(p.bond||0)+1;p.mood=action==="pet"?"Довольный":"Игривый";const room=state.rooms[uid]||{};room.note=action==="pet"?"Кажется, ему очень понравилось внимание.":"Вы отлично провели время вместе!";state.rooms[uid]=room;save();nekomiRoom(uid)}
function nekomiRenameRoom(uid){const p=ownedPet(uid);if(!p)return;const v=prompt("Как назовём комнатку?",p.roomName||"Моя комнатка");if(v&&v.trim()){p.roomName=v.trim().slice(0,30);save();nekomiRoom(uid)}}
function nekomiInvite(uid){state.meet=[uid];save();render("meet")}
function nekomiSelectMeet(uid,on){if(on&&!state.meet.includes(uid))state.meet.push(uid);if(!on)state.meet=state.meet.filter(x=>x!==uid);save()}
function nekomiStartMeet(){
const selected=state.meet.map(ownedPet).filter(Boolean);if(selected.length<2){alert("Для встречи выбери хотя бы двух питомцев ♡");return}
const names=selected.map(p=>getPet(p.petId)),ids=names.map(p=>p.id).sort(),key=ids.slice(0,2).join("|");
let lines=pairScripts[key];
if(!lines){const a=names[0].name,b=names[1].name;lines=[[a,"Привет… Мы раньше не встречались?"],[b,"Кажется, нет. Здесь довольно уютно."],[a,"Может, немного познакомимся?"],[b,"Давай. Чем ты обычно любишь заниматься?"]]}
let dialogue="";lines.forEach((l,i)=>dialogue+='<div class="nk-line '+(i%2?"right":"")+'"><b>'+esc(l[0])+'</b><p>'+esc(l[1])+'</p></div>');
if(selected.length>2)dialogue+='<div class="nk-line"><b>'+esc(names[2].name)+'</b><p>Можно и мне к вам присоединиться?</p></div>';
const scene=document.getElementById("nk-meet-scene");if(scene)scene.innerHTML='<section class="nk-dialogue"><div class="nk-section-title"><b>Первая встреча ♡</b><span>'+selected.length+' питомца</span></div><div class="nk-meet-stage">'+names.map(p=>'<span>'+p.emoji+'</span>').join("")+'</div>'+dialogue+'<p class="nk-muted">Это авторские игровые реплики, написанные по мотивам характеров персонажей.</p><button class="nk-secondary nk-wide" onclick="nekomiTab(\'meet\')">Изменить компанию</button></section>';
}
window.nekomiTab=nekomiTab;window.nekomiBuy=nekomiBuy;window.nekomiHatch=nekomiHatch;window.nekomiRoom=nekomiRoom;window.nekomiCare=nekomiCare;window.nekomiRenameRoom=nekomiRenameRoom;window.nekomiInvite=nekomiInvite;window.nekomiSelectMeet=nekomiSelectMeet;window.nekomiStartMeet=nekomiStartMeet;window.nekomiDaily=nekomiDaily;
load();
const originalOpen=window.openApp;
window.openApp=function(name){if(name==="nekomi"){open();return}if(typeof originalOpen==="function")return originalOpen(name)};
})();
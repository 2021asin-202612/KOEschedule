'use strict';
const $=id=>document.getElementById(id), days=['日','月','火','水','木','金','土'], allDays=[0,1,2,3,4,5,6];
const key='koe-schedule-v1';
let storageOK=true, data;
try{data=JSON.parse(localStorage.getItem(key)||'null')}catch{storageOK=false}
if(!data||!Array.isArray(data.items))data={items:[],records:{},date:''};
let items=data.items, records=data.records||{}, recordDate=data.date||'', tab='today', editId=null, selectedDays=[...allDays], enabled=false, wakeWanted=false, wakeLock=null, toastTimer, lastCheck=Date.now(), lastRenderMinute='', speaking=[], processing=false;
const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const hhmm=d=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sortItems=a=>[...a].sort((x,y)=>x.time.localeCompare(y.time));
const today=d=>sortItems(items.filter(x=>x.days.includes(d.getDay())));
const getRec=x=>records[x.id]||{};
function save(){try{localStorage.setItem(key,JSON.stringify({items,records,date:recordDate}));storageOK=true}catch{storageOK=false;toast('設定を保存できません。ブラウザの保存設定をご確認ください。')}}
function dayReset(d){let k=dateKey(d);if(k!==recordDate){recordDate=k;records={};save();return true}return false}
function toast(msg){clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,4200)}
function dayText(d){return d.length===7?'毎日':d.join(',')==='1,2,3,4,5'?'平日':d.join(',')==='0,6'?'土日':d.map(i=>days[i]).join('・')+'曜日'}
function speak(text){
  if(!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window)){toast('このブラウザは音声読み上げに対応していません。');return}
  const u=new SpeechSynthesisUtterance(text);u.lang='ja-JP';u.rate=.95;
  const voice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase().startsWith('ja'));if(voice)u.voice=voice;
  speaking.push(u);u.onend=()=>{speaking=speaking.filter(v=>v!==u)};
  u.onerror=()=>{speaking=speaking.filter(v=>v!==u);toast('音声を再生できませんでした。音量や端末の音声設定を確認してください。')};
  try{speechSynthesis.speak(u)}catch{toast('音声を再生できませんでした。')}
}
function enableAudio(){enabled=true;$('enable').textContent='♪ 音声有効';speak('音声通知の準備ができました。');}
$('enable').onclick=enableAudio;
function play(text){if(!text.trim()){toast('メッセージを入力してください。');return}enabled=true;$('enable').textContent='♪ 音声有効';speak(text)}
function status(x,d){const r=getRec(x);if(!x.enabled)return ['停止中','off'];if(!x.days.includes(d.getDay()))return ['別の曜日','off'];if(r.done)return ['完了',''];if(r.fired)return ['未完了','due'];if(x.time<hhmm(d))return ['時刻経過','off'];return ['予定','']}
function next(d){let best=null;for(let offset=0;offset<8;offset++){const q=new Date(d.getFullYear(),d.getMonth(),d.getDate()+offset);
  for(const x of today(q)){if(!x.enabled)continue;const r=getRec(x);if(!offset&&(r.done||r.fired||x.time<=hhmm(d)))continue;best={x,offset,date:q};break}if(best)break}return best}
function render(){const d=new Date();dayReset(d);const list=tab==='today'?today(d):sortItems(items);
 $('heading').textContent=tab==='today'?'今日のスケジュール':'すべての予定';
 $('count').textContent=tab==='today'?list.filter(x=>getRec(x).done).length+' / '+list.length+' 完了':list.length+' 件';
 $('todayTab').classList.toggle('active',tab==='today');$('allTab').classList.toggle('active',tab==='all');$('todayTab').setAttribute('aria-selected',tab==='today');$('allTab').setAttribute('aria-selected',tab==='all');
 $('list').innerHTML=list.length?list.map(x=>{
 let [s,c]=status(x,d),r=getRec(x),isToday=x.days.includes(d.getDay()),id=esc(x.id);
 return '<article class="item '+(r.done?'done':'')+'"><div><div class="time">'+esc(x.time)+'</div><span class="status '+c+'">'+s+'</span></div><div><div class="row"><h3 class="flex1">'+esc(x.title)+'</h3><button class="switch '+(x.enabled?'on':'')+'" role="switch" aria-checked="'+x.enabled+'" aria-label="'+esc(x.title)+'の通知" data-action="toggle" data-id="'+id+'"></button></div><p>'+esc(x.message)+'</p><div class="info">'+esc(dayText(x.days))+' · '+(x.repeat?x.repeat+'分ごとに再通知':'自動再通知なし')+'</div><div class="actions"><button class="outline" data-action="play" data-id="'+id+'">♪ 試聴</button><button class="outline" data-action="edit" data-id="'+id+'">編集</button>'+(isToday&&x.enabled&&!r.done?'<button class="secondary" data-action="done" data-id="'+id+'">完了</button>':'')+(isToday&&r.done?'<button class="outline" data-action="undo" data-id="'+id+'">完了を戻す</button>':'')+(isToday&&x.enabled&&r.fired&&!r.done?'<button class="outline" data-action="snooze" data-id="'+id+'">再通知</button>':'')+'</div></div></article>'
 }).join(''):'<div class="empty"><h3>'+ (tab==='today'?'今日の予定はありません':'まだ予定がありません')+'</h3><p>時刻と声のメッセージを設定しましょう。</p><button class="primary" data-action="add">＋ 予定を追加</button></div>';
 const alerts=today(d).filter(x=>x.enabled&&getRec(x).fired&&!getRec(x).done);
 $('alerts').hidden=!alerts.length;
 $('alertList').innerHTML=alerts.map(x=>'<article><strong>'+esc(x.title)+'</strong><p>'+esc(x.message)+'</p><div class="actions"><button class="primary" data-action="done" data-id="'+esc(x.id)+'">完了</button><button class="outline" data-action="snooze" data-id="'+esc(x.id)+'">あと'+(x.repeat||5)+'分で再通知</button></div></article>').join('');
 const n=next(d);$('nextTime').textContent=n?n.x.time:'―';$('nextTitle').textContent=n?((n.offset===0?'':n.offset===1?'明日・':days[n.date.getDay()]+'曜・')+n.x.title):'予定なし';
}
function fire(x,now){records[x.id]={fired:true,done:false,next:x.repeat?now+x.repeat*60000:null};if(enabled)speak(x.message);else toast('予定の時間です。音声を有効化してください。');}
function tick(){const d=new Date(),now=d.getTime();let changed=dayReset(d);
 $('clock').textContent=hhmm(d);$('date').textContent=d.toLocaleDateString('ja-JP',{month:'long',day:'numeric',weekday:'long'});
 if(document.visibilityState==='visible'){
 for(const x of today(d)){if(!x.enabled)continue;const r=getRec(x);if(r.done)continue;
 const [h,m]=x.time.split(':').map(Number);const due=new Date(d.getFullYear(),d.getMonth(),d.getDate(),h,m).getTime();
 if(!r.fired&&now>=due&&(now-due<60000||(lastCheck<due&&now-lastCheck<90000))){fire(x,now);changed=true}
 else if(r.fired&&r.next&&now>=r.next){fire(x,now);changed=true}
 }
 }
 lastCheck=now;const minute=recordDate+hhmm(d);if(changed){save();render()}else if(minute!==lastRenderMinute)render();lastRenderMinute=minute;
}
function handle(e){const b=e.target.closest('button[data-action]');if(!b)return;const action=b.dataset.action,x=items.find(i=>i.id===b.dataset.id);if(action==='add'){openEditor();return}if(!x)return;dayReset(new Date());
 let r=getRec(x);switch(action){case 'edit':openEditor(x);return;case 'play':play(x.message);return;case 'toggle':x.enabled=!x.enabled;if(!x.enabled&&records[x.id])records[x.id].next=null;else if(x.enabled&&r.fired&&!r.done&&x.repeat)r.next=Date.now()+x.repeat*60000;break;case 'done':records[x.id]={...r,done:true,next:null};toast('完了しました');break;case 'undo':delete records[x.id];break;case 'snooze':records[x.id]={...r,fired:true,done:false,next:Date.now()+(x.repeat||5)*60000};toast((x.repeat||5)+'分後に再通知します');break;default:return}
 save();render();
}
$('list').addEventListener('click',handle);$('alertList').addEventListener('click',handle);
$('todayTab').onclick=()=>{tab='today';render()};$('allTab').onclick=()=>{tab='all';render()};$('add').onclick=()=>openEditor();
function drawDays(){$('days').innerHTML=[1,2,3,4,5,6,0].map(i=>'<button type="button" class="day '+(selectedDays.includes(i)?'active':'')+'" aria-pressed="'+selectedDays.includes(i)+'" data-day="'+i+'">'+days[i]+'</button>').join('')}
$('days').onclick=e=>{const b=e.target.closest('[data-day]');if(!b)return;let i=Number(b.dataset.day);selectedDays=selectedDays.includes(i)?selectedDays.filter(x=>x!==i):[...selectedDays,i].sort();drawDays()};
$('everyday').onclick=()=>{selectedDays=[...allDays];drawDays()};$('weekdays').onclick=()=>{selectedDays=[1,2,3,4,5];drawDays()};$('weekends').onclick=()=>{selectedDays=[0,6];drawDays()};
function openEditor(x){editId=x?.id||null;$('dialogTitle').textContent=x?'予定を編集':'予定を追加';$('time').value=x?.time||hhmm(new Date(Date.now()+60000));$('title').value=x?.title||'';$('message').value=x?.message||'';$('repeat').value=String(x?.repeat??5);selectedDays=x?[...x.days]:[...allDays];drawDays();$('delete').hidden=!x;$('editor').showModal()}
for(const id of ['close','cancel'])$(id).onclick=()=>$('editor').close();
$('preview').onclick=()=>play($('message').value);
$('delete').onclick=()=>{if(!editId)return;if(!confirm('この予定を削除しますか？'))return;items=items.filter(x=>x.id!==editId);delete records[editId];save();$('editor').close();render();toast('予定を削除しました')};
$('form').onsubmit=e=>{e.preventDefault();const title=$('title').value.trim(),message=$('message').value.trim(),time=$('time').value;if(!title||!message){toast('予定名とメッセージを入力してください。');return}if(!selectedDays.length){toast('曜日を1つ以上選択してください。');return}if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)){toast('通知時刻を入力してください。');return}
const old=items.find(x=>x.id===editId),id=editId||((globalThis.crypto?.randomUUID?.())||Date.now()+'-'+Math.random());const x={id,title,message,time,days:[...selectedDays],repeat:Number($('repeat').value),enabled:old?.enabled??true};
if(old){items=items.map(i=>i.id===id?x:i);if(old.time!==time||old.days.join()!==x.days.join())delete records[id];else if(records[id]?.fired&&!records[id].done)records[id].next=x.repeat?Date.now()+x.repeat*60000:null;}else items.push(x);
save();$('editor').close();render();if(storageOK)toast('予定を保存しました')};
async function keepAwake(){if(!('wakeLock' in navigator)){toast('このブラウザではスリープ抑制を利用できません。');return}try{wakeLock=await navigator.wakeLock.request('screen');$('keep').textContent='スリープ抑制を解除';$('wakeStatus').textContent='有効';wakeLock.addEventListener('release',()=>{$('wakeStatus').textContent='解除中';wakeLock=null})}catch{$('wakeStatus').textContent='利用できません';toast('スリープ抑制を有効にできませんでした。')}}
$('keep').onclick=async()=>{if(wakeWanted){wakeWanted=false;if(wakeLock)await wakeLock.release();$('keep').textContent='画面のスリープを抑制する';$('wakeStatus').textContent='';}else{wakeWanted=true;await keepAwake();if(!wakeLock)wakeWanted=false}};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(wakeWanted&&!wakeLock)keepAwake();tick()}});
dayReset(new Date());render();tick();setInterval(tick,1000);

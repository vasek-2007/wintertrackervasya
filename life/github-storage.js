import {readCalendar, readFinance, readersPath} from './calendar-device.js';

const host = 'vasek-2007.github.io';
const query = new URLSearchParams(location.search);
export const githubMode = location.hostname === host ||
  (query.get('storage') === 'github' && (location.protocol === 'https:' || ['localhost','127.0.0.1'].includes(location.hostname)));

const base = 'https://api.github.com/repos/vasek-2007/wintertrackervasya/contents/';
const branch = 'vdvasina-life';
const key = 'vdvasina-life.github-key';
const noLegacy = 'vdvasina-life.no-legacy-key';
const paths = {life:'data/life.json', days:'data/days.json', study:'data/study.json'};
let pendingKey;

export function currentKey() {
  if (pendingKey !== undefined) return pendingKey;
  try {
    return localStorage.getItem(key) || (location.hostname===host && !localStorage.getItem(noLegacy) ? localStorage.getItem('gh-tok') : '') || '';
  } catch {
    return '';
  }
}

export function forgetKey() {
  localStorage.removeItem(key);
  localStorage.setItem(noLegacy,'1');
}

export async function connectKey(value) {
  const credential = value.trim();
  if (!credential) throw new Error('Введи ключ GitHub.');
  pendingKey = credential;
  try {
    const data = await load();
    localStorage.setItem(key,credential);
    return data;
  } finally {
    pendingKey = undefined;
  }
}

function githubError(status) {
  const copy = {
    401:'Ключ GitHub недействителен или истёк.',
    403:'GitHub ограничил доступ. Проверь доступ к репозиторию и разрешение Contents: Read and write.',
    404:'Файл ветки недоступен. Проверь доступ ключа к wintertrackervasya.',
    409:'В GitHub уже есть изменения. Скачай черновик и обнови экран.',
    422:'GitHub отклонил запись. Текущая версия в репозитории сохранена.',
    429:'GitHub ограничил частоту запросов. Попробуй позже.',
  };
  return Object.assign(new Error(copy[status] || 'GitHub не ответил на запрос.'), {status});
}

async function request(path, {body, raw}={}) {
  const token = currentKey();
  if (!token) throw Object.assign(new Error('Подключи ключ GitHub для записи.'), {status:401});
  const headers = {Authorization:'Bearer '+token, Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json'};
  if (body) headers['Content-Type']='application/json';
  const address = base + path.split('/').map(encodeURIComponent).join('/') + (body?'':'?ref='+encodeURIComponent(branch));
  const result = await fetch(address,{
    method:body?'PUT':'GET', headers, body:body?JSON.stringify(body):undefined,
    cache:'no-store', redirect:'error', referrerPolicy:'no-referrer',
  });
  if (!result.ok) throw githubError(result.status);
  return raw?result:result.json();
}

function toBase64(bytes) {
  const chunks = [];
  for (let i=0;i<bytes.length;i+=0x4000) chunks.push(String.fromCharCode(...bytes.subarray(i,i+0x4000)));
  return btoa(chunks.join(''));
}

async function readFile(path) {
  const entry = await request(path);
  const bytes = entry.content ? Uint8Array.from(atob(entry.content.replace(/\s+/g,'')), ch=>ch.charCodeAt(0)) :
    new Uint8Array(await (await request(path,{raw:true})).arrayBuffer());
  return {rev:entry.sha,data:JSON.parse(new TextDecoder().decode(bytes))};
}

export async function write(name, snapshot) {
  if (!Object.hasOwn(paths,name) || !/^[0-9a-f]{40}$/i.test(snapshot.rev)) throw new Error('Обнови данные перед записью.');
  const content = toBase64(new TextEncoder().encode(JSON.stringify(snapshot.data,null,2)+'\n'));
  const result = await request(paths[name], {body:{message:'vdvasina life: обновить '+name,
    branch,sha:snapshot.rev,content}});
  return {rev:result.content.sha,data:snapshot.data};
}

export async function changeCalendarReader(edit) {
  let record;
  try {
    record = await readFile(readersPath);
  } catch (error) {
    if (error.status!==404) throw error;
    record = {data:{readers:[]}};
  }
  if (!Array.isArray(record.data.readers)) throw new Error('Список устройств календаря повреждён.');
  const readers = edit(record.data.readers);
  if (readers.length>8) throw new Error('Подключено восемь устройств. Отключи одно из них.');
  if (JSON.stringify(readers)===JSON.stringify(record.data.readers)) return;
  await request(readersPath,{body:{message:'vdvasina life: обновить устройства календаря',branch,
    ...(record.rev?{sha:record.rev}:{}),
    content:toBase64(new TextEncoder().encode(JSON.stringify({readers},null,2)+'\n'))}});
}

export async function uploadImage(file) {
  if (!file || file.size===0 || file.size>4*1024*1024) throw new Error('Выбери изображение размером до 4 МБ.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const png = bytes[0]===137 && bytes[1]===80 && bytes[2]===78 && bytes[3]===71;
  const jpeg = bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
  const webp = String.fromCharCode(...bytes.slice(0,4))==='RIFF' && String.fromCharCode(...bytes.slice(8,12))==='WEBP';
  if (!png && !jpeg && !webp) throw new Error('Выбери PNG, JPEG или WebP.');
  const attachment = crypto.randomUUID()+'.'+(png?'png':jpeg?'jpg':'webp');
  await request('inbox/files/'+attachment,{body:{message:'vdvasina life: сохранить скриншот',branch,content:toBase64(bytes)}});
  return attachment;
}

export async function openImage(name) {
  if (!/^[\w-]+\.(png|jpe?g|webp)$/i.test(name)) throw new Error('Скриншот недоступен.');
  const response = await request('inbox/files/'+name,{raw:true});
  const type = name.endsWith('.png')?'image/png':name.endsWith('.webp')?'image/webp':'image/jpeg';
  return new Blob([await response.arrayBuffer()],{type});
}

const shift = (date, days) => {
  const value = new Date(date+'T12:00Z');
  value.setUTCDate(value.getUTCDate()+days);
  return value.toISOString().slice(0,10);
};

function dashboard({life,days,study}, calendar) {
  const config = life.settings;
  const timezone = config.timezone||'Europe/Moscow';
  const today = new Intl.DateTimeFormat('sv-SE',{timeZone:timezone,dateStyle:'short'}).format(new Date());
  const resting = day => config.rest_dates?.includes(day) || (
    (!config.vacation_start||config.vacation_start<=day) && (config.vacation_end||config.vacation||'')>=day);
  const lessons = study.lessons||[];
  const activeTests = (study.events||[]).filter(event=>!event.done);
  const health = days.days;
  const compare = (a,b) => a.localeCompare(b);
  function plan(day, assigned = new Set()) {
    const lessonCount = lessons.filter(l=>l.date===day).length;
    const calendarEvents=calendar.events.filter(e=>e.days.includes(day)&&!e.free);
    const busy=calendarEvents.reduce((total,e)=>total+e.minutes,0);
    const significant = resting(day)||activeTests.some(e=>e.date===day)||health[day]?.workouts?.length||
      calendarEvents.some(e=>e.important);
    const lowEnergy = (health[day]?.energy||3)<=2 || (health[day]?.mood||3)<=2;
    const count = significant?1:lowEnergy?2:3;
    let budget = Math.max(10,(significant?25:lowEnergy?35:90)-30*lessonCount-Math.floor(busy/3));
    const candidates = life.tasks.filter(t=>!assigned.has(t.id)&&!t.done&&!['cancelled','delegated','done','archived'].includes(t.status)
      && ![t.start,t.date,t.snooze].some(date=>date&&date>day)
      && (!t.deadline||t.deadline<=shift(day,Number(t.lead??3))));
    candidates.sort((a,b)=>compare(a.deadline||a.date||'z',b.deadline||b.date||'z') ||
      Number(b.priority??1)-Number(a.priority??1) || compare(a.last_suggested||'',b.last_suggested||'') ||
      Number(a.minutes||15)-Number(b.minutes||15));
    const result = [];
    for (const task of candidates) {
      if (result.length>=count) break;
      const minutes=Number(task.minutes)||15;
      if (minutes>budget) continue;
      result.push(task);
      budget-=minutes;
      assigned.add(task.id);
    }
    return result;
  }
  const assigned = new Set();
  const remaining = 7-(new Date(today+'T12:00Z').getUTCDay()+6)%7;
  const week = Array.from({length:remaining},(_,index)=>{
    const date=shift(today,index);
    return {date,tasks:plan(date,assigned)};
  });
  const reports = [1,7,Number(today.slice(8))].map(length=>{
    const from = shift(today,1-length);
    const inWindow = day => day>=from && day<=today;
    const rows = Object.entries(health).filter(([date])=>inWindow(date)).map(([,value])=>value);
    const averages = {};
    for (const key of ['sleepH','mood','energy','steps','kcal']) {
      const found = rows.map(r=>r[key]).filter(Number.isFinite);
      if (found.length) averages[key]={value:Math.round(10*found.reduce((a,b)=>a+b)/found.length)/10,days:found.length};
    }
    const l = lessons.filter(lesson=>inWindow(lesson.date));
    return {averages,lessons:l.length,attended:l.filter(x=>x.status==='went').length,
      review:life.tasks.filter(task=>!task.done&&!['cancelled','archived'].includes(task.status)&&task.deferrals>=3).map(task=>task.title),
      completions:life.tasks.flatMap(t=>t.completions||[t.completed_on]).filter(inWindow).length,
      vitamins:rows.filter(r=>r.vitamins===true).length,workouts:rows.reduce((n,r)=>n+(r.workouts||[]).length,0)};
  });
  return {date:today,tasks:week[0].tasks,week,reports,lessons:lessons.filter(l=>l.date===today),
    tests:activeTests.filter(e=>e.date===today)};
}

export async function load() {
  const entries = await Promise.all(Object.entries(paths).map(async ([name,path])=>[name,await readFile(path)]));
  const docs = Object.fromEntries(entries);
  if (!Array.isArray(docs.life.data.tasks)||!Array.isArray(docs.life.data.goals)||!Array.isArray(docs.life.data.notes)||
      !docs.life.data.settings||!docs.days.data.days||!Array.isArray(docs.study.data.subjects)) {
    throw new Error('Формат данных GitHub изменился.');
  }
  const payload = Object.fromEntries(entries.map(([name,record])=>[name,record.data]));
  const [calendar,finance]=await Promise.all([readCalendar(readFile),readFinance(readFile)]);
  return {docs, dashboard:dashboard(payload,calendar), github:true,
    calendar,finance};
}

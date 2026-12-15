import {connectReader, disconnectReader} from './calendar-device.js';
import * as github from './github-storage.js';
import {mountWinter, mountStudy} from './trackers.js';

const $ = id => document.getElementById(id);
const view = $('view');
const dialog = $('dialog');
const telegram = window.Telegram?.WebApp;
telegram?.ready();
const navigation = ['Сегодня', 'Задачи', '+', 'Цели', 'Ещё'];
const areas = ['Личный бренд', 'Хореография', 'Финансы', 'Работа', 'Университет и IT', 'Здоровье', 'Личное', 'Путешествия'];
const noteKinds = {inbox:'Входящие', idea:'Идея', note:'Заметка', assistant:'Поручение', tracker:'Для трекера', task:'Задача', goal:'Цель', content:'Публикация'};
const measurements = {weight:'Вес, кг', steps:'Шаги', kcal:'Питание, ккал', p:'Белки, г', f:'Жиры, г', c:'Углеводы, г', sleepH:'Сон, ч', mood:'Настроение, 1–5', energy:'Энергия, 1–5'};
let page = 'Сегодня';
let app;
let access = '';
let trackerTab = 'winter';
let period = 'day';
let selectedHealthDate = '';
let pending = Promise.resolve();
let writing = 0;
const drafts = {};
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const attrs = values => Object.entries(values).filter(([,v])=>v!==undefined).map(([k,v])=>' '+k+'="'+esc(v)+'"').join('');
const button = (label, action, id, type = '') => '<button type="button"'+attrs({'data-action':action,'data-id':id,class:type})+'>'+esc(label)+'</button>';
const jump = name => '<button type="button" data-page="'+esc(name)+'">'+esc(name)+'</button>';
const empty = text => '<p class="empty">'+esc(text)+'</p>';
const card = (title, body, className = '') => '<section class="card '+className+'"><h2>'+esc(title)+'</h2>'+body+'</section>';
const field = (label, name, value = '', type = 'text', attributes = {}) =>
  '<label>'+esc(label)+'<input'+attrs({name,value,type,...attributes})+'></label>';
const area = (label, name, value = '') => '<label>'+esc(label)+'<textarea name="'+esc(name)+'">'+esc(value)+'</textarea></label>';
const check = (label,name,value) => '<label class="check"><input type="checkbox" name="'+esc(name)+'" '+(value?'checked':'')+'>'+esc(label)+'</label>';
const select = (label,name,options,value) => '<label>'+esc(label)+'<select name="'+esc(name)+'">'+options.map(([id,text])=>'<option value="'+esc(id)+'" '+(String(id)===String(value)?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>';
const opts = arr => arr.map(x=>[x,x]);
const doc = name => app.docs[name].data;
const life = () => doc('life');
const today = () => app.dashboard.date;
const delta = (date, n) => {
  const d = new Date(date+'T12:00:00Z');
  d.setUTCDate(d.getUTCDate()+n);
  return d.toISOString().slice(0,10);
};

function authHeaders() {
  const headers = {};
  if (telegram?.initData) headers['X-Telegram-Init-Data'] = telegram.initData;
  if (access) headers['X-Life-Key'] = access;
  return headers;
}

async function api(path, body) {
  if (github.githubMode) {
    if (path==='app') return github.load();
    if (path==='backup') return (await github.load()).docs;
    return github.write(path,body);
  }
  const headers = authHeaders();
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api/'+path, {headers, method:body?'PUT':'GET', body:body?JSON.stringify(body):undefined, cache:'no-store'});
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), {status: response.status});
  return data;
}

function status(message) {
  $('status').textContent = message;
  $('recover').hidden = !Object.keys(drafts).length;
}

async function refresh(renderPage = true) {
  try {
    app = await api('app');
    status(app.github?'Запись подключена':app.preview?'Локальная копия':'Синхронизировано');
    if (renderPage) render();
  } catch (error) {
    status(error.status ? error.message : 'Нет связи');
    if (!app && github.githubMode) {
      view.innerHTML = '<h1>Подключить запись</h1>'+card('Ключ GitHub',
        '<p>Используй ключ зимнего трекера с доступом Contents: Read and write к wintertrackervasya.</p>'+
        '<form id="github-login">'+field('Ключ GitHub','token','','password',{required:'',autocomplete:'off'})+
        '<button class="primary">Сохранить ключ</button></form>');
      $('github-login').onsubmit = async event => {
        event.preventDefault();
        const form=event.currentTarget;
        const submit=form.querySelector('button');
        submit.disabled=true;
        const input=form.elements.namedItem('token');
        try {
          app=await github.connectKey(input.value);
          input.value='';
          status('Запись подключена');
          render();
        } catch (error) {
          status(error.status?error.message:'Не удалось подключить ключ. '+error.message);
        } finally {
          submit.disabled=false;
        }
      };
    } else if (!app) {
      view.innerHTML = '<h1>Вход</h1><p>Открой приложение из Telegram. Для входа с компьютера введи выданный ключ.</p><form id="login">'+
        field('Ключ доступа','access','','password',{required:''})+'<button class="primary">Войти</button></form>';
      $('login').onsubmit = event => {
        event.preventDefault();
        access = new FormData(event.currentTarget).get('access');
        refresh();
      };
    }
  }
}

function save(name, value) {
  const snapshot = JSON.parse(JSON.stringify(value));
  writing++;
  const job = pending.then(async () => {
    drafts[name] = {data:snapshot, rev:app.docs[name].rev};
    status('Сохраняю…');
    try {
      app.docs[name] = await api(name, drafts[name]);
      delete drafts[name];
      status(app.github?'Сохранено в GitHub':'Сохранено');
      return true;
    } catch (error) {
      status(error.status ? error.message : 'Нет связи. Черновик открыт в приложении.');
      return false;
    }
  });
  pending = job.finally(() => writing--);
  return job;
}

function download(name, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
}

$('recover').onclick = () => {
  openForm('Несохранённые изменения', '<p>Скачай черновик перед обновлением данных. При конфликте текущая запись сохранена на сервере.</p>'+
    button('Скачать черновик','draft-download')+button('Повторить отправку','draft-retry'), null);
};

function openForm(title, content, commit, label = 'Сохранить') {
  dialog.innerHTML = '<div class="row spread"><h2 id="dialog-title">'+esc(title)+'</h2>'+
    button('Закрыть','close')+'</div><form>'+content+(commit?'<div class="row"><button class="primary">'+esc(label)+'</button></div>':'')+'</form>';
  const form = dialog.querySelector('form');
  form.onsubmit = async event => {
    event.preventDefault();
    if (!commit) return;
    const submit = form.querySelector('button:not([type])');
    submit.disabled = true;
    try {
      if (await commit(Object.fromEntries(new FormData(form)))) {
        dialog.close();
        await refresh();
      }
    } catch (error) {
      status(error.message);
    } finally {
      submit.disabled = false;
    }
  };
  if (!dialog.open) dialog.showModal();
}

function taskLine(t, controls = false) {
  const state = t.status === 'delegated'?'Делегирована':t.status==='cancelled'?'Отменена':t.snooze>today()?'Отложена':'';
  const detail = [t.deadline?'Срок '+t.deadline:t.date?'На '+t.date:'',t.category,t.minutes+' мин',state].filter(Boolean).join(' · ');
  return '<article class="task '+(t.done?'complete':'')+'"><div class="row spread"><strong class="grow">'+esc(t.title)+'</strong>'+
    (!t.done && !['cancelled','delegated'].includes(t.status)?button('✓','task-done',t.id):'')+
    (controls?button('Изменить','task-edit',t.id):'')+'</div><small>'+esc(detail)+'</small>'+
    (controls&&t.description?'<p>'+esc(t.description)+'</p>':'')+
    (controls&&!t.done&&t.status!=='cancelled'?'<div class="row">'+button('Пересмотреть','task-review',t.id)+'</div>':'')+'</article>';
}

function taskForm(item = {}) {
  const categories = item.category && !areas.includes(item.category) ? [item.category,...areas] : areas;
  const content = field('Задача','title',item.title,'text',{required:'',maxlength:180})+area('Описание','description',item.description)+
    '<div class="fields">'+select('Направление','category',[['','Без категории'],...opts(categories)],item.category)+
    select('Приоритет','priority',[[1,'Обычный'],[2,'Высокий'],[3,'Критичный']],item.priority??1)+
    field('Дедлайн','deadline',item.deadline,'date')+field('Назначить на дату','date',item.date,'date')+
    field('Актуальна с','start',item.start,'date')+field('Показать за, дней','lead',item.lead??3,'number',{min:0,max:366,required:''})+
    field('Длительность, мин','minutes',item.minutes??15,'number',{min:1,max:1440,required:''})+
    field('Повтор через, дней','repeat_days',item.repeat_days??0,'number',{min:0,max:366,required:''})+
    field('Отложена до','snooze',item.snooze,'date')+
    select('Статус','status',[['open','В работе'],['delegated','Делегирована'],['cancelled','Отменена']],item.status)+
    select('Цель','goal_id',[['','Без цели'],...life().goals.map(g=>[g.id,g.title])],item.goal_id)+'</div>'+
    area('Подзадачи, по одной на строку','subtasks',(item.subtasks||[]).map(s=>s.title).join('\n'))+
    (item.subtasks||[]).map((s,i)=>check(s.title,'subtask_'+i,s.done)).join('')+
    (item.done?check('Выполнена','done',true):'');
  openForm(item.id?'Изменить задачу':'Новая задача', content, values => {
    const data = structuredClone(life());
    const {subtasks,done,...fields} = values;
    const updated = {...item,...fields,id:item.id||crypto.randomUUID(),done:Boolean(done),created:item.created||today()};
    updated.subtasks = subtasks.split('\n').map(s=>s.trim()).filter(Boolean).map(title=>{
      const index=(item.subtasks||[]).findIndex(s=>s.title===title);
      return {title,done:index>=0&&Boolean(values['subtask_'+index])};
    });
    for (const key of Object.keys(updated)) if (key.startsWith('subtask_')) delete updated[key];
    for (const key of ['priority','lead','minutes','repeat_days']) updated[key] = Number(updated[key]);
    if (item.id) data.tasks[data.tasks.findIndex(t=>t.id===item.id)]=updated;
    else data.tasks.push(updated);
    return save('life',data);
  });
}

function updateLife(change) {
  const data = structuredClone(life());
  change(data);
  return save('life',data).then(ok=>{if(ok)refresh();return ok;});
}

function goalProgress(goal) {
  if (goal.target>0 && Number.isFinite(goal.measured)) return Math.max(0,Math.min(1,goal.measured/goal.target));
  if (goal.steps?.length) return goal.steps.filter(s=>s.done).length/goal.steps.length;
  return null;
}

function goalForm(goal = {}) {
  openForm(goal.id?'Изменить цель':'Новая цель', field('Название','title',goal.title,'text',{required:''})+
    area('Желаемый результат','result',goal.result)+field('Срок','deadline',goal.deadline,'date')+
    select('Статус','status',opts(['Активная','Поддерживаемая','Отложенная']),goal.status)+
    field('Следующее конкретное действие','next',goal.next)+
    '<div class="fields">'+field('Целевое значение','target',goal.target,'number',{min:0,step:'any'})+
    field('Текущее значение','measured',goal.measured,'number',{step:'any'})+'</div>'+
    area('Этапы, по одному на строку','steps',(goal.steps||[]).map(x=>x.title).join('\n'))+
    (goal.steps||[]).map((s,i)=>check('Готово · '+s.title,'step_'+i,s.done)).join(''), values=>{
    const data = structuredClone(life());
    const updated = {...goal,id:goal.id||crypto.randomUUID(),title:values.title,result:values.result,
      deadline:values.deadline,status:values.status,next:values.next,
      target:values.target===''?null:Number(values.target),measured:values.measured===''?null:Number(values.measured)};
    updated.steps=values.steps.split('\n').map(s=>s.trim()).filter(Boolean).map(title=>{
      const i=(goal.steps||[]).findIndex(x=>x.title===title);
      return {id:i>=0?goal.steps[i].id:crypto.randomUUID(), title,done:i>=0&&Boolean(values['step_'+i])};
    });
    updated.history=[...(goal.history||[]),{date:today(),action:goal.id?'Изменены параметры или этапы':'Создана', status:updated.status, progress:goalProgress(updated)}];
    if (goal.id) data.goals[data.goals.findIndex(g=>g.id===goal.id)]=updated;
    else data.goals.push(updated);
    return save('life',data);
  });
}

function goalLine(goal, controls = false) {
  const progress = goalProgress(goal);
  const next = goal.next||goal.steps?.find(s=>!s.done)?.title;
  return '<article class="task"><div class="row spread"><strong>'+esc(goal.title)+'</strong>'+
    (controls?button('Изменить','goal-edit',goal.id):'')+'</div>'+
    (controls&&goal.result?'<p>'+esc(goal.result)+'</p>':'')+
    (progress===null?'<small>Прогресс пока без данных</small>':'<label>'+Math.round(progress*100)+'%<progress max="1" value="'+progress+'"></progress></label>')+
    (next?'<p>'+esc(next)+'</p>':'')+
    (controls?'<small>'+esc([goal.status,goal.deadline].filter(Boolean).join(' · '))+'</small>':'')+
    (controls&&goal.history?.length?'<details><summary>История</summary>'+
      goal.history.map(h=>'<p><small>'+esc([h.date,h.action,h.status,h.progress==null?'':Math.round(h.progress*100)+'%'].filter(Boolean).join(' · '))+'</small></p>').join('')+'</details>':'')+'</article>';
}

function periodKey() {
  const date = today();
  if (period==='month') return date.slice(0,7);
  if (period==='week') return delta(date,-((new Date(date+'T12:00Z').getUTCDay()+6)%7));
  return date;
}

function home() {
  const day = today();
  const dayPlan = life().plans?.[day];
  const tasks = dayPlan?.tasks ? dayPlan.tasks.map(id=>life().tasks.find(t=>t.id===id)).filter(t=>t&&!t.done&&!['cancelled','delegated'].includes(t.status)) : app.dashboard.tasks;
  const ids = new Set(tasks.map(t=>t.id));
  const due = life().tasks.filter(t=>!t.done&&t.status!=='cancelled'&&t.deadline&&t.deadline<=delta(day,7)).sort((a,b)=>a.deadline.localeCompare(b.deadline));
  const soon = life().tasks.filter(t=>!t.done&&t.status!=='cancelled'&&t.status!=='delegated'&&!ids.has(t.id)&&
    (!t.snooze||t.snooze<=day)&&(!t.start||t.start<=day)&&
    ((t.deadline && delta(t.deadline,-(t.lead??3))<=day)||(t.start===day||t.date===day)));
  const goals = life().goals.filter(g=>g.status==='Активная');
  const metrics = doc('days').days[day]||{};
  const dateLabel = new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(day+'T12:00Z'));
  const config = life().settings;
  const isRest = config.rest_dates?.includes(day) || ((config.vacation_start||day)<=day && (config.vacation_end||config.vacation||'')>=day);
  return '<section class="hero"><p class="upper">'+esc(dateLabel)+'</p><h1>Сегодня</h1><p>'+esc(dayPlan?.focus||tasks[0]?.title||(isRest?'День отдыха':'Можно начать с малого'))+'</p><div class="row">'+
    button('Выгрузить мысли','note-new',undefined,'primary')+button('Не знаю, с чего начать','starter')+'</div></section><div class="grid">'+
    card('Приоритеты',tasks.length?tasks.slice(0,3).map(t=>taskLine(t)).join(''):empty('Приоритеты на сегодня свободны.'))+
    card('Календарь',calendar())+
    card('Дедлайны',due.length?due.slice(0,5).map(t=>taskLine(t)).join(''):empty('На ближайшую неделю сроков нет.'))+
    card('Пора приступать',soon.length?soon.slice(0,4).map(t=>taskLine(t)).join(''):empty('Новых задач к началу нет.'))+
    card('Трекеры',Object.entries(measurements).filter(([k])=>metrics[k]!=null).slice(0,5).map(([k,label])=>'<span class="pill">'+esc(label+' · '+metrics[k])+'</span> ').join('')+
      (metrics.vitamins!=null?'<span class="pill">Витамины · '+(metrics.vitamins?'да':'нет')+'</span> ':'')+
      '<div class="row">'+jump('Трекеры')+'</div>')+
    card('Активные цели',goals.length?goals.slice(0,3).map(g=>goalLine(g)).join(''):empty('Активных целей пока нет.'))+'</div>';
}

function calendar() {
  const events = app.calendar.events.filter(e=>e.days.includes(today()));
  const subjects = Object.fromEntries(doc('study').subjects.map(s=>[s.id,s.name]));
  const rows = [...events, ...app.dashboard.lessons.map(l=>({time:l.start,title:subjects[l.subj]||'Занятие'})),
    ...app.dashboard.tests.map(t=>({time:t.time,title:(subjects[t.subj]||'Учёба')+' · '+({exam:'экзамен',credit:'зачёт',test:'контрольная'}[t.type]||'событие')}))];
  rows.sort((a,b)=>(a.time||'').localeCompare(b.time||''));
  const statusText = {error:'Не удалось обновить Google Calendar.',not_connected:'Google Calendar ещё не подключён.',
    waiting:'Устройство подключено. Жду первую синхронизацию Google Calendar.',
    stale:'Показана последняя сохранённая копия календаря.'}[app.calendar.status];
  const connect = app.github&&app.calendar.status==='not_connected' ?
    button('Подключить Google Calendar','calendar-connect'):'';
  return connect+(statusText?empty(statusText):'')+(rows.length?'<ul class="list">'+rows.map(e=>'<li>'+esc([e.time,e.title].filter(Boolean).join(' · '))+'</li>').join('')+'</ul>':!statusText?empty('На сегодня событий нет.'):'');
}

function inbox() {
  const notes=[...life().notes].reverse();
  return '<h1>Входящие</h1>'+button('Выгрузить мысли','note-new',undefined,'primary')+
    ' '+button('Добавить скриншот','screenshot')+'<div class="grid section-title">'+(notes.length?notes.map(n=>card(noteKinds[n.kind]||'Входящие',
      '<p>'+esc(n.value)+'</p><small>'+esc([n.date,n.stage,n.attachment,n.kind==='assistant'?n.id:''].filter(Boolean).join(' · '))+'</small>'+
      '<div class="row">'+button('Редактировать','note-edit',n.id)+(n.attachment?button('Открыть скриншот','image',n.attachment):'')+'</div>')).join(''):empty('Здесь будут мысли и сообщения из Telegram.'))+'</div>';
}

function noteForm(item = {}) {
  let content=area('Что у тебя на уме?','value',item.value);
  if (item.id) content+=select('Тип','kind',Object.entries(noteKinds),item.kind||'inbox')+
    field('Этап публикации или пометка','stage',item.stage)+field('Дата записи / публикации','date',item.date,'date');
  openForm(item.id?'Уточнить запись':'Выгрузить мысли',content,values=>{
    if (!values.value.trim()) throw new Error('Введи текст.');
    const data=structuredClone(life());
    const note={...item,...values,id:item.id||crypto.randomUUID(),kind:values.kind||'inbox',date:values.date||today()};
    if (item.id) data.notes[data.notes.findIndex(n=>n.id===item.id)]=note;
    else data.notes.push(note);
    if (note.kind==='task'&&item.kind!=='task'&&!note.linked) {
      note.linked=crypto.randomUUID();
      data.tasks.push({id:note.linked,title:note.value.slice(0,180),description:note.value,minutes:15,lead:3,created:today()});
    }
    if (note.kind==='goal'&&item.kind!=='goal'&&!note.linked) {
      note.linked=crypto.randomUUID();
      data.goals.push({id:note.linked,title:note.value.slice(0,180),result:note.value,status:'Отложенная',steps:[]});
    }
    return save('life',data);
  });
}

function planView() {
  const key=periodKey();
  const stored=life().plans?.[key];
  const titles={day:'День',week:'Неделя',month:'Месяц'};
  const upcoming=(app.calendar.events||[]).filter(e=>e.days.some(d=>d>=today())).slice(0,8);
  const suggested=period==='day'?app.dashboard.tasks:period==='week'?app.dashboard.week.flatMap(slot=>slot.tasks):[];
  const weekly=period==='week'?app.dashboard.week.filter(slot=>slot.tasks.length).map(slot=>
    '<p><small>'+esc(slot.date)+'</small></p>'+slot.tasks.map(t=>taskLine(t)).join('')).join(''):'';
  const monthly=period==='month'?life().goals.filter(g=>g.status==='Активная').slice(0,3).map(g=>goalLine(g)).join(''):'';
  return '<h1>Планирование</h1><div class="row">'+Object.entries(titles).map(([v,label])=>button(label,'period',v,v===period?'primary':'')).join('')+
    '</div><div class="grid section-title">'+card(titles[period],'<p><small>'+esc(key)+'</small></p>'+
      (stored?.focus?'<p>'+esc(stored.focus)+'</p>':'')+(stored?.notes?'<p>'+esc(stored.notes)+'</p>':'')+
      ((stored?.tasks||[]).length?stored.tasks.map(id=>life().tasks.find(t=>t.id===id)).filter(Boolean).map(t=>taskLine(t)).join(''):'')+
      button('Редактировать план','plan-edit'))+
    card('Предложение',weekly||monthly||(suggested.length?suggested.map(t=>taskLine(t)).join(''):empty('Система пока не предложила задачи на этот период.')))+
    card('Предстоящие события',upcoming.length?upcoming.map(e=>'<p>'+esc(e.days[0]+' · '+e.title)+'</p>').join(''):empty('Событий для планирования пока нет.'))+'</div>';
}

function editPlan() {
  const key=periodKey();
  const stored=life().plans?.[key]||{};
  const suggested=period==='day'?app.dashboard.tasks.map(t=>t.id):period==='week'?app.dashboard.week.flatMap(slot=>slot.tasks.map(t=>t.id)):[];
  const valid=life().tasks.filter(t=>!t.done&&!['cancelled','delegated'].includes(t.status));
  openForm('Редактировать план',field('Фокус','focus',stored.focus)+area('Что важно учесть','notes',stored.notes)+
    valid.map((t,i)=>check(t.title,'task_'+i,(stored.tasks||suggested).includes(t.id))).join(''),values=>{
    const data=structuredClone(life());
    const tasks=valid.filter((_,i)=>values['task_'+i]).map(t=>t.id);
    if(period==='day'&&tasks.length>3) throw new Error('Выбери не более трёх приоритетов.');
    (data.plans??={})[key]={focus:values.focus,notes:values.notes,tasks};
    return save('life',data);
  });
}

function reports() {
  return '<h1>Отчёты</h1><div class="grid">'+app.dashboard.reports.map((r,i)=>{
    const entries=[['Задач выполнено',r.completions],['Тренировок записано',r.workouts],['Дней с витаминами',r.vitamins],['Занятий посещено',r.attended],['Занятий по расписанию',r.lessons]];
    const stats=entries.map(([label,value])=>'<p>'+esc(label)+' · '+value+'</p>').join('')+
      Object.entries(r.averages).map(([k,o])=>'<p>'+esc(measurements[k])+' · '+esc(o.value)+' <small>('+o.days+' дн. с данными)</small></p>').join('');
    const goals=(r.goals||[]).map(g=>'<p>'+esc(g.title)+(g.progress==null?'': ' · '+Math.round(g.progress*100)+'%')+' <small>изменений: '+g.updates+'</small></p>').join('');
    return card(['Сегодня','Последние 7 дней','Месяц к текущей дате'][i],stats+(goals?'<h3>Активные цели</h3>'+goals:'')+(r.review.length?'<h3>Пересмотреть</h3><ul class="list">'+r.review.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':''));
  }).join('')+'</div>';
}

function settings() {
  const cfg=life().settings;
  return '<h1>Настройки</h1><div class="grid">'+card('Уведомления','<p>'+esc(cfg.timezone||'Europe/Moscow')+
    ' · '+esc(cfg.morning||'10:00')+' / '+esc(cfg.evening||'23:00')+'</p>'+button('Расписание и отдых','settings-edit'))+
    card('Данные','<div class="row">'+button('Скачать резервную копию','backup')+button('Обновить','refresh')+'</div>')+
    (app.github?card('Запись подключена','<p>GitHub · vdvasina-life</p><div class="row">'+button('Изменить ключ','github-key')+
      button('Удалить ключ из vdvasina life','github-forget')+'</div>')+
      card('Google Calendar',app.calendar.status==='not_connected'
        ?button('Подключить Google Calendar','calendar-connect')
        :button('Отключить календарь на этом устройстве','calendar-disconnect')):'')+'</div>';
}

function editGithubKey() {
  openForm('Изменить ключ GitHub',
    field('Ключ GitHub','token','','password',{required:'',autocomplete:'off'}),
    async values=>{app=await github.connectKey(values.token);return true;});
}

function editSettings() {
  const cfg=life().settings;
  openForm('Расписание и отдых',field('Часовой пояс (IANA)','timezone',cfg.timezone||'Europe/Moscow','text',{required:''})+
    '<div class="fields">'+field('Утренний план','morning',cfg.morning||'10:00','time',{required:''})+
    field('Вечерний опрос','evening',cfg.evening||'23:00','time',{required:''})+
    field('Отпуск с','vacation_start',cfg.vacation_start,'date')+
    field('Отпуск по','vacation_end',cfg.vacation_end||cfg.vacation,'date')+'</div>'+
    area('Дни отдыха (ГГГГ-ММ-ДД, по одному на строку)','rest_dates',(cfg.rest_dates||[]).join('\n'))+
    check('Уведомления','notifications',cfg.notifications!==false)+check('Утро','morning_enabled',cfg.morning_enabled!==false)+
    check('Вечер','evening_enabled',cfg.evening_enabled!==false)+check('Недельный отчёт','weekly',cfg.weekly!==false)+
    check('Месячный отчёт','monthly',cfg.monthly!==false)+
    '<div class="row">'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((d,i)=>check(d,'weekday_'+i,(cfg.notification_days||[1,2,3,4,5,6,7]).includes(i+1))).join('')+'</div>',v=>{
    new Intl.DateTimeFormat('ru',{timeZone:v.timezone});
    if(v.vacation_start&&(!v.vacation_end||v.vacation_start>v.vacation_end)) throw new Error('Укажи корректный период отпуска.');
    const dates=v.rest_dates.split(/\s+/).filter(Boolean);
    if(dates.some(d=>!/^\d{4}-\d{2}-\d{2}$/.test(d)||Number.isNaN(Date.parse(d))||delta(d,0)!==d)) throw new Error('Проверь даты отдыха.');
    const data=structuredClone(life());
    data.settings={...cfg,timezone:v.timezone,morning:v.morning,evening:v.evening,vacation_start:v.vacation_start,
      vacation_end:v.vacation_end,rest_dates:dates,notification_days:[1,2,3,4,5,6,7].filter((_,i)=>v['weekday_'+i])};
    for (const k of ['notifications','morning_enabled','evening_enabled','weekly','monthly']) data.settings[k]=Boolean(v[k]);
    delete data.settings.rest;
    delete data.settings.vacation;
    return save('life',data);
  });
}

function trackEdit() {
  const day=selectedHealthDate||today();
  const d=doc('days').days[day]||{};
  openForm('Данные за '+day,'<div class="fields">'+Object.entries(measurements).map(([k,label])=>
    field(label,k,d[k],'number',{min:['mood','energy'].includes(k)?1:0,max:['mood','energy'].includes(k)?5:undefined,step:['weight','sleepH','p','f','c'].includes(k)?'any':1})).join('')+
    select('Витамины','vitamins',[['','Без отметки'],['true','Да'],['false','Нет']],String(d.vitamins??''))+
    select('Тренировка','workout_logged',[['','Без отметки'],['true','Была'],['false','Не было']],String(d.workout_logged??''))+'</div>'+area('Итоги дня','note',d.note),v=>{
      const data=structuredClone(doc('days'));
      const next={...(data.days[day]||{})};
      for (const k of Object.keys(measurements)) {
        if(v[k]==='') delete next[k]; else next[k]=Number(v[k]);
      }
      for(const k of ['vitamins','workout_logged']) {
        if(v[k]==='') delete next[k]; else next[k]=v[k]==='true';
      }
      next.note=v.note;
      data.days[day]=next;
      return save('days',data);
    });
}

function render() {
  if (!app) return;
  $('navigation').innerHTML=navigation.map(p=>'<button data-page="'+esc(p)+'" '+(p===page?'aria-current="page"':'')+(p==='+'?' class="plus" aria-label="Добавить"':'')+'>'+esc(p)+'</button>').join('');
  if (page==='Сегодня') view.innerHTML=home();
  if (page==='Задачи') {
    const active=life().tasks.filter(t=>!t.done&&t.status!=='cancelled');
    const review=active.filter(t=>t.deferrals>=3 || (t.date&&t.date<today()) || (t.deadline&&t.deadline<today()));
    view.innerHTML='<div class="row spread"><h1>Задачи</h1>'+button('Новая задача','task-new',undefined,'primary')+'</div>'+
      (review.length?card('Пересмотр',review.map(t=>taskLine(t,true)).join('')):'')+
      '<div class="grid section-title">'+card('В списке',active.length?active.map(t=>taskLine(t,true)).join(''):empty('Список свободен.'))+
      card('Завершённые и отменённые',life().tasks.filter(t=>t.done||t.status==='cancelled').map(t=>taskLine(t,true)).join('')||empty('История пока пуста.'))+'</div>';
  }
  if(page==='Цели') {
    const goals=life().goals;
    const active=goals.filter(g=>g.status==='Активная');
    view.innerHTML='<div class="row spread"><h1>Цели</h1>'+button('Новая цель','goal-new',undefined,'primary')+'</div>'+
      (active.length>3?empty('Сейчас активны '+active.length+' целей. Можно оставить до трёх в фокусе.'):'')+
      '<div class="grid">'+[['Активная','Активные'],['Поддерживаемая','Поддерживаемые'],['Отложенная','Отложенные']].map(([key,title])=>
        card(title,goals.filter(g=>g.status===key).map(g=>goalLine(g,true)).join('')||empty('Пока пусто.'))).join('')+'</div>';
  }
  if(page==='Ещё') view.innerHTML='<h1>Ещё</h1><div class="row">'+['Входящие','Трекеры','Планирование','Отчёты','Финансы','Блог','Настройки'].map(jump).join('')+'</div>';
  if(page==='Входящие') view.innerHTML=inbox();
  if(page==='Планирование') view.innerHTML=planView();
  if(page==='Отчёты') view.innerHTML=reports();
  if(page==='Настройки') view.innerHTML=settings();
  if(page==='Финансы') view.innerHTML='<h1>Финансы</h1>'+card('Сводка Google Таблиц',
    app.finance.status==='not_connected'?empty('Таблица ещё не подключена.'):app.finance.status==='error'?empty('Не удалось получить сводку.'):
      app.finance.rows.map(r=>'<p>'+esc(r.label)+' <strong>'+esc(r.value)+'</strong> <small>'+esc(r.period)+'</small></p>').join('')||empty('В диапазоне пока нет значений.'));
  if(page==='Блог') {
    const posts=life().notes.filter(n=>n.kind==='content');
    const ideas=life().notes.filter(n=>n.kind==='idea');
    const show = entries => entries.map(n=>'<p>'+esc(n.value)+' <small>'+esc(n.stage||'')+'</small> '+button('Изменить','note-edit',n.id)+'</p>').join('')||empty('Пока пусто.');
    view.innerHTML='<h1>Блог</h1><div class="grid">'+card('Банк идей',show(ideas))+card('Публикации',empty('За последние 7 дней отмечено: '+posts.filter(n=>n.date>=delta(today(),-6)&&n.date<=today()&&/опублик/i.test(n.stage||'')).length)+show(posts))+'</div>';
  }
  if(page==='Трекеры') {
    view.innerHTML='<h1>Трекеры</h1><div class="row">'+button('Здоровье и спорт','tracker','winter',trackerTab==='winter'?'primary':'')+
      button('Учёба','tracker','study',trackerTab==='study'?'primary':'')+'</div>'+
      (trackerTab==='winter'?'<div class="row section-title">'+field('Дата для редактирования','health_date',selectedHealthDate||today(),'date',{max:today()})+
      button('Редактировать показатели','health-edit')+'</div>':'')+'<div id="tracker"></div>'+
      (app.github?'<div class="section-title">'+button('Запись подключена','github-key')+'</div>':'');
    const root=$('tracker').attachShadow({mode:'open'});
    if(trackerTab==='winter') mountWinter(root,structuredClone(doc('days')),today(),data=>save('days',data));
    else mountStudy(root,structuredClone(doc('study')),today(),data=>save('study',data));
    const input=view.querySelector('[name=health_date]');
    if(input) input.onchange=()=>{selectedHealthDate=input.value;};
  }
}

function reviewTask(task) {
  openForm('Что сделать с задачей?', '<p>'+esc(task.title)+'</p>'+
    select('Действие','operation',[['snooze','Перенести'],['cancel','Отменить'],['split','Разбить'],['backlog','В общую базу']])+
    field('Новая дата для переноса','until',delta(today(),1),'date')+
    area('Небольшие действия, по одному на строку','pieces'),v=>{
    const data=structuredClone(life());
    const t=data.tasks.find(x=>x.id===task.id);
    if(v.operation==='snooze') {
      if(!v.until||v.until<=today()) throw new Error('Выбери будущую дату.');
      t.snooze=v.until;
      if(t.date) t.date=v.until;
      t.deferrals=(t.deferrals||0)+1;
    } else if(v.operation==='cancel') t.status='cancelled';
    else if(v.operation==='split') {
      const pieces=v.pieces.split('\n').map(x=>x.trim()).filter(Boolean);
      if(!pieces.length) throw new Error('Введи хотя бы одно небольшое действие.');
      t.subtasks=[...(t.subtasks||[]),...pieces.map(title=>({title,done:false}))];
    } else {t.date='';t.snooze='';t.start='';t.status='open';if(t.deadline<today())t.deadline='';}
    return save('life',data);
  });
}

document.addEventListener('click', async event => {
  const target=event.target.closest('button');
  if(!target||!app) return;
  if(target.dataset.page) {
    if(writing)return;
    if(target.dataset.page==='+') {
      openForm('Добавить',button('Задачу','task-new')+button('Мысль','note-new')+button('Цель','goal-new'),null);
    } else {
      page=target.dataset.page;
      render();
      window.scrollTo(0,0);
    }
    return;
  }
  const {action,id}=target.dataset;
  const t=life().tasks.find(x=>x.id===id);
  if(action==='close') dialog.close();
  if(action==='task-new'||(action==='task-edit'&&t)) taskForm(t);
  if(action==='task-review'&&t) reviewTask(t);
  if(action==='task-done'&&t&&!writing) updateLife(data=>{
    const task=data.tasks.find(x=>x.id===id);
    (task.completions??=[]).push(today());
    if(task.repeat_days>0) {
      task.start=delta(today(),task.repeat_days);
      if(task.date)task.date=task.start;
      if(task.deadline)task.deadline=task.start;
      task.snooze='';
    } else {task.done=true;task.completed_on=today();}
  });
  if(action==='screenshot') {
    openForm('Добавить скриншот','<label>Скриншот<input name="image" type="file" accept="image/png,image/jpeg,image/webp" required></label>',async values=>{
      if(app.github) {
        const attachment=await github.uploadImage(values.image);
        const data=structuredClone(life());
        data.notes.push({id:crypto.randomUUID(),date:today(),kind:'inbox',value:'Скриншот из приложения',attachment});
        return save('life',data);
      }
      const response=await fetch('/api/image',{method:'POST',headers:authHeaders(),body:values.image});
      if(!response.ok) throw new Error((await response.json()).error);
      return true;
    });
  }
  if(action==='image') {
    try {
      let image;
      if(app.github) image=await github.openImage(id);
      else {
        const response=await fetch('/api/image/'+encodeURIComponent(id),{headers:authHeaders(),cache:'no-store'});
        if(!response.ok) throw new Error('Скриншот недоступен.');
        image=await response.blob();
      }
      const source=URL.createObjectURL(image);
      openForm('Скриншот','<img alt="Скриншот из входящих" style="max-width:100%" src="'+esc(source)+'">',null);
      dialog.addEventListener('close',()=>URL.revokeObjectURL(source),{once:true});
    } catch (error) {
      status(error.message);
    }
  }
  if(action==='goal-new'||action==='goal-edit') goalForm(life().goals.find(x=>x.id===id));
  if(action==='note-new'||action==='note-edit') noteForm(life().notes.find(x=>x.id===id));
  if(action==='tracker'&&!writing) {trackerTab=id;render();}
  if(action==='health-edit') trackEdit();
  if(action==='period') {period=id;render();}
  if(action==='plan-edit') editPlan();
  if(action==='settings-edit') editSettings();
  if(action==='calendar-connect'&&!writing) {
    target.disabled=true;
    try {
      await connectReader(reader=>github.changeCalendarReader(readers=>[
        ...readers.filter(x=>x.id!==reader.id),reader
      ]));
      await refresh();
    } catch (error) {
      status(error.message);
    } finally {
      target.disabled=false;
    }
  }
  if(action==='calendar-disconnect'&&!writing) {
    target.disabled=true;
    try {
      await disconnectReader(id=>github.changeCalendarReader(readers=>readers.filter(x=>x.id!==id)));
      await refresh();
    } catch (error) {
      status(error.message);
    } finally {
      target.disabled=false;
    }
  }
  if(action==='github-key'&&!writing) editGithubKey();
  if(action==='github-forget'&&!writing) {
    try {
      github.forgetKey();
      app=undefined;
      $('navigation').replaceChildren();
      refresh();
    } catch (error) {
      status(error.message);
    }
  }
  if(action==='refresh'&&!writing) refresh();
  if(action==='backup') {
    try {download('vdvasina-life-backup.json',await api('backup'));}
    catch(error) {status(error.message);}
  }
  if(action==='draft-download') download('vdvasina-life-draft.json',drafts);
  if(action==='draft-retry'&&!writing) {
    for(const [name,draft] of Object.entries(drafts)) {
      if(app.docs[name].rev!==draft.rev) {status('Версия изменилась. Скачай черновик перед сверкой.');continue;}
      await save(name,draft.data);
    }
    if(!Object.keys(drafts).length) {dialog.close();refresh();}
  }
  if(action==='starter') {
    const t=[...app.dashboard.tasks].sort((a,b)=>a.minutes-b.minutes)[0];
    const small=t?.subtasks?.find(x=>!x.done)?.title;
    openForm('Один маленький шаг','<p>'+esc(small||(t&&t.minutes<=10?t.title:t?'Открой материалы к задаче «'+t.title+'» и выбери первый шаг.':'Запиши одну мысль, которая сейчас занимает внимание.'))+'</p>'+
      (t?'':button('Выгрузить мысль','note-new')),null);
  }
});
window.addEventListener('focus',()=>{if(app&&!writing&&!dialog.open&&page!=='Трекеры'&&!Object.keys(drafts).length)refresh();});
refresh();


window.addEventListener('beforeunload',event=>{if(writing||Object.keys(drafts).length){event.preventDefault();event.returnValue='';}});

import {connectReader, disconnectReader} from './calendar-device.js';
import * as github from './github-storage.js';
import {mountWinter, mountStudy} from './trackers.js';

const $ = id => document.getElementById(id);
const view = $('view');
const dialog = $('dialog');
const telegram = window.Telegram?.WebApp;
telegram?.ready();
const navigation = ['Сегодня', 'Задачи', '+', 'Цели', 'Ещё'];
const desktopNavigation=['Проекты','Планирование','Трекеры','База 2027','Wishlist','Путешествия','Входящие','Отчёты','Настройки'];
const areas = ['Личный бренд', 'Хореография', 'Финансы', 'Работа', 'Университет и IT', 'Здоровье', 'Личное', 'Путешествия'];
const noteKinds = {inbox:'Входящие', idea:'Идея', note:'Заметка', assistant:'Поручение', tracker:'Для трекера', task:'Задача', goal:'Цель', project:'Проект', content:'Публикация', task_draft:'Черновик задачи', habit:'Привычка', wishlist:'Желание', desired_event:'Желаемое событие', value:'Личная ценность'};
const measurements = {weight:'Вес, кг', steps:'Шаги', kcal:'Питание, ккал', p:'Белки, г', f:'Жиры, г', c:'Углеводы, г', sleepH:'Сон, ч', mood:'Настроение, 1–5', energy:'Энергия, 1–5'};
let page = 'Сегодня';
let app;
let access = '';
let trackerTab = 'winter';
let period = 'day';
let planDate = '';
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

const goalStates = [['Активная','Активные'],['Поддерживаемая','Поддерживающие'],['Запланированная','Запланированные'],['Отложенная','Отложенные'],['Достигнутая','Достигнутые'],['Архив','Архив']];

function taskLine(t, controls = false) {
  const state = t.status === 'archived'?'В архиве':t.status === 'delegated'?'Делегирована':t.status==='cancelled'?'Отменена':t.snooze>today()?'Отложена':'';
  const detail = [t.deadline?'Срок '+t.deadline:t.date?'На '+t.date:'',t.category,t.minutes+' мин',state].filter(Boolean).join(' · ');
  return '<article class="task '+(t.done?'complete':'')+'"><div class="row spread"><strong class="grow">'+esc(t.title)+'</strong>'+
    (!t.done && !['cancelled','delegated','archived'].includes(t.status)&&!t.completions?.includes(today())?button('✓','task-done',t.id):'')+
    (controls?button('Изменить','task-edit',t.id):'')+'</div><small>'+esc(detail)+'</small>'+
    (controls&&t.description?'<p>'+esc(t.description)+'</p>':'')+
    (controls&&!t.done&&!['cancelled','archived'].includes(t.status)?'<div class="row">'+button('Пересмотреть','task-review',t.id)+'</div>':'')+'</article>';
}

function projectForm(project = {}) {
  const states = ['Запланирован','Активен','Отложен','Завершён','Архив'];
  const travel=project.kind==='travel'||/путешеств|поездк/i.test(project.description||'');
  const content = field(travel?'Название поездки':'Название проекта','title',project.title,'text',{required:''})+
    area('Описание','description',project.description)+
    select('Статус','status',opts(states),project.status)+
    select('Цель','goal_id',[['','Без цели'],...life().goals.map(g=>[g.id,g.title])],project.goal_id)+
    field('Срок','deadline',project.deadline,'date')+
    field('Следующее действие','next',project.next)+
    area('Этапы, по одному на строку','steps',(project.steps||[]).map(step=>step.title).join('\n'))+
    (project.steps||[]).map((step,i)=>check('Готово · '+step.title,'step_'+i,step.done)).join('')+
    field('Бюджет, ₽','budget',project.budget,'number',{min:0,step:'any'})+
    (travel?field('Направление','destination',project.destination)+
      field('Начало поездки','depart',project.depart,'date')+field('Возвращение','return_on',project.return_on,'date')+
      area('Документы, билеты и проживание','logistics',project.logistics)+area('Список вещей','packing',project.packing):'')+
    area('Заметки','notes',project.notes);
  openForm(project.id?'Изменить проект':'Новый проект',content,values=>{
    if(!values.title.trim()) throw new Error('Введи название проекта.');
    const data=structuredClone(life());
    const projects=data.projects??=[];
    if(values.depart&&values.return_on&&values.return_on<values.depart) throw new Error('Дата возвращения раньше начала поездки.');
    const {steps,...fields}=values;
    const updated={...project,...fields,title:values.title.trim(),id:project.id||crypto.randomUUID(),
      budget:values.budget===''?null:Number(values.budget)};
    updated.steps=[...new Set(steps.split('\n').map(x=>x.trim()).filter(Boolean))].map(title=>{
      const index=(project.steps||[]).findIndex(step=>step.title===title);
      return {id:index<0?crypto.randomUUID():project.steps[index].id,title,done:index>=0&&Boolean(values['step_'+index])};
    });
    for(const key of Object.keys(updated)) if(key.startsWith('step_')) delete updated[key];
    const position=projects.findIndex(p=>p.id===updated.id);
    if(position===-1) projects.push(updated);
    else projects[position]=updated;
    return save('life',data);
  });
}

function projectPage(travel=false) {
  const projects=(life().projects||[]).filter(p=>!travel||p.kind==='travel'||/путешеств|поездк/i.test(p.description||''));
  const renderProject = project => {
    const tasks=life().tasks.filter(t=>t.project_id===project.id&&!['cancelled','archived'].includes(t.status));
    const goal=life().goals.find(g=>g.id===project.goal_id);
    const progress=tasks.length?'Готово '+tasks.filter(t=>t.done).length+' из '+tasks.length:'Задач пока нет';
    return card(project.title,'<p><small>'+esc([project.status,project.deadline,goal?.title].filter(Boolean).join(' · '))+'</small></p>'+
      (project.description?'<p>'+esc(project.description)+'</p>':'')+
      (project.next?'<p>Следующее действие · '+esc(project.next)+'</p>':'')+
      (project.notes?'<p>'+esc(project.notes)+'</p>':'')+
      (project.destination||project.depart||project.return_on?'<p>'+esc([project.destination,project.depart,project.return_on].filter(Boolean).join(' · '))+'</p>':'')+
      (project.budget!=null?'<p><small>'+esc('Бюджет · '+project.budget+' ₽')+'</small></p>':'')+
      (project.steps?.length?'<details><summary>Этапы · '+ project.steps.filter(step=>step.done).length+' / '+project.steps.length+
        '</summary>'+project.steps.map(step=>'<p>'+esc((step.done?'✓ ':'')+step.title)+'</p>').join('')+'</details>':'')+
      (project.logistics?'<details><summary>Документы, билеты и проживание</summary><p>'+esc(project.logistics)+'</p></details>':'')+
      (project.packing?'<details><summary>Список вещей</summary><p>'+esc(project.packing)+'</p></details>':'')+
      '<p><small>'+progress+'</small></p>'+tasks.map(t=>taskLine(t,true)).join('')+
      '<div class="row">'+button('Изменить проект','project-edit',project.id)+
      (project.status!=='Архив'?button('Добавить задачу','project-task',project.id):'')+'</div>');
  };
  const visible=projects.filter(p=>p.status!=='Архив');
  const archive=projects.filter(p=>p.status==='Архив');
  return '<div class="row spread"><h1>'+(travel?'Путешествия':'Проекты')+'</h1>'+button(travel?'Новая поездка':'Новый проект',travel?'travel-new':'project-new',undefined,'primary')+'</div>'+
    '<div class="grid">'+(visible.map(renderProject).join('')||empty('Проектов пока нет.'))+'</div>'+
    (archive.length?'<details><summary>Архив проектов</summary><div class="grid">'+archive.map(renderProject).join('')+'</div></details>':'');
}

function completeTask(task, day) {
  const history=task.completions??=[];
  if(history.includes(day)) return;
  history.push(day);
  let next;
  if(task.repeat_mode==='monthly') {
    const value=new Date(day+'T12:00Z');
    const anchor=task.repeat_anchor||Number((task.date||task.deadline||task.start||day).slice(8));
    task.repeat_anchor=anchor;
    value.setUTCDate(1);
    value.setUTCMonth(value.getUTCMonth()+1);
    const limit=new Date(Date.UTC(value.getUTCFullYear(),value.getUTCMonth()+1,0)).getUTCDate();
    value.setUTCDate(Math.min(anchor,limit));
    next=value.toISOString().slice(0,10);
  } else if(task.repeat_mode==='weekdays'&&task.repeat_weekdays?.length) {
    for(let i=1;i<=7;i++) {
      const candidate=delta(day,i);
      const weekday=new Date(candidate+'T12:00Z').getUTCDay()||7;
      if(task.repeat_weekdays.includes(weekday)){next=candidate;break;}
    }
  } else {
    const interval={daily:1,weekly:7,none:0}[task.repeat_mode]??task.repeat_days??0;
    if(interval>0) next=delta(day,interval);
  }
  if(!next){task.done=true;task.completed_on=day;return;}
  if(task.date) task.date=next;
  if(task.deadline) task.deadline=next;
  task.start=next;
  task.snooze='';
}

function taskForm(item = {}) {
  const categories = item.category && !areas.includes(item.category) ? [item.category,...areas] : areas;
  const content = field('Задача','title',item.title,'text',{required:'',maxlength:180})+area('Описание','description',item.description)+
    '<div class="fields">'+select('Направление','category',[['','Без категории'],...opts(categories)],item.category)+
    select('Приоритет','priority',[[1,'Обычный'],[2,'Высокий'],[3,'Критичный']],item.priority??1)+
    field('Дедлайн','deadline',item.deadline,'date')+field('Назначить на дату','date',item.date,'date')+
    field('Актуальна с','start',item.start,'date')+field('Показать за, дней','lead',item.lead??3,'number',{min:0,max:366,required:''})+
    field('Длительность, мин','minutes',item.minutes??15,'number',{min:1,max:1440,required:''})+
    select('Повтор','repeat_mode',[
      ['none','Без повтора'],['daily','Каждый день'],['weekly','Каждую неделю'],['monthly','Каждый месяц'],
      ['weekdays','По дням недели'],['interval','Через заданное число дней']
    ],item.repeat_mode||(item.repeat_days>0?'interval':'none'))+
    field('Интервал в днях','repeat_days',item.repeat_days??0,'number',{min:0,max:366,required:''})+
    field('Отложена до','snooze',item.snooze,'date')+
    select('Статус','status',[['open','В работе'],['delegated','Делегирована'],['cancelled','Отменена'],['archived','В архиве']],item.status)+
    select('Цель','goal_id',[['','Без цели'],...life().goals.map(g=>[g.id,g.title])],item.goal_id)+
    select('Проект','project_id',[['','Без проекта'],...(life().projects||[]).filter(p=>p.status!=='Архив'||p.id===item.project_id).map(p=>[p.id,p.title])],item.project_id)+'</div>'+
    '<fieldset><legend>Дни недели для повторов</legend><div class="row">'+
    ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((label,i)=>check(label,'weekday_'+(i+1),item.repeat_weekdays?.includes(i+1))).join('')+
    '</div></fieldset>'+area('Подзадачи, по одной на строку','subtasks',(item.subtasks||[]).map(s=>s.title).join('\n'))+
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
    updated.repeat_weekdays=[1,2,3,4,5,6,7].filter(day=>values['weekday_'+day]);
    if(updated.repeat_mode==='weekdays'&&!updated.repeat_weekdays.length) throw new Error('Выбери дни недели.');
    if(updated.repeat_mode==='interval'&&Number(updated.repeat_days)<1) throw new Error('Введи интервал от одного дня.');
    if(updated.repeat_mode!=='monthly'||updated.date!==item.date||updated.deadline!==item.deadline||updated.start!==item.start) delete updated.repeat_anchor;
    if(updated.repeat_mode!=='interval') updated.repeat_days=0;
    for (const key of Object.keys(updated)) if (key.startsWith('subtask_')||key.startsWith('weekday_')) delete updated[key];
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
    area('Желаемый результат','result',goal.result)+field('Сфера жизни','area',goal.area)+
    area('Почему это важно','reason',goal.reason)+field('Критерий достижения','criterion',goal.criterion)+field('Срок','deadline',goal.deadline,'date')+
    select('Статус','status',goalStates.map(([value])=>[value,value==='Поддерживаемая'?'Поддерживающая':value]),goal.status||'Запланированная')+
    field('Следующее конкретное действие','next',goal.next)+
    '<div class="fields">'+field('Целевое значение','target',goal.target,'number',{min:0,step:'any'})+
    field('Текущее значение','measured',goal.measured,'number',{step:'any'})+'</div>'+
    area('Этапы, по одному на строку','steps',(goal.steps||[]).map(x=>x.title).join('\n'))+
    (goal.steps||[]).map((s,i)=>check('Готово · '+s.title,'step_'+i,s.done)).join(''), values=>{
    const data = structuredClone(life());
    const updated = {...goal,id:goal.id||crypto.randomUUID(),title:values.title.trim(),result:values.result,area:values.area,reason:values.reason,criterion:values.criterion,
      deadline:values.deadline,status:values.status,next:values.next,
      target:values.target===''?null:Number(values.target),measured:values.measured===''?null:Number(values.measured)};
    if(!updated.title) throw new Error('Введи название цели.');
    if(updated.status==='Активная'&&goal.status!=='Активная'&&data.goals.filter(g=>g.status==='Активная').length>=3) {
      throw new Error('Уже есть три активные цели. Сначала отложи одну из них.');
    }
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
    (controls?'<small>'+esc([goal.status,goal.area,goal.deadline].filter(Boolean).join(' · '))+'</small>':'')+
    (controls&&goal.history?.length?'<details><summary>История</summary>'+
      goal.history.map(h=>'<p><small>'+esc([h.date,h.action,h.status,h.progress==null?'':Math.round(h.progress*100)+'%'].filter(Boolean).join(' · '))+'</small></p>').join('')+'</details>':'')+'</article>';
}

const contentStages=['Новая','В разработке','Готова к съёмке','Снята','Запланирована','Опубликована','Отложена'];

function contentForm(entry={}) {
  openForm(entry.id?'Изменить публикацию':'Добавить идею',
    area('Идея или черновик','value',entry.value)+
    select('Формат','format',opts(['Reels','Stories','Пост','Другое']),entry.format)+
    select('Статус','stage',opts(contentStages),entry.stage||'Новая')+
    field('Дата публикации','publish_on',entry.publish_on||(entry.stage==='Опубликована'?entry.date:''),'date'),values=>{
      if(!values.value.trim()) throw new Error('Введи идею или название.');
      const data=structuredClone(life());
      const item={...entry,...values,id:entry.id||crypto.randomUUID(),date:entry.date||today(),kind:'content',
        publish_on:values.publish_on||(values.stage==='Опубликована'?today():'')};
      if(entry.id) data.notes[data.notes.findIndex(n=>n.id===entry.id)]=item;
      else data.notes.push(item);
      return save('life',data);
    });
}

function blogView() {
  const posts=life().notes.filter(n=>n.kind==='content'||n.kind==='idea');
  const stage=p=>p.stage||'Новая';
  const date=p=>p.publish_on||p.date;
  const published=posts.filter(p=>stage(p)==='Опубликована');
  const recent=published.filter(p=>date(p)>=delta(today(),-6)&&date(p)<=today()).length;
  const show=items=>items.map(p=>'<article class="task"><p>'+esc(p.value)+'</p><small>'+
    esc([p.format,p.stage,p.publish_on].filter(Boolean).join(' · '))+'</small> '+button('Изменить','content-edit',p.id)+'</article>').join('')||empty('Пока пусто.');
  return '<div class="row spread"><h1>Блог</h1>'+button('Добавить идею','content-new',undefined,'primary')+'</div>'+
    '<div class="grid">'+card('Банк идей',show(posts.filter(p=>!['Запланирована','Опубликована'].includes(stage(p)))))+
    card('Запланировано',show(posts.filter(p=>stage(p)==='Запланирована')))+
    card('Опубликовано','<p>За последние семь дней · '+recent+'</p>'+show(published))+'</div>';
}

function danceView() {
  const relevant=text=>/хореограф|танц|преподаван|мастер-класс/i.test(text||'');
  const goals=life().goals.filter(g=>g.status!=='Архив'&&relevant(g.area));
  const projects=(life().projects||[]).filter(p=>p.status!=='Архив'&&(p.kind==='dance'||relevant(p.description)));
  const ids=new Set(projects.map(p=>p.id));
  const tasks=life().tasks.filter(t=>!t.done&&!['archived','cancelled'].includes(t.status)&&(ids.has(t.project_id)||relevant(t.category)));
  return '<div class="row spread"><h1>Хореография</h1>'+button('Новый проект','dance-new',undefined,'primary')+'</div>'+
    '<div class="grid">'+card('Цели',goals.map(g=>goalLine(g,true)).join('')||empty('Целей пока нет.'))+
    card('Проекты',projects.map(p=>'<p>'+esc(p.title)+' '+button('Открыть','project-edit',p.id)+'</p>').join('')||empty('Проектов пока нет.'))+
    card('Задачи',tasks.map(t=>taskLine(t,true)).join('')||empty('Задач пока нет.'))+'</div>';
}

function periodKey(date = planDate||today()) {
  if (period==='month') return date.slice(0,7);
  if (period==='week') return delta(date,-((new Date(date+'T12:00Z').getUTCDay()+6)%7));
  return date;
}

function home() {
  const day = today();
  const dayPlan = life().plans?.[day];
  const tasks = dayPlan?.declined ? [] : dayPlan?.tasks ? dayPlan.tasks.map(id=>life().tasks.find(t=>t.id===id)).filter(t=>t&&!t.done&&!['cancelled','delegated','archived'].includes(t.status)) : app.dashboard.tasks;
  const ids = new Set(tasks.map(t=>t.id));
  const due = life().tasks.filter(t=>!t.done&&!['cancelled','archived'].includes(t.status)&&t.deadline&&t.deadline<=delta(day,7)).sort((a,b)=>a.deadline.localeCompare(b.deadline));
  const soon = life().tasks.filter(t=>!t.done&&!['cancelled','archived'].includes(t.status)&&t.status!=='delegated'&&!ids.has(t.id)&&
    (!t.snooze||t.snooze<=day)&&(!t.start||t.start<=day)&&
    ((t.deadline && delta(t.deadline,-(t.lead??3))<=day)||(t.start===day||t.date===day)));
  const goals = life().goals.filter(g=>g.status==='Активная');
  const metrics = doc('days').days[day]||{};
  const dateLabel = new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(day+'T12:00Z'));
  const config = life().settings;
  const isRest = config.rest_dates?.includes(day) || ((config.vacation_start||day)<=day && (config.vacation_end||config.vacation||'')>=day);
  return '<section class="hero"><p class="upper">'+esc(dateLabel)+'</p><h1>Сегодня</h1><p>'+esc(dayPlan?.focus||tasks[0]?.title||(isRest?'День отдыха':dayPlan?.declined?'Сегодня без плана':'Можно начать с малого'))+'</p><div class="row">'+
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
  const notes=life().notes.filter(n=>n.source!=='personal-2027').reverse();
  return '<h1>Входящие</h1>'+button('Выгрузить мысли','note-new',undefined,'primary')+
    ' '+button('Добавить скриншот','screenshot')+'<div class="grid section-title">'+(notes.length?notes.map(n=>card(noteKinds[n.kind]||'Входящие',
      '<p>'+esc(n.value)+'</p><small>'+esc([n.date,n.stage,n.attachment,n.kind==='assistant'?n.id:''].filter(Boolean).join(' · '))+'</small>'+
      '<div class="row">'+button('Редактировать','note-edit',n.id)+(n.attachment?button('Открыть скриншот','image',n.attachment):'')+'</div>')).join(''):empty('Здесь будут мысли и сообщения из Telegram.'))+'</div>';
}

const wishStates=['Хочу','Планирую','Коплю','Куплено','Отложено','Не актуально'];

function wishlist() {
  const wishes=life().notes.filter(n=>n.kind==='wishlist');
  return '<div class="row spread"><h1>Wishlist</h1>'+button('Добавить желание','wish-new',undefined,'primary')+'</div>'+
    '<div class="grid">'+(wishes.map(n=>{
      const details=[n.stage,n.wishStatus||'Хочу',n.cost==null?'':n.cost+' ₽',n.saved==null?'':'Накоплено '+n.saved+' ₽'].filter(Boolean);
      return card(n.value,'<p><small>'+esc(details.join(' · '))+'</small></p>'+
        (/^https?:\/\//i.test(n.url||'')?'<p><a target="_blank" rel="noopener noreferrer" href="'+esc(n.url)+'">Ссылка</a></p>':'')+
        button('Изменить желание','wish-edit',n.id));
    }).join('')||empty('Желаний пока нет.'))+'</div>';
}

function wishForm(wish={}) {
  const amounts={min:0,step:'any'};
  openForm(wish.id?'Изменить желание':'Добавить желание',
    field('Название','value',wish.value,'text',{required:''})+
    field('Категория','stage',wish.stage)+select('Статус','wishStatus',opts(wishStates),wish.wishStatus||'Хочу')+
    field('Стоимость, ₽','cost',wish.cost,'number',amounts)+field('Накоплено, ₽','saved',wish.saved,'number',amounts)+
    select('Приоритет','priority',opts(['Обычный','Высокий','Низкий']),wish.priority||'Обычный')+
    field('Ссылка','url',wish.url,'url'), values=>{
      if(!values.value.trim()) throw new Error('Введи название желания.');
      if(values.url&&!/^https?:\/\//i.test(values.url)) throw new Error('Введи ссылку с https:// или http://.');
      const data=structuredClone(life());
      const item={...wish,...values,value:values.value.trim(),id:wish.id||crypto.randomUUID(),date:wish.date||today(),
        kind:'wishlist',cost:values.cost===''?null:Number(values.cost),saved:values.saved===''?null:Number(values.saved)};
      if(wish.id) data.notes[data.notes.findIndex(n=>n.id===wish.id)]=item;
      else data.notes.push(item);
      return save('life',data);
    });
}

function personal2027() {
  const focuses=life().yearPriorities?.['2027']||[];
  const items=life().notes.filter(n=>n.source==='personal-2027'&&n.kind!=='wishlist');
  const kinds=[...new Set(items.map(n=>n.kind))];
  return '<h1>База 2027</h1>'+card('Приоритеты года',focuses.length?
    '<ul class="list">'+focuses.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':empty('Приоритеты пока не добавлены.'))+
    '<div class="row">'+['Цели','Проекты','Wishlist','Путешествия'].map(jump).join('')+'</div>'+
    kinds.map(kind=>'<details><summary>'+esc(noteKinds[kind]||'Записи')+'</summary><div class="grid">'+
      items.filter(n=>n.kind===kind).map(n=>card(n.value,'<p><small>'+esc(n.stage)+'</small></p>'+
        button('Изменить','note-edit',n.id))).join('')+'</div></details>').join('');
}

let noteQuery='';
function notesPage() {
  const match=noteQuery.trim().toLocaleLowerCase('ru');
  const notes=life().notes.filter(n=>n.kind==='note'&&[n.title,n.value,n.tags].some(x=>
    String(x||'').toLocaleLowerCase('ru').includes(match))).reverse();
  return '<div class="row spread"><h1>Заметки</h1>'+button('Новая заметка','plain-note-new',undefined,'primary')+'</div>'+
    '<form id="note-search">'+field('Поиск по заметкам','query',noteQuery)+'<button>Найти</button></form>'+
    '<div class="grid section-title">'+(notes.map(n=>card(n.title||'Заметка','<p>'+esc(n.value)+'</p>'+
      '<small>'+esc(n.tags)+'</small><div>'+button('Изменить','note-edit',n.id)+'</div>')).join('')||empty('Заметок пока нет.'))+'</div>';
}

function noteForm(item = {}) {
  let content=area('Что у тебя на уме?','value',item.value);
  if (item.id) content+=select('Тип','kind',Object.entries(noteKinds),item.kind||'inbox')+
    field('Этап публикации или пометка','stage',item.stage)+field('Дата записи / публикации','date',item.date,'date');
  if(item.id||item.kind==='note') content+=field('Заголовок','title',item.title)+field('Теги','tags',item.tags)+
    select('Проект','project_id',[['','Без проекта'],...(life().projects||[]).map(p=>[p.id,p.title])],item.project_id)+
    select('Цель','goal_id',[['','Без цели'],...life().goals.map(g=>[g.id,g.title])],item.goal_id);
  openForm(item.id?'Уточнить запись':'Выгрузить мысли',content,values=>{
    if (!values.value.trim()) throw new Error('Введи текст.');
    const data=structuredClone(life());
    const note={...item,...values,id:item.id||crypto.randomUUID(),kind:values.kind||item.kind||'inbox',date:values.date||today()};
    if (item.id) data.notes[data.notes.findIndex(n=>n.id===item.id)]=note;
    else data.notes.push(note);
    if (note.kind==='task'&&item.kind!=='task'&&!note.linked) {
      note.linked=crypto.randomUUID();
      data.tasks.push({id:note.linked,title:note.value.slice(0,180),description:note.value,minutes:15,lead:3,created:today()});
    }
    if(note.kind==='project'&&item.kind!=='project'&&!note.linked) {
      note.linked=crypto.randomUUID();
      (data.projects??=[]).push({id:note.linked,title:note.value.slice(0,180),description:note.value,status:'Запланирован'});
    }
    if (note.kind==='goal'&&item.kind!=='goal'&&!note.linked) {
      note.linked=crypto.randomUUID();
      data.goals.push({id:note.linked,title:note.value.slice(0,180),result:note.value,status:'Отложенная',steps:[]});
    }
    return save('life',data);
  });
}

function shiftPlan(direction) {
  const key=periodKey();
  if(period==='month') {
    const date=new Date(key+'-01T12:00Z');
    date.setUTCMonth(date.getUTCMonth()+direction);
    planDate=date.toISOString().slice(0,10);
  } else planDate=delta(key,direction*(period==='week'?7:1));
}

function planSuggestions(key) {
  if(period==='day') return key===today()?app.dashboard.tasks:[];
  if(period!=='week') return [];
  if(key===periodKey(today())) return app.dashboard.week.flatMap(slot=>slot.tasks);
  const living=life().tasks.filter(t=>!t.done&&!['cancelled','delegated','archived'].includes(t.status));
  return (life().weekly_suggestions?.[key]||[]).map(id=>living.find(t=>t.id===id)).filter(Boolean);
}

function savedPlan(key) {
  const plans=life().plans||{};
  return period==='week'?plans['week:'+key]||plans[key]:plans[key];
}

function weekDays(key) {
  return Array.from({length:7},(_,i)=>delta(key,i));
}

function weekAssignments(key) {
  return weekDays(key).map(day=>{
    const ids=life().plans?.[day]?.tasks||[];
    return {day,tasks:ids.map(id=>life().tasks.find(t=>t.id===id)).filter(t=>t&&!['archived','cancelled'].includes(t.status))};
  });
}

function distributeWeek() {
  const key=periodKey();
  const previous=weekAssignments(key);
  const availableDays=weekDays(key).filter(day=>day>=today());
  if(!availableDays.length) {status('Эта неделя уже закончилась.');return;}
  const assignments=previous.filter(slot=>availableDays.includes(slot.day));
  const open=task=>!task.done&&!['archived','cancelled','delegated'].includes(task.status);
  const chosen=(savedPlan(key)?.tasks||[]).map(id=>life().tasks.find(t=>t.id===id)).filter(Boolean);
  const tasks=[...new Map([...chosen,...planSuggestions(key),...assignments.flatMap(slot=>slot.tasks)]
    .filter(open).map(task=>[task.id,task])).values()];
  if(!tasks.length) {status('Сначала добавь задачи в план недели.');return;}
  openForm('Распределить задачи по дням',tasks.map((task,i)=>select(task.title,'day_'+i,
    [['','Оставить в плане недели'],...opts(availableDays)],assignments.find(slot=>slot.tasks.includes(task))?.day)).join(''),values=>{
    const data=structuredClone(life());
    const plans=data.plans??={};
    const ids=new Set(tasks.map(task=>task.id));
    const week=plans['week:'+key]??={};
    week.tasks=[...new Set([...(week.tasks||[]),...ids])];
    for(const day of availableDays) {
      const current=plans[day]||{};
      const picked=tasks.filter((_,i)=>values['day_'+i]===day).map(task=>task.id);
      if(!picked.length&&!(current.tasks||[]).some(id=>ids.has(id))) continue;
      const next=[...(current.tasks||[]).filter(id=>!ids.has(id)),...picked];
      const active=next.filter(id=>data.tasks.some(t=>t.id===id&&open(t))).length;
      if(active>3) throw new Error('В '+day+' уже больше трёх активных приоритетов.');
      plans[day]={...current,tasks:next,...(picked.length?{declined:false}:{})};
    }
    return save('life',data);
  });
}

function planView() {
  const key=periodKey();
  const stored=savedPlan(key);
  const titles={day:'День',week:'Неделя',month:'Месяц'};
  const upcoming=(app.calendar.events||[]).filter(e=>e.days.some(d=>d>=today())).slice(0,8);
  const suggested=planSuggestions(key);
  const weekly=period==='week'&&key===periodKey(today())?app.dashboard.week.filter(slot=>slot.tasks.length).map(slot=>
    '<p><small>'+esc(slot.date)+'</small></p>'+slot.tasks.map(t=>taskLine(t)).join('')).join(''):'';
  const assigned=period==='week'?weekAssignments(key).filter(slot=>slot.tasks.length).map(slot=>
    '<p><small>'+esc(slot.day)+' · '+slot.tasks.reduce((n,t)=>n+(Number(t.minutes)||15),0)+' мин запланировано</small></p>'+
    slot.tasks.map(t=>taskLine(t)).join('')).join(''):'';
  const monthly=period==='month'?life().goals.filter(g=>g.status==='Активная').slice(0,3).map(g=>goalLine(g)).join(''):'';
  return '<h1>Планирование</h1><div class="row">'+Object.entries(titles).map(([v,label])=>button(label,'period',v,v===period?'primary':'')).join('')+
    '</div><div class="row section-title">'+button('← Назад','plan-shift','-1')+
    button('Текущий период','plan-shift','0')+button('Вперёд →','plan-shift','1')+
    '</div><div class="grid section-title">'+card(titles[period],'<p><small>'+esc(key)+'</small></p>'+
      (stored?.focus?'<p>'+esc(stored.focus)+'</p>':'')+(stored?.notes?'<p>'+esc(stored.notes)+'</p>':'')+
      ((stored?.tasks||[]).length?stored.tasks.map(id=>life().tasks.find(t=>t.id===id)).filter(Boolean).map((t,index)=>
        taskLine(t)+(index?button('Выше в плане','plan-raise',t.id):'')).join(''):'')+
      (stored?.declined?empty('На этот день план поставлен на паузу.'):'')+button('Редактировать план','plan-edit')+
      (period==='day'?button(stored?.declined?'Вернуть план дня':key===today()?'Сегодня без плана':'День без плана','plan-decline'):'')+
      (!stored?.declined&&period!=='month'&&suggested.length?button('Принять предложение','plan-accept'):'') )+
    (period==='week'?card('Распределение по дням',(assigned||empty('Пока ничего не распределено.'))+button('Распределить по дням','plan-distribute')):'')+
    card('Предложение',stored?.declined?empty('План дня на паузе.'):weekly||monthly||(suggested.length?suggested.map(t=>taskLine(t)).join(''):empty('Система пока не предложила задачи на этот период.')))+
    card('Предстоящие события',upcoming.length?upcoming.map(e=>'<p>'+esc(e.days[0]+' · '+e.title)+'</p>').join(''):empty('Событий для планирования пока нет.'))+'</div>';
}

function editPlan() {
  const key=periodKey();
  const stored=savedPlan(key)||{};
  const suggested=planSuggestions(key).map(t=>t.id);
  const valid=life().tasks.filter(t=>!t.done&&!['cancelled','delegated','archived'].includes(t.status));
  openForm('Редактировать план',field('Фокус','focus',stored.focus)+area('Что важно учесть','notes',stored.notes)+
    valid.map((t,i)=>check(t.title,'task_'+i,(stored.tasks||suggested).includes(t.id))).join(''),values=>{
    const data=structuredClone(life());
    const tasks=valid.filter((_,i)=>values['task_'+i]).map(t=>t.id);
    if(period==='day'&&tasks.length>3) throw new Error('Выбери не более трёх приоритетов.');
    (data.plans??={})[period==='week'?'week:'+key:key]={focus:values.focus,notes:values.notes,tasks};
    return save('life',data);
  });
}

function extraReport(index) {
  const end=today();
  const start=index===0?end:index===1?delta(end,-6):end.slice(0,7)+'-01';
  const published=life().notes.filter(n=>{
    const date=n.publish_on||n.date;
    return n.kind==='content'&&n.stage==='Опубликована'&&date>=start&&date<=end;
  });
  const projects=(life().projects||[]).filter(project=>project.status!=='Архив').map(project=>{
    const related=life().tasks.filter(task=>task.project_id===project.id);
    const completed=related.filter(task=>(task.completions?.length?task.completions:[task.completed_on])
      .some(date=>date>=start&&date<=end)).length;
    return {title:project.title,completed};
  }).filter(project=>project.completed>0).sort((a,b)=>b.completed-a.completed);
  return {start,end,published:published.length,projects};
}

function financeReport() {
  const rows=['connected','stale'].includes(app.finance.status)?app.finance.rows:[];
  if(!rows.length) return card('Финансовая сводка',empty('Сводка Google Таблиц пока недоступна.')+jump('Финансы'));
  const rubles=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB'});
  return card('Финансовая сводка',rows.map(r=>'<p>'+esc(r.label)+' · '+
    esc(typeof r.value==='number'?rubles.format(r.value):r.value)+' <small>'+esc(r.period)+'</small></p>').join('')+
    (app.finance.status==='stale'?empty('Последняя сохранённая копия.'):'' )+jump('Финансы'));
}

function reports() {
  return '<h1>Отчёты</h1><div class="grid">'+app.dashboard.reports.map((r,i)=>{
    const entries=[['Задач выполнено',r.completions],['Тренировок записано',r.workouts],['Дней с витаминами',r.vitamins],['Занятий посещено',r.attended],['Занятий по расписанию',r.lessons]];
    const stats=entries.map(([label,value])=>'<p>'+esc(label)+' · '+value+'</p>').join('')+
      Object.entries(r.averages).map(([k,o])=>'<p>'+esc(measurements[k])+' · '+esc(o.value)+' <small>('+o.days+' дн. с данными)</small></p>').join('');
    const goals=(r.goals||[]).map(g=>'<p>'+esc(g.title)+(g.progress==null?'': ' · '+Math.round(g.progress*100)+'%')+' <small>изменений: '+g.updates+'</small></p>').join('');
    const extra=extraReport(i);
    const projectRows=extra.projects.slice(0,5).map(project=>'<p>'+esc(project.title)+' · '+project.completed+'</p>').join('');
    const extended='<p>Публикаций за период · '+extra.published+'</p>'+
      (projectRows?'<h3>Выполненные задачи по проектам</h3>'+projectRows:'');
    return card(['Сегодня','Последние 7 дней','Месяц к текущей дате'][i],stats+extended+(goals?'<h3>Активные цели</h3>'+goals:'')+(r.review.length?'<h3>Пересмотреть</h3><ul class="list">'+r.review.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':''));
  }).join('')+financeReport()+'</div>';
}

const financeLabels={income:'Доходы',expenses:'Расходы',savings:'Накопления',bills:'Обязательные платежи',debt:'Долги',goal:'Цель накоплений'};
const financeKey='vdvasina-life.finance-summary';

function financeLocal() {
  try {return JSON.parse(localStorage.getItem(financeKey))||{};}
  catch {return {};}
}

function financeView() {
  const local=financeLocal();
  const sheetUrl=app.finance.url||local.sheet||'';
  const sheet=/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]+(?:[/?#]|$)/.test(sheetUrl)?sheetUrl:'';
  const synced=['connected','stale'].includes(app.finance.status);
  const rows=synced?app.finance.rows.map(r=>'<p>'+esc(r.label)+' <strong>'+esc(r.value)+'</strong> <small>'+esc(r.period)+'</small></p>'):
    Object.entries(financeLabels).filter(([key])=>Number.isFinite(local[key])).map(([key,title])=>
      '<p>'+esc(title)+' <strong>'+esc(new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB'}).format(local[key]))+'</strong></p>');
  const progress=!synced&&local.goal>0&&Number.isFinite(local.savings)?
    '<p>Цель накоплений · '+Math.round(local.savings/local.goal*100)+'%</p>':'';
  return '<h1>Финансы</h1>'+card('Сводка', (synced?empty(app.finance.status==='stale'?'Последняя сохранённая сводка Google Таблиц.':'Сводка Google Таблиц'):
    empty(app.finance.status==='waiting'?'Ожидается первая сводка Google Таблиц.':'Ручная сводка хранится только на этом устройстве.'))+
    (local.period&&!synced?'<p><small>'+esc(local.period)+'</small></p>':'')+
    (rows.join('')||empty('Суммы пока не добавлены.'))+progress+
    (sheet?'<p><a href="'+esc(sheet)+'" target="_blank" rel="noopener noreferrer">Открыть Google Таблицу</a></p>':'')+
    button('Настроить сводку','finance-edit'));
}

function editFinance() {
  const previous=financeLocal();
  openForm('Настроить финансовую сводку',
    field('Ссылка на Google Таблицу','sheet',previous.sheet,'url')+
    field('Месяц сводки','period',previous.period||today().slice(0,7),'month')+
    Object.entries(financeLabels).map(([key,label])=>field(label+', ₽',key,previous[key],'number',{min:0,step:'0.01'})).join(''),
    values=>{
      const sheet=values.sheet.trim();
      if(sheet&&!/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]+(?:[/?#]|$)/.test(sheet)) {
        throw new Error('Вставь ссылку на таблицу из Google Таблиц.');
      }
      const data={sheet,period:values.period};
      for(const key of Object.keys(financeLabels)) if(values[key]!=='') data[key]=Number(values[key]);
      localStorage.setItem(financeKey,JSON.stringify(data));
      return true;
    });
}

function settings() {
  const cfg=life().settings;
  return '<h1>Настройки</h1><div class="grid">'+card('Уведомления','<p>'+esc(cfg.timezone||'Europe/Moscow')+
    ' · '+esc(cfg.morning||'10:00')+' / '+esc(cfg.evening||'23:00')+'</p>'+button('Расписание и отдых','settings-edit'))+
    card('Данные','<div class="row">'+button('Скачать резервную копию','backup')+button('Импорт JSON','import-json')+button('Сводка для ChatGPT','assistant-export')+button('Обновить','refresh')+'</div>')+
    (app.github?card('Запись подключена','<p>GitHub · vdvasina-life</p><div class="row">'+button('Изменить ключ','github-key')+
      button('Удалить ключ из vdvasina life','github-forget')+'</div>')+
      card('Google Calendar',app.calendar.status==='not_connected'
        ?button('Подключить Google Calendar','calendar-connect')
        :button('Отключить календарь на этом устройстве','calendar-disconnect')):'')+'</div>';
}

function prepareImport(input) {
  const bundle=input?.life?.data??input?.life??input;
  const keys=['goals','projects','tasks','notes'];
  const incoming=Object.fromEntries(keys.map(key=>[key,[]]));
  let rejected=0;
  if(Array.isArray(input?.records)) {
    for(const entry of input.records) {
      if(!entry||typeof entry.title!=='string') {rejected++;continue;}
      const area=Array.isArray(entry.areas)?entry.areas.filter(x=>typeof x==='string').join(', '):'';
      const id=entry.id;
      if(entry.kind==='goal') incoming.goals.push({id,title:entry.title,area,status:'Запланированная',steps:[]});
      else if(entry.kind==='project') incoming.projects.push({id,title:entry.title,description:area,status:'Запланирован'});
      else if(['task_draft','habit','wishlist','desired_event','value','note'].includes(entry.kind)) {
        incoming.notes.push({id,value:entry.title,kind:entry.kind,stage:area});
      } else rejected++;
    }
  } else {
    if(!bundle||!keys.some(key=>Array.isArray(bundle[key]))) throw new Error('В файле нет поддерживаемых записей.');
    for(const key of keys) incoming[key]=Array.isArray(bundle[key])?bundle[key]:[];
  }
  const data=structuredClone(life());
  const counts={};
  let duplicates=0;
  for(const key of keys) {
    const target=data[key]??=[];
    const existing=new Set(target.map(item=>item.id));
    counts[key]=0;
    for(const item of incoming[key]) {
      const field=key==='notes'?'value':'title';
      if(!item||typeof item.id!=='string'||!item.id.trim()||typeof item[field]!=='string'||!item[field].trim()) {
        rejected++;continue;
      }
      if(existing.has(item.id)) {duplicates++;continue;}
      const textKeys=['description','deadline','date','start','snooze','area','reason','criterion','result','next',
        'notes','goal_id','project_id','status','kind','stage','category','created','completed_on','repeat_mode'];
      const entry={id:item.id,[field]:item[field]};
      for(const field of textKeys) if(typeof item[field]==='string') entry[field]=item[field];
      for(const field of ['target','measured','priority','repeat_days','deferrals','minutes','lead','repeat_anchor']) {
        if(typeof item[field]==='number'&&Number.isFinite(item[field])) entry[field]=item[field];
      }
      if(Array.isArray(item.repeat_weekdays)) entry.repeat_weekdays=item.repeat_weekdays.filter(day=>Number.isInteger(day)&&day>=1&&day<=7);
      if(typeof item.done==='boolean') entry.done=item.done;
      for(const field of ['steps','subtasks']) if(Array.isArray(item[field])) {
        entry[field]=item[field].filter(x=>x&&typeof x.title==='string').map(x=>({
          id:typeof x.id==='string'?x.id:crypto.randomUUID(),title:x.title,done:x.done===true
        }));
      }
      if(key==='goals'&&entry.status==='Активная') entry.status='Запланированная';
      if(key==='notes'&&entry.kind==='assistant') entry.kind='note';
      target.push(entry);
      existing.add(item.id);
      counts[key]++;
    }
  }
  return {data,counts,duplicates,rejected};
}

function importJson() {
  openForm('Импорт JSON','<p>Импорт добавляет цели, проекты, задачи и заметки. Записи с тем же ID сохраняются как есть.</p>'+
    '<label>Файл JSON<input name="import_file" type="file" accept=".json,application/json" required></label>'+
    '<div id="import-preview" aria-live="polite"></div>',null);
  const form=dialog.querySelector('form');
  const input=form.elements.namedItem('import_file');
  input.onchange=async()=>{
    const file=input.files[0];
    const preview=$('import-preview');
    try {
      if(!file||file.size>2*1024*1024) throw new Error('Выбери JSON-файл до 2 МБ.');
      const raw=JSON.parse(await file.text());
      if(input.files[0]!==file) return;
      const result=prepareImport(raw);
      const labels={goals:'Цели',projects:'Проекты',tasks:'Задачи',notes:'Заметки'};
      preview.innerHTML=Object.entries(result.counts).map(([key,count])=>'<p>'+labels[key]+' · '+count+'</p>').join('')+
        '<p>Совпали по ID · '+result.duplicates+'<br>Пропущены · '+result.rejected+'</p>'+
        (Object.values(result.counts).some(Boolean)?'<button type="button" class="primary">Добавить записи</button>':'');
      const commit=preview.querySelector('button');
      if(commit) commit.onclick=async()=>{
        commit.disabled=true;
        const latest=prepareImport(raw);
        if(await save('life',latest.data)){dialog.close();await refresh();}
        else commit.disabled=false;
      };
    } catch (error) {
      if(input.files[0]===file) preview.textContent=error instanceof SyntaxError?'Файл не является корректным JSON.':error.message;
    }
  };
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
  $('navigation').innerHTML=[...navigation,...desktopNavigation].map(p=>'<button '+(desktopNavigation.includes(p)?'class="desktop-nav" ':'')+'data-page="'+esc(p)+'" '+(p===page?'aria-current="page"':'')+(p==='+'?' class="plus" aria-label="Добавить"':'')+'>'+esc(p)+'</button>').join('');
  if (page==='Сегодня') view.innerHTML=home();
  if (page==='Задачи') {
    const active=life().tasks.filter(t=>!t.done&&!['cancelled','archived'].includes(t.status));
    const review=active.filter(t=>t.deferrals>=3 || (t.date&&t.date<today()) || (t.deadline&&t.deadline<today()));
    view.innerHTML='<div class="row spread"><h1>Задачи</h1>'+button('Новая задача','task-new',undefined,'primary')+'</div>'+
      (review.length?card('Пересмотр',review.map(t=>taskLine(t,true)).join('')):'')+
      '<div class="grid section-title">'+card('В списке',active.length?active.map(t=>taskLine(t,true)).join(''):empty('Список свободен.'))+
      card('Завершённые и отменённые',life().tasks.filter(t=>t.status!=='archived'&&(t.done||t.status==='cancelled')).map(t=>taskLine(t,true)).join('')||empty('История пока пуста.'))+'</div>'+
      '<details><summary>Архив задач</summary>'+(life().tasks.filter(t=>t.status==='archived').map(t=>taskLine(t,true)).join('')||empty('Архив пуст.'))+'</details>';
  }
  if(page==='Цели') {
    const goals=life().goals;
    const active=goals.filter(g=>g.status==='Активная');
    view.innerHTML='<div class="row spread"><h1>Цели</h1>'+button('Новая цель','goal-new',undefined,'primary')+'</div>'+
      (active.length>3?empty('Сейчас активны '+active.length+' целей. Можно оставить до трёх в фокусе.'):'')+
      '<div class="grid">'+goalStates.map(([key,title])=>
        card(title,goals.filter(g=>g.status===key).map(g=>goalLine(g,true)).join('')||empty('Пока пусто.'))).join('')+'</div>';
  }
  if(page==='Ещё') view.innerHTML='<h1>Ещё</h1><div class="row">'+['Входящие','Заметки','Трекеры','Проекты','Путешествия','База 2027','Планирование','Отчёты','Финансы','Блог','Хореография','Wishlist','Настройки'].map(jump).join('')+'</div>';
  if(page==='Входящие') view.innerHTML=inbox();
  if(page==='Заметки') {
    view.innerHTML=notesPage();
    $('note-search').onsubmit=event=>{event.preventDefault();noteQuery=new FormData(event.currentTarget).get('query');render();};
  }
  if(page==='Wishlist') view.innerHTML=wishlist();
  if(page==='Проекты') view.innerHTML=projectPage();
  if(page==='Путешествия') view.innerHTML=projectPage(true);
  if(page==='База 2027') view.innerHTML=personal2027();
  if(page==='Планирование') view.innerHTML=planView();
  if(page==='Отчёты') view.innerHTML=reports();
  if(page==='Настройки') view.innerHTML=settings();
  if(page==='Финансы') view.innerHTML=financeView();
  if(page==='Блог') view.innerHTML=blogView();
  if(page==='Хореография') view.innerHTML=danceView();
  if(page==='Трекеры') {
    view.innerHTML='<h1>Трекеры</h1><div class="row">'+button('Здоровье и спорт','tracker','winter',trackerTab==='winter'?'primary':'')+
      button('Учёба','tracker','study',trackerTab==='study'?'primary':'')+'</div>'+
      (trackerTab==='winter'?'<div class="row section-title">'+field('Дата для редактирования','health_date',selectedHealthDate||today(),'date',{max:today()})+
      button('Редактировать показатели','health-edit')+'</div>':
        '<details class="section-title"><summary>Учебные задачи</summary>'+
        life().tasks.filter(t=>t.category==='Университет и IT'&&!['archived','cancelled'].includes(t.status)).map(t=>taskLine(t,true)).join('')+
        button('Добавить учебную задачу','study-task')+'</details>')+'<div id="tracker"></div>'+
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
    select('Действие','operation',[['snooze','Перенести'],['cancel','Отменить'],['split','Разбить'],['backlog','В общую базу'],['priority','Изменить приоритет']])+
    select('Новый приоритет','priority',[[1,'Обычный'],[2,'Высокий'],[3,'Критичный']],task.priority??1)+
    field('Новая дата для переноса','until',delta(today(),1),'date')+
    area('Небольшие действия, по одному на строку','pieces'),v=>{
    const data=structuredClone(life());
    const t=data.tasks.find(x=>x.id===task.id);
    if(v.operation==='snooze') {
      if(!v.until||v.until<=today()) throw new Error('Выбери будущую дату.');
      t.snooze=v.until;
      if(t.date) t.date=v.until;
      t.deferrals=(t.deferrals||0)+1;
    } else if(v.operation==='priority') t.priority=Number(v.priority);
    else if(v.operation==='cancel') t.status='cancelled';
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
  if(action==='study-task') taskForm({category:'Университет и IT'});
  if(action==='task-new'||(action==='task-edit'&&t)) taskForm(t);
  if(action==='task-review'&&t) reviewTask(t);
  if(action==='task-done'&&t&&!writing) updateLife(data=>{
    const task=data.tasks.find(x=>x.id===id);
    completeTask(task,today());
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
  if(action==='content-new') contentForm();
  if(action==='content-edit') contentForm(life().notes.find(n=>n.id===id));
  if(action==='dance-new') projectForm({kind:'dance',description:'Хореография'});
  if(action==='wish-new') wishForm();
  if(action==='wish-edit') wishForm(life().notes.find(n=>n.id===id));
  if(action==='project-new') projectForm();
  if(action==='travel-new') projectForm({kind:'travel'});
  if(action==='project-edit') {
    const project=(life().projects||[]).find(p=>p.id===id);
    if(project) projectForm(project);
  }
  if(action==='project-task') {
    const project=(life().projects||[]).find(p=>p.id===id);
    if(project) taskForm({project_id:project.id,goal_id:project.goal_id});
  }
  if(action==='plain-note-new') noteForm({kind:'note'});
  if(action==='note-new'||action==='note-edit') noteForm(life().notes.find(x=>x.id===id));
  if(action==='tracker'&&!writing) {trackerTab=id;render();}
  if(action==='health-edit') trackEdit();
  if(action==='period') {period=id;render();}
  if(action==='finance-edit') editFinance();
  if(action==='plan-shift'&&!writing) {if(id==='0') planDate='';else shiftPlan(Number(id));render();}
  if(action==='plan-raise'&&!writing) updateLife(data=>{
    const tasks=data.plans?.[period==='week'?'week:'+periodKey():periodKey()]?.tasks;
    const index=tasks?.indexOf(id);
    if(index>0) [tasks[index-1],tasks[index]]=[tasks[index],tasks[index-1]];
  });
  if(action==='plan-distribute'&&!writing) distributeWeek();
  if(action==='plan-edit') editPlan();
  if(action==='plan-decline'&&!writing) updateLife(data=>{
    const key=periodKey();
    const plans=data.plans??={};
    const stored=plans[key]??={};
    stored.declined=!stored.declined;
  });
  if(action==='plan-accept'&&!writing) updateLife(data=>{
    const key=periodKey();
    const plans=data.plans??={};
    const stored=plans[period==='week'?'week:'+key:key]??={};
    const suggested=planSuggestions(key);
    stored.tasks=[...new Set(suggested.map(t=>t.id))];
    stored.declined=false;
  });
  if(action==='import-json') importJson();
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
  if(action==='assistant-export') {
    const goals=life().goals.filter(g=>g.status==='Активная').slice(0,3).map(g=>({title:g.title,next:g.next||'',progress:goalProgress(g)}));
    const tasks=app.dashboard.tasks.slice(0,3).map(t=>({title:t.title,minutes:t.minutes,deadline:t.deadline||null}));
    download('vdvasina-life-summary.json',{date:today(),goals,tasks,plan:life().plans?.[today()]?.focus||''});
  }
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
    openForm('С чего начать?',button('5 минут','starter-pick','5')+button('15 минут','starter-pick','15')+
      button('30 минут','starter-pick','30')+button('Мало сил','starter-pick','low')+button('Важное дело','starter-pick','important'),null);
  }
  if(action==='starter-pick') {
    const budget=id==='low'?5:id==='important'?30:Number(id);
    const candidates=[...app.dashboard.tasks].sort((a,b)=>id==='important'?
      (b.priority||1)-(a.priority||1):(a.minutes||15)-(b.minutes||15));
    const small=candidates.find(t=>(t.minutes||15)<=budget);
    const first=id==='important'?candidates[0]:(small||candidates[0]);
    const subtask=first?.subtasks?.find(x=>!x.done)?.title;
    const suggestion=subtask||(first&&(first.minutes||15)<=budget?first.title:
      first?'Открой материалы к задаче «'+first.title+'» и выбери первый шаг.':'Запиши одну мысль, которая сейчас занимает внимание.');
    openForm('Один маленький шаг','<p>'+esc(suggestion)+'</p>'+(first?'':button('Выгрузить мысль','note-new')),null);
  }
});
window.addEventListener('focus',()=>{if(app&&!writing&&!dialog.open&&page!=='Трекеры'&&!Object.keys(drafts).length)refresh();});
refresh();


window.addEventListener('beforeunload',event=>{if(writing||Object.keys(drafts).length){event.preventDefault();event.returnValue='';}});

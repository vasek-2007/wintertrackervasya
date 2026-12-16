const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');

const url='https://vasek-2007.github.io/vdvasina-life/life/';
const secret='local-test-placeholder';
const docs=Object.fromEntries(['life','study','days'].map(name=>[
  'data/'+name+'.json',JSON.parse(readFileSync(join(__dirname,'..','data',name+'.json'),'utf8'))
]));
const sha=bytes=>createHash('sha1').update(bytes).digest('hex');
const bytes=value=>Buffer.from(JSON.stringify(value));
let conflict=false;
let writes=0;

(async()=>{
  const {encryptCalendar}=await import(pathToFileURL(join(__dirname,'..','bot','calendar_snapshot.mjs')).href);
  const browser=await chromium.launch({executablePath:process.env.LIFE_CHROMIUM||undefined,headless:true});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.route('https://telegram.org/**', route=>route.abort());
    await page.route(url+'**',async route=>{
      const path=new URL(route.request().url()).pathname;
      const name=path.split('/').pop()||'index.html';
      const types={html:'text/html',css:'text/css',js:'text/javascript'};
      const kind=types[name.split('.').pop()];
      if(!kind)return route.abort();
      await route.fulfill({contentType:kind+'; charset=utf-8',body:readFileSync(join(__dirname,name))});
    });
    await page.route('https://api.github.com/**',async route=>{
      const request=route.request();
      const requestUrl=new URL(request.url());
      const prefix='/repos/vasek-2007/wintertrackervasya/contents/';
      assert(requestUrl.pathname.startsWith(prefix));
      assert.equal(request.headers().authorization,'Bearer '+secret);
      const path=requestUrl.pathname.slice(prefix.length);
      const current=path in docs?bytes(docs[path]):null;
      if(request.method()==='GET') {
        assert.equal(requestUrl.searchParams.get('ref'),'vdvasina-life');
        if(!current)return route.fulfill({status:404,json:{message:'not found'}});
        return route.fulfill({json:{sha:sha(current),content:current.toString('base64')}});
      }
      const body=request.postDataJSON();
      assert.equal(body.branch,'vdvasina-life');
      assert.equal(body.sha,current?sha(current):undefined);
      if(conflict)return route.fulfill({status:409,json:{message:'conflict'}});
      const replacement=Buffer.from(body.content,'base64');
      assert(!replacement.includes(secret));
      docs[path]=JSON.parse(replacement);
      if(path==='data/calendar-readers.json') {
        const {readers}=docs[path];
        assert.equal(readers.length,1);
        assert.equal(readers[0].key.d,undefined);
        const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',dateStyle:'short'}).format(new Date());
        docs['data/calendar.enc.json']=encryptCalendar(readers,[{
          start:date+'T14:00:00+03:00',end:date+'T15:00:00+03:00',summary:'Закрытое учебное событие'
        }]);
        assert(!bytes(docs['data/calendar.enc.json']).includes('Закрытое учебное событие'));
      } else writes++;
      return route.fulfill({json:{content:{sha:sha(bytes(docs[path]))}}});
    });

    await page.goto(url);
    await page.getByLabel('Ключ GitHub',{exact:true}).fill(secret);
    await page.getByRole('button',{name:'Сохранить ключ'}).click();
    await page.getByRole('heading',{name:'Сегодня',exact:true}).waitFor();
    assert.equal(writes,0);
    await page.getByRole('button',{name:'Цели',exact:true}).click();
    await page.getByRole('button',{name:'Новая цель'}).click();
    await page.getByLabel('Название',{exact:true}).fill('Регулярные публикации');
    await page.getByRole('dialog').getByRole('button',{name:'Сохранить',exact:true}).click();
    await page.getByRole('dialog').waitFor({state:'hidden'});
    await page.getByText('Регулярные публикации',{exact:true}).waitFor();
    assert.equal(writes,1);
    assert(docs['data/life.json'].goals.some(goal=>goal.title==='Регулярные публикации'));

    await page.reload();
    await page.getByRole('heading',{name:'Сегодня',exact:true}).waitFor();
    assert.equal(await page.getByLabel('Ключ GitHub',{exact:true}).count(),0);
    await page.getByRole('button',{name:'Цели',exact:true}).click();
    await page.getByText('Регулярные публикации',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Новая цель'}).click();
    await page.getByLabel('Название',{exact:true}).fill('Конкурентная запись');
    conflict=true;
    await page.getByRole('dialog').getByRole('button',{name:'Сохранить',exact:true}).click();
    await page.getByRole('status').getByText(/В GitHub уже есть изменения/).waitFor();
    assert.equal(writes,1);
    assert(!docs['data/life.json'].goals.some(goal=>goal.title==='Конкурентная запись'));
    await page.getByRole('button',{name:'Закрыть',exact:true}).click();
    await page.getByRole('button',{name:'Черновик',exact:true}).waitFor();
    await page.evaluate(value=>{
      localStorage.removeItem('vdvasina-life.github-key');
      localStorage.setItem('gh-tok',value);
    },secret);
    await page.reload();
    await page.getByRole('heading',{name:'Сегодня',exact:true}).waitFor();
    assert.equal(await page.getByLabel('Ключ GitHub',{exact:true}).count(),0);
    conflict=false;
    await page.getByRole('button',{name:'Подключить Google Calendar'}).click();
    await page.getByText('14:00 · Закрытое учебное событие',{exact:true}).waitFor();
    await page.reload();
    await page.getByText('14:00 · Закрытое учебное событие',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Ещё',exact:true}).click();
    await page.getByRole('button',{name:'Проекты',exact:true}).click();
    await page.getByRole('button',{name:'Новый проект'}).click();
    await page.getByLabel('Название проекта').fill('Проект для проверки');
    await page.getByRole('dialog').getByRole('button',{name:'Сохранить',exact:true}).click();
    await page.getByRole('button',{name:'Добавить задачу',exact:true}).click();
    await page.getByLabel('Задача',{exact:true}).fill('Первый шаг проекта');
    await page.getByRole('dialog').getByRole('button',{name:'Сохранить',exact:true}).click();
    await page.getByText('Первый шаг проекта',{exact:true}).waitFor();
    assert.equal(docs['data/life.json'].tasks.at(-1).project_id,docs['data/life.json'].projects.at(-1).id);
    await page.getByRole('button',{name:'Задачи',exact:true}).click();
    await page.locator('article').filter({hasText:'Первый шаг проекта'}).getByRole('button',{name:'Изменить',exact:true}).click();
    await page.getByRole('dialog').locator('select[name=status]').selectOption('archived');
    await page.getByRole('dialog').getByRole('button',{name:'Сохранить',exact:true}).click();
    await page.getByText('Архив задач',{exact:true}).click();
    await page.getByText('Первый шаг проекта',{exact:true}).waitFor();
    assert.equal(docs['data/life.json'].tasks.at(-1).status,'archived');
    await page.getByRole('button',{name:'Ещё',exact:true}).click();
    await page.getByRole('button',{name:'Планирование',exact:true}).click();
    await page.getByRole('button',{name:'Сегодня без плана'}).click();
    await page.getByText('План дня на паузе.',{exact:true}).waitFor();
    assert(Object.values(docs['data/life.json'].plans).some(plan=>plan.declined));
    await page.getByRole('button',{name:'Ещё',exact:true}).click();
    await page.getByRole('button',{name:'Настройки',exact:true}).click();
    await page.getByRole('button',{name:'Импорт JSON'}).click();
    const duplicate=docs['data/life.json'].goals[0].id;
    const profile={records:[{id:duplicate,kind:'goal',title:'Не заменять'},
      {id:'test-import-goal',kind:'goal',title:'Импортированная цель'},
      {id:'test-import-note',kind:'task_draft',title:'Черновик шага'}]};
    await page.locator('[name=import_file]').setInputFiles({name:'import.json',mimeType:'application/json',buffer:bytes(profile)});
    await page.getByText(/Совпали по ID · 1/).waitFor();
    await page.getByRole('button',{name:'Добавить записи'}).click();
    await page.getByRole('dialog').waitFor({state:'hidden'});
    assert.equal(docs['data/life.json'].goals.find(g=>g.id===duplicate).title,'Регулярные публикации');
    assert.equal(docs['data/life.json'].goals.find(g=>g.id==='test-import-goal').status,'Запланированная');
    assert.equal(docs['data/life.json'].notes.find(n=>n.id==='test-import-note').kind,'task_draft');
    await page.getByRole('button',{name:'Задачи',exact:true}).click();
    await page.getByRole('button',{name:'Новая задача',exact:true}).click();
    await page.getByLabel('Задача',{exact:true}).fill('Еженедельная проверка');
    await page.locator('select[name=repeat_mode]').selectOption('weekly');
    await page.getByRole('dialog').getByRole('button',{name:'Сохранить',exact:true}).click();
    await page.locator('article').filter({hasText:'Еженедельная проверка'}).getByRole('button',{name:'✓'}).click();
    await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Сохранено в GitHub'||
      document.querySelector('#status')?.textContent==='Запись подключена');
    const weekly=docs['data/life.json'].tasks.find(t=>t.title==='Еженедельная проверка');
    assert(weekly.start);
    assert.equal(Math.round((Date.parse(weekly.start)-Date.parse(weekly.completions[0]))/86400000),7);
    await page.getByRole('button',{name:'Ещё',exact:true}).click();
    await page.getByRole('button',{name:'Финансы',exact:true}).click();
    await page.getByRole('button',{name:'Настроить сводку'}).click();
    await page.locator('[name=sheet]').fill('https://docs.google.com/spreadsheets/d/example/edit');
    await page.locator('[name=savings]').fill('500');
    await page.locator('[name=goal]').fill('1000');
    const beforeFinance=writes;
    await page.getByRole('dialog').getByRole('button',{name:'Сохранить',exact:true}).click();
    await page.getByText('Цель накоплений · 50%',{exact:true}).waitFor();
    assert.equal(writes,beforeFinance);
    await page.getByRole('link',{name:'Открыть Google Таблицу'}).waitFor();
    await page.getByRole('button',{name:'Ещё',exact:true}).click();
    await page.getByRole('button',{name:'Блог',exact:true}).click();
    await page.getByRole('button',{name:'Добавить идею'}).click();
    await page.getByLabel('Идея или черновик').fill('Идея для видео');
    await page.getByRole('dialog').getByRole('button',{name:'Сохранить',exact:true}).click();
    await page.getByText('Идея для видео',{exact:true}).waitFor();
    assert.equal(docs['data/life.json'].notes.find(n=>n.value==='Идея для видео').kind,'content');
    await page.getByRole('button',{name:'Ещё',exact:true}).click();
    await page.getByRole('button',{name:'Хореография',exact:true}).click();
    await page.getByRole('heading',{name:'Хореография',exact:true}).waitFor();
    await page.getByRole('button',{name:'Ещё',exact:true}).click();
    await page.getByRole('button',{name:'Планирование',exact:true}).click();
    await page.getByRole('button',{name:'Вперёд →',exact:true}).click();
    await page.getByRole('button',{name:'Редактировать план',exact:true}).click();
    await page.getByLabel('Фокус',{exact:true}).fill('План на завтра');
    await page.getByRole('dialog').getByRole('button',{name:'Сохранить',exact:true}).click();
    await page.getByText('План на завтра',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Текущий период',exact:true}).click();
    assert.equal(await page.getByText('План на завтра',{exact:true}).count(),0);
    assert(Object.values(docs['data/life.json'].plans).some(plan=>plan.focus==='План на завтра'));
    await page.getByRole('button',{name:'Ещё',exact:true}).click();
    await page.getByRole('button',{name:'Отчёты',exact:true}).click();
    await page.getByText('Публикаций за период · 0',{exact:true}).first().waitFor();
    await page.getByRole('heading',{name:'Финансовая сводка',exact:true}).waitFor();
    await page.getByRole('button',{name:'Сегодня',exact:true}).click();
    await page.getByRole('button',{name:'Не знаю, с чего начать'}).click();
    await page.getByRole('button',{name:'5 минут',exact:true}).click();
    await page.getByRole('dialog',{name:'Один маленький шаг'}).waitFor();
    await page.getByRole('button',{name:'Закрыть',exact:true}).click();
    await page.getByRole('button',{name:'Ещё',exact:true}).click();
    await page.getByRole('button',{name:'Заметки',exact:true}).click();
    await page.getByRole('button',{name:'Новая заметка'}).click();
    await page.getByLabel('Что у тебя на уме?').fill('Новая свободная запись');
    await page.getByLabel('Заголовок',{exact:true}).fill('Пример заметки');
    await page.getByLabel('Теги',{exact:true}).fill('проверочный');
    await page.getByRole('dialog').getByRole('button',{name:'Сохранить',exact:true}).click();
    await page.getByLabel('Поиск по заметкам').fill('проверочный');
    await page.getByRole('button',{name:'Найти',exact:true}).click();
    await page.getByRole('heading',{name:'Пример заметки',exact:true}).waitFor();
    await page.setViewportSize({width:1280,height:900});
    await page.locator('#navigation').getByRole('button',{name:'База 2027'}).click();
    await page.getByRole('heading',{name:'База 2027',exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    console.log('GitHub Pages mode: credential remembered, branch and SHA enforced, goal persisted, conflict retained as draft, encrypted Google Calendar displayed.');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});

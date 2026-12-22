let tasks = [];
let filter = 'all';
let priority = 'low';
let taskColor = AppValidate.DEFAULT_TASK_COLOR;
let editingTaskId = null;

function showTaskFormError(message){
  const el = document.getElementById('taskFormError');
  if(!el) return;
  el.textContent = message || '';
}

function syncEndDateMin(){
  const start = document.getElementById('taskDateStart').value;
  const end = document.getElementById('taskDateEnd');
  if(!end) return;
  end.min = start || '';
}

function initDateInputs(){
  document.getElementById('taskDateStart').value = todayKey();
  document.getElementById('taskDateEnd').value   = '';
  syncEndDateMin();
  showTaskFormError('');
}

function setPriorityUI(next){
  priority = next;
  document.querySelectorAll('.prio-btn').forEach(b=>{
    const active = b.dataset.p === priority;
    b.className = 'prio-btn';
    if(active) b.classList.add(`act-${priority}`);
    b.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function setColorUI(color){
  taskColor = AppValidate.sanitizeTaskColor(color);
  document.querySelectorAll('.swatch').forEach(s=>{
    s.classList.remove('active');
    s.setAttribute('aria-checked','false');
    s.setAttribute('tabindex', '-1');
  });
  const match = document.querySelector(`.swatch[data-color="${taskColor}"]`);
  if(match) {
    match.classList.add('active');
    match.setAttribute('aria-checked','true');
    match.setAttribute('tabindex', '0');
  } else {
    const picker = document.getElementById('customColorPicker');
    picker.value = taskColor;
    const custom = picker.closest('.swatch');
    custom.classList.add('active');
    custom.setAttribute('aria-checked','true');
    custom.setAttribute('tabindex', '0');
  }
}

document.querySelectorAll('.prio-btn').forEach(btn=>{
  btn.addEventListener('click',()=> setPriorityUI(btn.dataset.p));
});

document.querySelectorAll('.flt-btn').forEach(btn=>{
  btn.setAttribute('aria-pressed', btn.classList.contains('active') ? 'true' : 'false');
  btn.addEventListener('click',()=>{
    filter = btn.dataset.f;
    document.querySelectorAll('.flt-btn').forEach(b=>{
      b.classList.remove('active');
      b.setAttribute('aria-pressed','false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed','true');
    renderTasks();
  });
});

function openCustomColorPicker(){
  const picker = document.getElementById('customColorPicker');
  if(!picker) return;
  if(typeof picker.showPicker === 'function') picker.showPicker();
  else picker.click();
}

function selectSwatch(sw){
  if(sw.classList.contains('swatch-custom')){
    openCustomColorPicker();
    return;
  }
  setColorUI(sw.dataset.color);
}

document.getElementById('customColorPicker').addEventListener('click', e => {
  e.stopPropagation();
});

document.querySelectorAll('.swatch').forEach(sw=>{
  sw.setAttribute('tabindex', sw.classList.contains('active') ? '0' : '-1');
  sw.addEventListener('click', e => {
    if(sw.classList.contains('swatch-custom') && e.target.id === 'customColorPicker') return;
    selectSwatch(sw);
  });
  sw.addEventListener('keydown', e => {
    const radios = [...document.querySelectorAll('.swatch')];
    const idx = radios.indexOf(sw);
    if(e.key === 'ArrowRight' || e.key === 'ArrowDown'){
      e.preventDefault();
      const next = radios[(idx + 1) % radios.length];
      next.focus();
      if(!next.classList.contains('swatch-custom')) selectSwatch(next);
    } else if(e.key === 'ArrowLeft' || e.key === 'ArrowUp'){
      e.preventDefault();
      const prev = radios[(idx - 1 + radios.length) % radios.length];
      prev.focus();
      if(!prev.classList.contains('swatch-custom')) selectSwatch(prev);
    } else if(e.key === 'Enter' || e.key === ' '){
      e.preventDefault();
      selectSwatch(sw);
    }
  });
});

document.getElementById('customColorPicker').addEventListener('input', function(){
  setColorUI(this.value);
});

document.getElementById('taskInput').addEventListener('keydown', e=>{ if(e.key==='Enter') addTask(); });
document.getElementById('taskDateStart').addEventListener('change', ()=>{
  syncEndDateMin();
  const end = document.getElementById('taskDateEnd').value;
  const start = document.getElementById('taskDateStart').value;
  if(AppValidate.isEndBeforeStart(start, end)){
    showTaskFormError('La fecha de fin no puede ser anterior a la fecha de inicio.');
  } else {
    showTaskFormError('');
  }
});
document.getElementById('taskDateEnd').addEventListener('change', ()=>{
  const end = document.getElementById('taskDateEnd').value;
  const start = document.getElementById('taskDateStart').value;
  if(AppValidate.isEndBeforeStart(start, end)){
    showTaskFormError('La fecha de fin no puede ser anterior a la fecha de inicio.');
  } else {
    showTaskFormError('');
  }
});

function loadTaskIntoForm(task) {
  editingTaskId = task.id;

  document.getElementById('taskInput').value       = task.text;
  document.getElementById('taskDesc').value        = task.desc || '';
  document.getElementById('taskDateStart').value   = task.startDate || task.dateKey || '';
  document.getElementById('taskDateEnd').value     = task.endDate   || '';
  syncEndDateMin();
  showTaskFormError('');

  setPriorityUI(task.priority || 'low');
  setColorUI(task.color || AppValidate.DEFAULT_TASK_COLOR);

  document.querySelector('.add-task-btn').textContent = '✓ Guardar';
  document.getElementById('addCardLabel').textContent = 'Editando tarea';

  const cancelBtn = document.getElementById('cancelEditBtn');
  if(cancelBtn) cancelBtn.style.display = 'inline-block';

  document.getElementById('taskInput').focus();
}

function cancelEdit() {
  editingTaskId = null;
  document.getElementById('taskInput').value     = '';
  document.getElementById('taskDesc').value      = '';
  document.getElementById('taskDateStart').value = todayKey();
  document.getElementById('taskDateEnd').value   = '';
  syncEndDateMin();
  showTaskFormError('');

  setPriorityUI('low');
  setColorUI(AppValidate.DEFAULT_TASK_COLOR);
  const picker = document.getElementById('customColorPicker');
  if(picker) picker.value = AppValidate.DEFAULT_TASK_COLOR;

  document.querySelector('.add-task-btn').textContent = '+ Agregar';
  document.getElementById('addCardLabel').textContent = 'Nueva tarea';

  const cancelBtn = document.getElementById('cancelEditBtn');
  if(cancelBtn) cancelBtn.style.display = 'none';
}

function addTask(){
  const input = document.getElementById('taskInput');
  const text  = input.value.trim();
  if(!text){ input.focus(); return; }

  const desc      = document.getElementById('taskDesc').value.trim();
  const startDate = document.getElementById('taskDateStart').value || todayKey();
  const endDate   = document.getElementById('taskDateEnd').value   || '';
  const color     = AppValidate.sanitizeTaskColor(taskColor);

  if(AppValidate.isEndBeforeStart(startDate, endDate)){
    showTaskFormError('La fecha de fin no puede ser anterior a la fecha de inicio.');
    document.getElementById('taskDateEnd').focus();
    return;
  }
  showTaskFormError('');

  if(editingTaskId !== null) {
    const t = tasks.find(t => t.id === editingTaskId);
    if(t) {
      t.text      = text;
      t.desc      = desc;
      t.priority  = priority;
      t.color     = color;
      t.startDate = startDate;
      t.dateKey   = startDate;
      t.endDate   = endDate || '';
      t.openEnded = !endDate;
    }
    cancelEdit();
  } else {
    tasks.unshift({
      id: Date.now(),
      text,
      desc,
      priority,
      color,
      done: false,
      created: Date.now(),
      dateKey: startDate,
      startDate,
      endDate: endDate || '',
      openEnded: !endDate,
    });
    cancelEdit();
  }

  AppData.saveTasks(tasks);
  renderTasks();
  renderCalendarIfOpen();
}

function toggleTask(id){
  const t = tasks.find(t=>t.id===id);
  if(t){ t.done=!t.done; AppData.saveTasks(tasks); renderTasks(); renderCalendarIfOpen(); }
}

function deleteTask(id){
  const t = tasks.find(t=>t.id===id);
  const label = t ? t.text : 'esta tarea';
  if(!confirm(`¿Eliminar la tarea «${label}»?`)) return;
  tasks = tasks.filter(t=>t.id!==id);
  if(editingTaskId === id) cancelEdit();
  AppData.saveTasks(tasks);
  renderTasks();
  renderCalendarIfOpen();
}

function renderCalendarIfOpen(){
  if(document.getElementById('tabCalendar').style.display !== 'none') renderCalendar();
}

function renderTasks(){
  const list = document.getElementById('taskList');

  let visible = tasks;
  if(filter==='pending') visible = tasks.filter(t=>!t.done);
  if(filter==='done')    visible = tasks.filter(t=>t.done);
  if(filter==='high')    visible = tasks.filter(t=>t.priority==='high');

  const total = tasks.length, done = tasks.filter(t=>t.done).length;
  document.getElementById('progBar').style.width = total ? `${done/total*100}%` : '0%';
  document.getElementById('progLabel').textContent = `${done} / ${total} completada${done!==1?'s':''}`;

  if(visible.length===0){
    list.innerHTML=`<div class="empty-state"><span class="big">☑</span><span>${
      filter==='done'?'Nada completado aún':
      filter==='high'?'Sin tareas de alta prioridad':
      'Sin tareas — ¡a por ello!'}</span></div>`;
    return;
  }

  const pw={high:3,med:2,low:1};
  const sorted=[...visible].sort((a,b)=>{
    if(a.done!==b.done) return a.done?1:-1;
    return (pw[b.priority]-pw[a.priority])||(b.id-a.id);
  });

  const pending   = sorted.filter(t=>!t.done);
  const completed = sorted.filter(t=>t.done);

  let html='';
  if(pending.length){
    if(completed.length) html+=`<div class="section-lbl">Pendientes — ${pending.length}</div>`;
    html+=pending.map(taskHTML).join('');
  }
  if(completed.length){
    html+=`<div class="section-lbl">Completadas — ${completed.length}</div>`;
    html+=completed.map(taskHTML).join('');
  }
  list.innerHTML=html;

  list.querySelectorAll('.task-check').forEach(el=>el.addEventListener('click',()=>toggleTask(+el.dataset.id)));
  list.querySelectorAll('.edit-btn').forEach(el=>el.addEventListener('click',()=>{
    const t = tasks.find(t=>t.id===+el.dataset.id);
    if(t) loadTaskIntoForm(t);
  }));
  list.querySelectorAll('.del-btn').forEach(el=>el.addEventListener('click',()=>deleteTask(+el.dataset.id)));
  list.querySelectorAll('.inline-color-picker').forEach(el=>el.addEventListener('input', function(){
    const t = tasks.find(t=>t.id===+this.dataset.id);
    if(!t) return;
    const color = AppValidate.sanitizeTaskColor(this.value);
    t.color = color;
    this.closest('.color-swatch-inline').style.background = color;
    this.closest('.task-item').querySelector('.task-color-bar').style.background = color;
    AppData.saveTasks(tasks);
    renderCalendarIfOpen();
  }));
}

function formatDateShort(k){
  if(!k) return '';
  const [y,m,d] = k.split('-');
  const MESES=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  return `${parseInt(d)} ${MESES[parseInt(m)-1]}`;
}

function taskHTML(t){
  const color = AppValidate.sanitizeTaskColor(t.color);
  const start = t.startDate || t.dateKey || '';
  const end   = t.endDate   || start;
  const isMulti = start && end && start !== end;
  const rangeLabel = start
    ? (isMulti ? `${formatDateShort(start)} → ${formatDateShort(end)}` : formatDateShort(start))
    : timeAgo(t.id);
  const checked = t.done ? 'true' : 'false';

  return `<div class="task-item ${t.done?'done':''}">
    <div class="task-color-bar" style="background:${color};opacity:${t.done?.4:1}"></div>
    <button type="button" class="task-check" data-id="${t.id}" aria-pressed="${checked}" aria-label="${t.done?'Marcar como pendiente':'Marcar como completada'}"><span class="check-mark"></span></button>
    <div class="prio-dot p-${esc(t.priority || 'low')}"></div>
    <div class="task-body">
      <span class="task-text">${esc(t.text)}</span>
      ${t.desc ? `<span class="task-desc">${esc(t.desc)}</span>` : ''}
    </div>
    <span class="task-range">${rangeLabel}</span>
    <label class="color-swatch-inline" title="Cambiar color" style="background:${color}">
      <input type="color" class="inline-color-picker" data-id="${t.id}" value="${color}" aria-label="Cambiar color de la tarea"/>
    </label>
    <button type="button" class="edit-btn" data-id="${t.id}" title="Editar" aria-label="Editar tarea">✎</button>
    <button type="button" class="del-btn" data-id="${t.id}" title="Eliminar" aria-label="Eliminar tarea">×</button>
  </div>`;
}

function esc(s){ return String(s || '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]); }

function timeAgo(ts){
  const m=Math.floor((Date.now()-ts)/60000);
  if(m<1) return 'ahora';
  if(m<60) return `${m}m`;
  const h=Math.floor(m/60);
  if(h<24) return `${h}h`;
  return `${Math.floor(h/24)}d`;
}

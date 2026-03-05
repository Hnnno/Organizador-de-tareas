let tasks = [];
let filter = 'all';
let priority = 'low';
let taskColor = '#3a7d44';
let editingTaskId = null;
function initDateInputs(){
  document.getElementById('taskDateStart').value = todayKey();
  document.getElementById('taskDateEnd').value   = '';
}

document.querySelectorAll('.prio-btn').forEach(btn=>{
  btn.addEventListener('click',()=>{
    priority = btn.dataset.p;
    document.querySelectorAll('.prio-btn').forEach(b=>{
      b.className='prio-btn';
      b.setAttribute('aria-pressed','false');
    });
    btn.classList.add(`act-${priority}`);
    btn.setAttribute('aria-pressed','true');
  });
});

document.querySelectorAll('.flt-btn').forEach(btn=>{
  btn.addEventListener('click',()=>{
    filter = btn.dataset.f;
    document.querySelectorAll('.flt-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    renderTasks();
  });
});
document.querySelectorAll('.swatch:not(.swatch-custom)').forEach(sw=>{
  sw.addEventListener('click',()=>{
    taskColor = sw.dataset.color;
    document.querySelectorAll('.swatch').forEach(s=>{
      s.classList.remove('active');
      s.setAttribute('aria-checked','false');
    });
    sw.classList.add('active');
    sw.setAttribute('aria-checked','true');
  });
});

document.getElementById('customColorPicker').addEventListener('input', function(){
  taskColor = this.value;
  document.querySelectorAll('.swatch').forEach(s=>{
    s.classList.remove('active');
    s.setAttribute('aria-checked','false');
  });
  const customSwatch = this.closest('.swatch');
  customSwatch.classList.add('active');
  customSwatch.setAttribute('aria-checked','true');
});

document.getElementById('taskInput').addEventListener('keydown', e=>{ if(e.key==='Enter') addTask(); });

function loadTaskIntoForm(task) {
  editingTaskId = task.id;

  document.getElementById('taskInput').value       = task.text;
  document.getElementById('taskDesc').value        = task.desc || '';
  document.getElementById('taskDateStart').value   = task.startDate || task.dateKey || '';
  document.getElementById('taskDateEnd').value     = task.endDate   || '';

  priority  = task.priority;
  taskColor = task.color || '#3a7d44';

  document.querySelectorAll('.prio-btn').forEach(b => {
    b.className = 'prio-btn';
    if(b.dataset.p === priority) b.classList.add(`act-${priority}`);
  });

  document.querySelectorAll('.swatch').forEach(s => s.classList.remove('active'));
  const match = document.querySelector(`.swatch[data-color="${taskColor}"]`);
  if(match) {
    match.classList.add('active');
  } else {
    const picker = document.getElementById('customColorPicker');
    picker.value = taskColor;
    picker.closest('.swatch').classList.add('active');
  }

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

  priority  = 'low';
  taskColor = '#3a7d44';

  document.querySelectorAll('.prio-btn').forEach(b => {
    b.className = 'prio-btn';
    if(b.dataset.p === 'low') b.classList.add('act-low');
  });
  document.querySelectorAll('.swatch').forEach(s => s.classList.remove('active'));
  const first = document.querySelector('.swatch:not(.swatch-custom)');
  if(first) first.classList.add('active');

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

  if(editingTaskId !== null) {
    const t = tasks.find(t => t.id === editingTaskId);
    if(t) {
      t.text      = text;
      t.desc      = desc;
      t.priority  = priority;
      t.color     = taskColor;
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
      color: taskColor,
      done: false,
      created: Date.now(),
      dateKey: startDate,
      startDate,
      endDate: endDate || '',
      openEnded: !endDate,
    });
    input.value = '';
    document.getElementById('taskDesc').value = '';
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
  tasks = tasks.filter(t=>t.id!==id);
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
    t.color = this.value;
    this.closest('.color-swatch-inline').style.background = this.value;
    this.closest('.task-item').querySelector('.task-color-bar').style.background = this.value;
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
  const color = t.color || 'var(--accent)';
  const start = t.startDate || t.dateKey || '';
  const end   = t.endDate   || start;
  const isMulti = start && end && start !== end;
  const rangeLabel = start
    ? (isMulti ? `${formatDateShort(start)} → ${formatDateShort(end)}` : formatDateShort(start))
    : timeAgo(t.id);

  return `<div class="task-item ${t.done?'done':''}">
    <div class="task-color-bar" style="background:${color};opacity:${t.done?.4:1}"></div>
    <div class="task-check" data-id="${t.id}"><div class="check-mark"></div></div>
    <div class="prio-dot p-${t.priority}"></div>
    <div class="task-body">
      <span class="task-text">${esc(t.text)}</span>
      ${t.desc ? `<span class="task-desc">${esc(t.desc)}</span>` : ''}
    </div>
    <span class="task-range">${rangeLabel}</span>
    <label class="color-swatch-inline" title="Cambiar color" style="background:${color}">
      <input type="color" class="inline-color-picker" data-id="${t.id}" value="${color}"/>
    </label>
    <button class="edit-btn" data-id="${t.id}" title="Editar">✎</button>
    <button class="del-btn" data-id="${t.id}" title="Eliminar">×</button>
  </div>`;
}

function esc(s){ return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]); }

function timeAgo(ts){
  const m=Math.floor((Date.now()-ts)/60000);
  if(m<1) return 'ahora';
  if(m<60) return `${m}m`;
  const h=Math.floor(m/60);
  if(h<24) return `${h}h`;
  return `${Math.floor(h/24)}d`;
}
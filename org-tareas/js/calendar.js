let calYear, calMonth;

function todayKey(){
  return AppValidate.todayKey();
}

function dateKey(y,m,d){
  return AppValidate.dateKey(y,m,d);
}

function dateFromKey(k){
  return AppValidate.dateFromKey(k);
}
function effectiveEnd(t, monthEnd) {
  return AppValidate.effectiveEnd(t, monthEnd, todayKey());
}

function keyInRange(k, start, end){
  return AppValidate.keyInRange(k, start, end);
}

function renderCalendar(){
  const now=new Date();
  if(calYear===undefined){ calYear=now.getFullYear(); calMonth=now.getMonth(); }

  const MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  document.getElementById('calTitle').textContent=`${MESES[calMonth]} ${calYear}`;

  const daysInMonth  = new Date(calYear, calMonth+1, 0).getDate();
  const firstDay     = new Date(calYear, calMonth, 1);
  const startOffset  = (firstDay.getDay()+6)%7;
  const today        = todayKey();
  const monthStart   = dateKey(calYear,calMonth,1);
  const monthEnd     = dateKey(calYear,calMonth,daysInMonth);
  const dayMap={};
  tasks.forEach(t=>{
    const start = t.startDate || t.dateKey || '';
    const end   = effectiveEnd(t, monthEnd);
    if(!start) return;
    for(let d=1;d<=daysInMonth;d++){
      const k=dateKey(calYear,calMonth,d);
      if(keyInRange(k,start,end)){
        if(!dayMap[k]) dayMap[k]={items:[]};
        dayMap[k].items.push(t);
      }
    }
  });
  document.getElementById('statTotal').textContent  = tasks.length;
  document.getElementById('statDone').textContent   = tasks.filter(t=>t.done).length;
  document.getElementById('statStreak').textContent = Object.keys(dayMap).length;

  const activeTasks = tasks.filter(t=>{
    const s=t.startDate||t.dateKey||'';
    const e=effectiveEnd(t, monthEnd);
    return s && dateFromKey(e)>=dateFromKey(monthStart) && dateFromKey(s)<=dateFromKey(monthEnd);
  });
  const lanes = AppValidate.assignCalendarLanes(activeTasks, monthEnd, today);
  const dayLaneMap={};
  lanes.forEach((lane,li)=>{
    lane.forEach(t=>{
      const s=t.startDate||t.dateKey||'';
      const e=effectiveEnd(t, monthEnd);
      for(let d=1;d<=daysInMonth;d++){
        const k=dateKey(calYear,calMonth,d);
        if(keyInRange(k,s,e)){
          if(!dayLaneMap[k]) dayLaneMap[k]=[];
          const isOpen     = t.openEnded || !t.endDate || t.endDate === '';
          const isFirstDay = k===s || (dateFromKey(s)<dateFromKey(monthStart) && d===1);
          const isLastDay  = !isOpen && (k===t.endDate || (dateFromKey(t.endDate)>dateFromKey(monthEnd) && d===daysInMonth));
          let seg = isFirstDay&&isLastDay ? 'solo' : isFirstDay ? 'start' : isLastDay ? 'end' : 'mid';
          dayLaneMap[k].push({t, seg, lane:li});
        }
      }
    });
  });
  const DAYS=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
  let html = DAYS.map(d=>`<div class="cal-dow">${d}</div>`).join('');

  for(let i=0;i<startOffset;i++) html+=`<div class="cal-day empty"></div>`;

  for(let d=1;d<=daysInMonth;d++){
    const k = dateKey(calYear,calMonth,d);
    const isToday = k===today;
    const bars = dayLaneMap[k]||[];
    const hasTasks = bars.length>0;
    const visibleBars = bars.slice(0,4);
    const extra = AppValidate.extraLaneCount(bars.length, 4);
    const barsHTML = visibleBars.map(({t,seg})=>{
      const color = AppValidate.sanitizeTaskColor(t.color);
      const opacity = t.done ? '0.45' : '1';
      return `<div class="cal-event-bar bar-${seg}" style="background:${color};opacity:${opacity}" title="${esc(t.text)}"></div>`;
    }).join('');
    const moreHTML = extra ? `<span class="cal-more">+${extra}</span>` : '';
    const label = hasTasks
      ? `${d} de ${MESES[calMonth]}, ${bars.length} tarea${bars.length!==1?'s':''}`
      : `${d} de ${MESES[calMonth]}`;

    if(hasTasks){
      html+=`<button type="button" class="cal-day ${isToday?'today':''} has-tasks" data-k="${k}" aria-label="${label}">
        <span class="day-num">${d}</span>
        <div class="cal-events">${barsHTML}${moreHTML}</div>
      </button>`;
    } else {
      html+=`<div class="cal-day ${isToday?'today':''}" aria-label="${label}">
        <span class="day-num">${d}</span>
        <div class="cal-events">${barsHTML}</div>
      </div>`;
    }
  }

  const grid = document.getElementById('calGrid');
  grid.innerHTML = html;

  if(grid._calClick) grid.removeEventListener('click', grid._calClick);
  grid._calClick = function(e){
    const cell = e.target.closest('.cal-day.has-tasks');
    if(!cell) return;
    const k       = cell.dataset.k;
    const tooltip = document.getElementById('dayTooltip');
    if(tooltip.classList.contains('visible') && tooltip.dataset.openDay === k){
      tooltip.classList.remove('visible');
      tooltip.dataset.openDay = '';
    } else {
      tooltip.dataset.openDay = k;
      showDayDetail(k, cell);
    }
  };
  grid.addEventListener('click', grid._calClick);
}

function showDayDetail(k, triggerEl){
  const tooltip = document.getElementById('dayTooltip');
  const content = document.getElementById('tooltipContent');
  const daysInMonth  = new Date(calYear, calMonth+1, 0).getDate();
  const monthEnd     = dateKey(calYear,calMonth,daysInMonth);

  const items = tasks.filter(t=>{
    const s=t.startDate||t.dateKey||'';
    if(!s) return false;
    const e = effectiveEnd(t, monthEnd);
    return keyInRange(k, s, e);
  });

  if(!items.length){ tooltip.classList.remove('visible'); return; }

  const [y,m,d] = k.split('-');
  const MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const label = `${parseInt(d)} de ${MESES[parseInt(m)-1]} de ${y}`;

  let html=`<h3>${label} · <span class="day-count">${items.length} tarea${items.length!==1?'s':''}</span></h3>`;
  items.forEach(t=>{
    const color   = AppValidate.sanitizeTaskColor(t.color);
    const start   = t.startDate||t.dateKey||'';
    const end     = t.endDate||'';
    const isMulti = end && start !== end;
    const range   = isMulti
      ? `<span class="day-task-range">${formatDateShort(start)} → ${formatDateShort(end)}</span>`
      : '';
    html+=`<div class="day-task ${t.done?'done-t':''}" role="listitem">
      <div class="day-task-dot" style="background:${color};opacity:${t.done?.5:1}"></div>
      <div class="day-task-body">
        <span>${esc(t.text)}${range}</span>
        ${t.desc ? `<span class="day-task-desc">${esc(t.desc)}</span>` : ''}
      </div>
      ${t.done?'<span class="day-task-done">✓</span>':''}
    </div>`;
  });

  content.innerHTML = html;
  tooltip.classList.add('visible');

  const wrap     = document.querySelector('.cal-grid-wrap');
  const wrapRect = wrap.getBoundingClientRect();
  const cellRect = triggerEl.getBoundingClientRect();
  const tipW     = 280;
  const tipH     = tooltip.offsetHeight || 180;
  const margin   = 6;

  let left = cellRect.left - wrapRect.left + cellRect.width / 2 - tipW / 2;
  let top  = cellRect.bottom - wrapRect.top + margin;

  left = Math.max(0, Math.min(left, wrapRect.width - tipW));
  if(top + tipH > wrapRect.height) top = cellRect.top - wrapRect.top - tipH - margin;

  tooltip.style.left = `${left}px`;
  tooltip.style.top  = `${top}px`;
}

function changeMonth(dir){
  calMonth += dir;
  if(calMonth<0){ calMonth=11; calYear--; }
  if(calMonth>11){ calMonth=0; calYear++; }
  const tooltip = document.getElementById('dayTooltip');
  if(tooltip){ tooltip.classList.remove('visible'); tooltip.dataset.openDay=''; }
  renderCalendar();
}
document.addEventListener('click', e=>{
  const tooltip = document.getElementById('dayTooltip');
  if(!tooltip || !tooltip.classList.contains('visible')) return;
  if(!tooltip.contains(e.target) && !e.target.closest('.cal-day')) {
    tooltip.classList.remove('visible');
    tooltip.dataset.openDay = '';
  }
});
document.addEventListener('keydown', e=>{
  if(e.key === 'Escape'){
    const tooltip = document.getElementById('dayTooltip');
    if(tooltip){ tooltip.classList.remove('visible'); tooltip.dataset.openDay=''; }
  }
});
document.getElementById('tooltipClose')?.addEventListener('click', ()=>{
  const tooltip = document.getElementById('dayTooltip');
  if(tooltip){ tooltip.classList.remove('visible'); tooltip.dataset.openDay=''; }
});

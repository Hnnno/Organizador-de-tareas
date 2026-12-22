function switchTab(tab, el){
  document.querySelectorAll('.tab-btn').forEach(b=>{
    b.classList.remove('active');
    b.setAttribute('aria-selected', 'false');
  });
  if(el){
    el.classList.add('active');
    el.setAttribute('aria-selected', 'true');
  } else if(tab === 'tasks' || tab === 'calendar'){
    const btn = document.querySelector(`.tab-btn[data-tab="${tab}"]`);
    if(btn){
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
    }
  }
  document.getElementById('tabTasks').style.display    = tab==='tasks'    ? '' : 'none';
  document.getElementById('tabCalendar').style.display = tab==='calendar' ? '' : 'none';
  document.getElementById('tabProfile').style.display  = tab==='profile'  ? '' : 'none';
  if(tab==='calendar') renderCalendar();
  if(tab==='profile')  renderProfile();
  closeAvatarMenu();
}

restoreSession();

function switchTab(tab, el){
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
  if(el) el.classList.add('active');
  document.getElementById('tabTasks').style.display    = tab==='tasks'    ? '' : 'none';
  document.getElementById('tabCalendar').style.display = tab==='calendar' ? '' : 'none';
  document.getElementById('tabProfile').style.display  = tab==='profile'  ? '' : 'none';
  if(tab==='calendar') renderCalendar();
  if(tab==='profile')  renderProfile();
  closeAvatarMenu();
}
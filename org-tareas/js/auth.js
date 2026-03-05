function switchAuthTab(tab){
  document.getElementById('tabLoginBtn').classList.toggle('active', tab==='login');
  document.getElementById('tabRegisterBtn').classList.toggle('active', tab==='register');
  document.getElementById('panelLogin').classList.toggle('active', tab==='login');
  document.getElementById('panelRegister').classList.toggle('active', tab==='register');
  document.getElementById('loginError').textContent='';
  document.getElementById('registerError').textContent='';
}

function handleLogin(){
  const user = document.getElementById('loginUser').value.trim();
  const pass = document.getElementById('loginPass').value;
  const err  = document.getElementById('loginError');
  err.style.color = 'var(--danger)';

  if(!user || !pass){ err.textContent='Completá los campos.'; return; }

  if(!AppData.validateUser(user, pass)){
    const exists = AppData.getUsers()[user] !== undefined;
    err.textContent = exists
      ? 'Contraseña incorrecta.'
      : 'Usuario no encontrado. ¿Querés crear una cuenta?';
    return;
  }

  err.textContent = '';
  launchApp(user);
}

function checkPasswordStrength(val){
  const rules = {
    len:     val.length >= 8,
    letter:  /[A-Za-z]/.test(val),
    num:     /[0-9]/.test(val),
    special: /[^A-Za-z0-9]/.test(val),
  };

  ['len','letter','num'].forEach(k => {
    const el = document.getElementById(`rule-${k}`);
    if(el) el.classList.toggle('ok', rules[k]);
  });
  const specEl = document.getElementById('rule-special');
  if(specEl) specEl.classList.toggle('ok', rules.special);

  const required = [rules.len, rules.letter, rules.num].filter(Boolean).length;
  const score = required + (rules.special ? 1 : 0);

  const fill  = document.getElementById('strengthFill');
  const label = document.getElementById('strengthLabel');
  const levels = [
    {pct:'0%',   color:'transparent', text:'—'},
    {pct:'33%',  color:'#c0392b',     text:'Débil'},
    {pct:'60%',  color:'#c07a2b',     text:'Regular'},
    {pct:'80%',  color:'#7aaa40',     text:'Buena'},
    {pct:'100%', color:'#3a7d44',     text:'Excelente'},
  ];
  const lvl = levels[Math.min(score, 4)];
  if(fill && label){
    fill.style.width      = val.length === 0 ? '0%' : lvl.pct;
    fill.style.background = lvl.color;
    label.textContent     = val.length === 0 ? '—' : lvl.text;
    label.style.color     = val.length === 0 ? 'var(--muted)' : lvl.color;
  }
  return rules;
}

function handleRegister(){
  const user  = document.getElementById('regUser').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const pass  = document.getElementById('regPass').value;
  const pass2 = document.getElementById('regPass2').value;
  const err   = document.getElementById('registerError');
  err.style.color = 'var(--danger)';

  if(!user)               { err.textContent='El nombre de usuario es obligatorio.'; return; }
  if(user.length < 3)     { err.textContent='El usuario debe tener al menos 3 caracteres.'; return; }
  if(!email)              { err.textContent='El Gmail es obligatorio.'; return; }
  if(!email.includes('@')){ err.textContent='Ingresá un correo válido.'; return; }
  if(!pass)               { err.textContent='Ingresá una contraseña.'; return; }

  const rules = checkPasswordStrength(pass);
  if(!rules.len)    { err.textContent='La contraseña debe tener al menos 8 caracteres.'; return; }
  if(!rules.letter) { err.textContent='La contraseña debe incluir al menos una letra.'; return; }
  if(!rules.num)    { err.textContent='La contraseña debe incluir al menos un número.'; return; }
  if(pass !== pass2){ err.textContent='Las contraseñas no coinciden.'; return; }

  const added = AppData.addUser(user, pass);
  if(!added){ err.textContent='Ese usuario ya existe. Elegí otro.'; return; }

  AppData.setUser(user);
  AppData.saveProfile({ email });
  AppData.clearUser();

  err.style.color  = 'var(--accent)';
  err.textContent  = `¡Cuenta creada! Bienvenido, ${user}.`;
  setTimeout(() => { err.textContent=''; launchApp(user); }, 700);
}

document.getElementById('loginPass').addEventListener('keydown', e => { if(e.key==='Enter') handleLogin(); });
document.getElementById('loginUser').addEventListener('keydown', e => { if(e.key==='Enter') document.getElementById('loginPass').focus(); });
document.getElementById('regPass2').addEventListener('keydown',  e => { if(e.key==='Enter') handleRegister(); });
document.getElementById('regEmail').addEventListener('keydown',  e => { if(e.key==='Enter') handleRegister(); });

function launchApp(user){
  currentUser = user;
  AppData.setUser(user);

  document.getElementById('loginScreen').style.display = 'none';
  const app = document.getElementById('app');
  app.style.display = 'flex';
  app.classList.add('visible');

  tasks = AppData.getTasks();

  let migrated = false;
  tasks.forEach(t => {
    if(t.openEnded === undefined) {
      const s = t.startDate || t.dateKey || '';
      t.openEnded = !t.endDate || t.endDate === '' || t.endDate === s;
      if(t.openEnded) t.endDate = '';
      migrated = true;
    }
  });
  if(migrated) AppData.saveTasks(tasks);

  updateTopbarUser();
  initDateInputs();
  renderTasks();
  renderCalendar();
}

function logout(){
  AppData.clearUser();
  currentUser = null;
  tasks = [];

  document.getElementById('app').style.display = 'none';
  document.getElementById('app').classList.remove('visible');
  document.getElementById('loginScreen').style.display = 'flex';

  ['loginPass','loginUser','regUser','regPass','regPass2','regEmail'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('loginError').textContent    = '';
  document.getElementById('registerError').textContent = '';

  switchAuthTab('login');
  switchTab('tasks', document.querySelector('.tab-btn'));
}
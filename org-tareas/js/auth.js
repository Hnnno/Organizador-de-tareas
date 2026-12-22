function switchAuthTab(tab){
  const loginBtn = document.getElementById('tabLoginBtn');
  const registerBtn = document.getElementById('tabRegisterBtn');
  loginBtn.classList.toggle('active', tab==='login');
  registerBtn.classList.toggle('active', tab==='register');
  loginBtn.setAttribute('aria-selected', tab==='login' ? 'true' : 'false');
  registerBtn.setAttribute('aria-selected', tab==='register' ? 'true' : 'false');
  document.getElementById('panelLogin').classList.toggle('active', tab==='login');
  document.getElementById('panelRegister').classList.toggle('active', tab==='register');
  document.getElementById('loginError').textContent='';
  document.getElementById('registerError').textContent='';
}

function cryptoWarning(){
  return 'Este navegador no permite proteger contraseñas en este contexto. Abrí la app en HTTPS o en localhost.';
}

let authBusy = false;

function setAuthBusy(busy){
  authBusy = busy;
  document.querySelectorAll('#loginScreen button, #loginScreen input').forEach(el => {
    el.disabled = busy;
  });
}

async function handleLogin(){
  if(authBusy) return;
  const user = AppValidate.normalizeUsername(document.getElementById('loginUser').value);
  const pass = document.getElementById('loginPass').value;
  const err  = document.getElementById('loginError');
  err.style.color = 'var(--danger)';

  if(!user || !pass){ err.textContent='Completá los campos.'; return; }

  if(!AppValidate.hasCryptoSubtle()){
    err.textContent = cryptoWarning();
    return;
  }

  setAuthBusy(true);
  try {
    await AppData.migrateLegacyData();
    const ok = await AppData.validateUser(user, pass);
    if(!ok){
      const exists = AppData.hasUser(user);
      err.textContent = exists
        ? 'Contraseña incorrecta.'
        : 'Usuario no encontrado. ¿Querés crear una cuenta?';
      return;
    }
    err.textContent = '';
    launchApp(user);
  } catch (e) {
    err.textContent = e && e.code === 'NO_CRYPTO_SUBTLE' ? cryptoWarning() : 'No se pudo iniciar sesión.';
  } finally {
    setAuthBusy(false);
  }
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
    {pct:'60%',  color:'#8a5418',     text:'Regular'},
    {pct:'80%',  color:'#2e6336',     text:'Buena'},
    {pct:'100%', color:'#2e6336',     text:'Excelente'},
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

async function handleRegister(){
  if(authBusy) return;
  const user  = AppValidate.normalizeUsername(document.getElementById('regUser').value);
  const email = document.getElementById('regEmail').value.trim();
  const pass  = document.getElementById('regPass').value;
  const pass2 = document.getElementById('regPass2').value;
  const err   = document.getElementById('registerError');
  err.style.color = 'var(--danger)';

  if(!user)               { err.textContent='El nombre de usuario es obligatorio.'; return; }
  if(user.length < 3)     { err.textContent='El usuario debe tener al menos 3 caracteres.'; return; }
  if(AppValidate.isReservedUsername(user)) { err.textContent='Ese nombre de usuario no está permitido.'; return; }
  if(!email)              { err.textContent='El Gmail es obligatorio.'; return; }
  if(!AppValidate.isValidEmail(email)){ err.textContent='Ingresá un correo válido.'; return; }
  if(!pass)               { err.textContent='Ingresá una contraseña.'; return; }

  const rules = checkPasswordStrength(pass);
  if(!rules.len)    { err.textContent='La contraseña debe tener al menos 8 caracteres.'; return; }
  if(!rules.letter) { err.textContent='La contraseña debe incluir al menos una letra.'; return; }
  if(!rules.num)    { err.textContent='La contraseña debe incluir al menos un número.'; return; }
  if(pass !== pass2){ err.textContent='Las contraseñas no coinciden.'; return; }

  if(!AppValidate.hasCryptoSubtle()){
    err.textContent = cryptoWarning();
    return;
  }

  setAuthBusy(true);
  let added;
  try {
    await AppData.migrateLegacyData();
    added = await AppData.addUser(user, pass);
  } catch (e) {
    err.textContent = e && e.code === 'NO_CRYPTO_SUBTLE' ? cryptoWarning() : 'No se pudo crear la cuenta.';
    setAuthBusy(false);
    return;
  }
  if(!added.ok){
    err.textContent = added.error || 'Ese usuario ya existe. Elegí otro.';
    setAuthBusy(false);
    return;
  }

  if(AppData.getUser()){
    err.style.color  = 'var(--accent)';
    err.textContent  = `¡Cuenta creada! Bienvenido, ${user}.`;
    setAuthBusy(false);
    return;
  }

  AppData.setUser(user);
  AppData.saveProfile({ email });
  AppData.clearUser();

  err.style.color  = 'var(--accent)';
  err.textContent  = `¡Cuenta creada! Bienvenido, ${user}.`;
  setTimeout(() => {
    setAuthBusy(false);
    if(AppData.getUser()) return;
    err.textContent='';
    launchApp(user);
  }, 700);
}

document.getElementById('loginPass').addEventListener('keydown', e => { if(e.key==='Enter') handleLogin(); });
document.getElementById('loginUser').addEventListener('keydown', e => { if(e.key==='Enter') document.getElementById('loginPass').focus(); });
document.getElementById('regPass2').addEventListener('keydown',  e => { if(e.key==='Enter') handleRegister(); });
document.getElementById('regEmail').addEventListener('keydown',  e => { if(e.key==='Enter') handleRegister(); });

function launchApp(user){
  const name = AppValidate.normalizeUsername(user);
  AppData.setUser(name);
  AppData.saveSession(name);

  document.getElementById('loginScreen').style.display = 'none';
  const app = document.getElementById('app');
  app.style.display = 'flex';
  app.classList.add('visible');

  tasks = AppData.getTasks();

  let migrated = false;
  tasks.forEach(t => {
    if(AppValidate.migrateTaskDates(t)) migrated = true;
    if(t.color) t.color = AppValidate.sanitizeTaskColor(t.color);
  });
  if(migrated) AppData.saveTasks(tasks);

  updateTopbarUser();
  initDateInputs();
  renderTasks();
  renderCalendar();
}

function resetTaskFilters(){
  filter = 'all';
  document.querySelectorAll('.flt-btn').forEach(btn => {
    const active = btn.dataset.f === 'all';
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function logout(){
  if(typeof cancelEdit === 'function') cancelEdit();
  resetTaskFilters();

  AppData.clearUser();
  AppData.clearSession();
  tasks = [];
  editingTaskId = null;

  document.getElementById('app').style.display = 'none';
  document.getElementById('app').classList.remove('visible');
  document.getElementById('loginScreen').style.display = 'flex';

  ['loginPass','loginUser','regUser','regPass','regPass2','regEmail'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('loginError').textContent    = '';
  document.getElementById('registerError').textContent = '';

  const userLabel = document.getElementById('userLabel');
  if(userLabel) userLabel.textContent = '';
  closeAvatarMenu();

  switchAuthTab('login');
  switchTab('tasks', document.querySelector('.tab-btn'));
}

async function restoreSession(){
  setAuthBusy(true);
  try {
    await AppData.migrateLegacyData();
    if(AppData.getUser()) return;
    const saved = AppData.getSession();
    if(saved && AppData.hasUser(saved)) launchApp(saved);
  } finally {
    if(!AppData.getUser()) setAuthBusy(false);
  }
}

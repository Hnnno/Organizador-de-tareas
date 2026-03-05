function updateTopbarUser(){
  const p           = AppData.getProfile();
  const displayName = p.nickname || currentUser;

  document.getElementById('userLabel').textContent = displayName;

  const avatarEl = document.getElementById('userAvatar');
  if(p.avatar){
    avatarEl.innerHTML = `<img src="${p.avatar}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;"/>`;
  } else {
    avatarEl.textContent = displayName[0].toUpperCase();
  }

  document.getElementById('avatarMenuName').textContent  = displayName;
  document.getElementById('avatarMenuEmail').textContent = p.email || 'Sin correo vinculado';
  const picEl = document.getElementById('avatarMenuPic');
  if(p.avatar){
    picEl.innerHTML = `<img src="${p.avatar}"/>`;
  } else {
    picEl.innerHTML = displayName[0].toUpperCase();
  }
}

function toggleAvatarMenu(){
  document.getElementById('avatarMenu').classList.toggle('open');
}
function closeAvatarMenu(){
  document.getElementById('avatarMenu').classList.remove('open');
}
function openProfile(){
  closeAvatarMenu();
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  switchTab('profile', null);
}

document.addEventListener('click', e => {
  const pill = document.querySelector('.user-pill');
  if(pill && !pill.contains(e.target)) closeAvatarMenu();
});

function renderProfile(){
  const p    = AppData.getProfile();
  const nick  = p.nickname || '';
  const email = p.email    || '';

  document.getElementById('pfDisplayName').textContent  = currentUser;
  document.getElementById('pfDisplayNick').textContent  = nick ? `@${nick}` : '';
  document.getElementById('pfDisplayEmail').textContent = email || 'Sin correo vinculado';

  const avatarDisplay = document.getElementById('pfAvatarDisplay');
  const avatarThumb   = document.getElementById('pfAvatarThumb');
  if(p.avatar){
    avatarDisplay.outerHTML = `<img id="pfAvatarDisplay" src="${p.avatar}" style="width:88px;height:88px;border-radius:50%;object-fit:cover;border:3px solid var(--border);"/>`;
    avatarThumb.innerHTML   = `<img src="${p.avatar}" style="width:100%;height:100%;object-fit:cover;"/>`;
  } else {
    const initials = (p.nickname || currentUser)[0].toUpperCase();
    const el = document.getElementById('pfAvatarDisplay');
    if(el.tagName === 'IMG'){
      el.outerHTML = `<div class="av-ph" id="pfAvatarDisplay">${initials}</div>`;
    } else {
      el.textContent = initials;
    }
    avatarThumb.textContent  = initials;
    avatarThumb.style.fontSize = '1.2rem';
  }

  document.getElementById('pfUsername').value     = currentUser;
  document.getElementById('pfNickname').value     = nick;
  document.getElementById('pfEmailCurrent').value = email;
  document.getElementById('pfEmailNew').value     = '';
  document.getElementById('pfEmailPass').value    = '';
  document.getElementById('emailError').textContent = '';
}

function saveNickname(){
  const nick = document.getElementById('pfNickname').value.trim();
  AppData.updateProfile({ nickname: nick });
  updateTopbarUser();
  renderProfile();
  showToast('toastNick');
}

function saveEmail(){
  const newEmail = document.getElementById('pfEmailNew').value.trim();
  const pass     = document.getElementById('pfEmailPass').value;
  const errEl    = document.getElementById('emailError');
  errEl.textContent = '';

  if(!newEmail)              { errEl.textContent = 'Ingresá un correo nuevo.'; return; }
  if(!newEmail.includes('@')) { errEl.textContent = 'Correo inválido.'; return; }
  if(!pass)                  { errEl.textContent = 'Ingresá tu contraseña para confirmar.'; return; }
  if(!AppData.validateUser(currentUser, pass)){ errEl.textContent = 'Contraseña incorrecta.'; return; }

  AppData.updateProfile({ email: newEmail });
  renderProfile();
  showToast('toastEmail');
}

function clearEmailForm(){
  document.getElementById('pfEmailNew').value   = '';
  document.getElementById('pfEmailPass').value  = '';
  document.getElementById('emailError').textContent = '';
}

function removeAvatar(){
  const p = AppData.getProfile();
  delete p.avatar;
  AppData.saveProfile(p);
  updateTopbarUser();
  renderProfile();
}

function showToast(id){
  const el = document.getElementById(id);
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2200);
}

document.getElementById('avatarFileInput').addEventListener('change', function(){
  const file = this.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    AppData.updateProfile({ avatar: e.target.result });
    updateTopbarUser();
    renderProfile();
    showToast('toastAvatar');
  };
  reader.readAsDataURL(file);
  this.value = '';
});
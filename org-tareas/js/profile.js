function currentUserName(){
  return AppData.getUser();
}

function safeInitial(name){
  const src = String(name || '?');
  return src[0] ? src[0].toUpperCase() : '?';
}

function setAvatarNode(el, avatar, initials, imgStyle){
  if(!el) return;
  el.replaceChildren();
  if(AppValidate.isSafeAvatarDataUrl(avatar)){
    const img = document.createElement('img');
    img.src = avatar;
    img.alt = '';
    if(imgStyle) img.setAttribute('style', imgStyle);
    el.appendChild(img);
  } else {
    el.textContent = initials;
  }
}

function showProfileNotice(message, isError){
  const el = document.getElementById('profileNotice');
  if(!el) return;
  el.textContent = message || '';
  el.style.color = isError ? 'var(--danger)' : 'var(--accent)';
}

function reportWriteResult(result, successToastId){
  if(result && result.ok === false){
    const quota = result.quota || (result.error && result.error.name === 'QuotaExceededError');
    showProfileNotice(
      quota
        ? 'No hay espacio suficiente en el almacenamiento local para guardar los cambios.'
        : 'No se pudieron guardar los cambios.',
      true
    );
    return false;
  }
  showProfileNotice('');
  if(successToastId) showToast(successToastId);
  return true;
}

function updateTopbarUser(){
  const p           = AppData.getProfile();
  const user        = currentUserName();
  const displayName = p.nickname || user;

  document.getElementById('userLabel').textContent = displayName;

  const avatarEl = document.getElementById('userAvatar');
  setAvatarNode(
    avatarEl,
    p.avatar,
    safeInitial(displayName),
    'width:100%;height:100%;border-radius:50%;object-fit:cover;'
  );

  document.getElementById('avatarMenuName').textContent  = displayName;
  document.getElementById('avatarMenuEmail').textContent = p.email || 'Sin correo vinculado';
  const picEl = document.getElementById('avatarMenuPic');
  setAvatarNode(picEl, p.avatar, safeInitial(displayName));
}

function toggleAvatarMenu(){
  const menu = document.getElementById('avatarMenu');
  const open = menu.classList.toggle('open');
  const avatar = document.getElementById('userAvatar');
  if(avatar) avatar.setAttribute('aria-expanded', open ? 'true' : 'false');
}
function closeAvatarMenu(){
  document.getElementById('avatarMenu').classList.remove('open');
  const avatar = document.getElementById('userAvatar');
  if(avatar) avatar.setAttribute('aria-expanded', 'false');
}
function openProfile(){
  closeAvatarMenu();
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.remove('active');
    b.setAttribute('aria-selected', 'false');
  });
  switchTab('profile', null);
}

document.addEventListener('click', e => {
  const pill = document.querySelector('.user-pill');
  if(pill && !pill.contains(e.target)) closeAvatarMenu();
});

function renderProfile(){
  const p    = AppData.getProfile();
  const user = currentUserName();
  const nick  = p.nickname || '';
  const email = p.email    || '';
  const initials = safeInitial(p.nickname || user);

  document.getElementById('pfDisplayName').textContent  = user;
  document.getElementById('pfDisplayNick').textContent  = nick ? `@${nick}` : '';
  document.getElementById('pfDisplayEmail').textContent = email || 'Sin correo vinculado';

  const wrap = document.querySelector('.profile-avatar-wrap');
  let avatarDisplay = document.getElementById('pfAvatarDisplay');
  const avatarThumb   = document.getElementById('pfAvatarThumb');

  if(AppValidate.isSafeAvatarDataUrl(p.avatar)){
    if(!avatarDisplay || avatarDisplay.tagName !== 'IMG'){
      const img = document.createElement('img');
      img.id = 'pfAvatarDisplay';
      img.alt = 'Foto de perfil';
      if(avatarDisplay) avatarDisplay.replaceWith(img);
      else if(wrap) wrap.insertBefore(img, wrap.firstChild);
      avatarDisplay = img;
    }
    avatarDisplay.src = p.avatar;
    setAvatarNode(avatarThumb, p.avatar, initials, 'width:100%;height:100%;object-fit:cover;');
  } else {
    if(avatarDisplay && avatarDisplay.tagName === 'IMG'){
      const ph = document.createElement('div');
      ph.className = 'av-ph';
      ph.id = 'pfAvatarDisplay';
      ph.textContent = initials;
      avatarDisplay.replaceWith(ph);
    } else if(avatarDisplay) {
      avatarDisplay.textContent = initials;
    }
    avatarThumb.replaceChildren();
    avatarThumb.textContent  = initials;
    avatarThumb.style.fontSize = '1.2rem';
  }

  document.getElementById('pfUsername').value     = user;
  document.getElementById('pfNickname').value     = nick;
  document.getElementById('pfEmailCurrent').value = email;
  document.getElementById('pfEmailNew').value     = '';
  document.getElementById('pfEmailPass').value    = '';
  document.getElementById('emailError').textContent = '';
}

function saveNickname(){
  const nick = document.getElementById('pfNickname').value.trim();
  const result = AppData.updateProfile({ nickname: nick });
  if(!reportWriteResult(result, 'toastNick')) return;
  updateTopbarUser();
  renderProfile();
}

async function saveEmail(){
  const newEmail = document.getElementById('pfEmailNew').value.trim();
  const pass     = document.getElementById('pfEmailPass').value;
  const errEl    = document.getElementById('emailError');
  const user     = currentUserName();
  errEl.textContent = '';

  if(!user)                  { errEl.textContent = 'No hay una sesión activa.'; return; }
  if(!newEmail)              { errEl.textContent = 'Ingresá un correo nuevo.'; return; }
  if(!AppValidate.isValidEmail(newEmail)) { errEl.textContent = 'Correo inválido.'; return; }
  if(!pass)                  { errEl.textContent = 'Ingresá tu contraseña para confirmar.'; return; }

  try {
    const ok = await AppData.validateUser(user, pass);
    if(!ok){ errEl.textContent = 'Contraseña incorrecta.'; return; }
  } catch (e) {
    errEl.textContent = 'No se pudo verificar la contraseña en este contexto.';
    return;
  }

  if(currentUserName() !== user){
    errEl.textContent = 'La sesión cambió. Volvé a intentar.';
    return;
  }

  const result = AppData.updateProfile({ email: newEmail });
  if(!reportWriteResult(result, 'toastEmail')) return;
  renderProfile();
}

function clearEmailForm(){
  document.getElementById('pfEmailNew').value   = '';
  document.getElementById('pfEmailPass').value  = '';
  document.getElementById('emailError').textContent = '';
}

function removeAvatar(){
  const p = AppData.getProfile();
  delete p.avatar;
  const result = AppData.saveProfile(p);
  if(!reportWriteResult(result)) return;
  updateTopbarUser();
  renderProfile();
}

function showToast(id){
  const el = document.getElementById(id);
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2200);
}

function resizeAvatarFile(file){
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const raw = reader.result;
      if(!AppValidate.isSafeAvatarDataUrl(raw) && !String(raw).startsWith('data:image/')){
        reject(new Error('El archivo no es una imagen válida.'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const max = 256;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const outType = file.type === 'image/png' || file.type === 'image/gif' || file.type === 'image/webp'
          ? 'image/png'
          : 'image/jpeg';
        const dataUrl = canvas.toDataURL(outType, 0.86);
        if(!AppValidate.isSafeAvatarDataUrl(dataUrl)){
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('No se pudo cargar la imagen.'));
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}

document.getElementById('avatarFileInput').addEventListener('change', async function(){
  const file = this.files[0];
  const user = currentUserName();
  this.value = '';
  if(!file) return;
  if(!user){
    showProfileNotice('No hay una sesión activa.', true);
    return;
  }
  if(!AppValidate.isAllowedImageType(file.type)){
    showProfileNotice('Solo se permiten imágenes PNG, JPG, WEBP o GIF.', true);
    return;
  }
  try {
    const avatar = await resizeAvatarFile(file);
    if(currentUserName() !== user){
      showProfileNotice('La sesión cambió. Volvé a intentar.', true);
      return;
    }
    const result = AppData.updateProfile({ avatar });
    if(!reportWriteResult(result, 'toastAvatar')) return;
    updateTopbarUser();
    renderProfile();
  } catch (e) {
    showProfileNotice(e.message || 'No se pudo actualizar la foto.', true);
  }
});

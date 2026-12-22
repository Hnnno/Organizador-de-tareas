const AppData = (() => {

  const KEYS = {
    users:   'tapp_users',
    tasks:   user => `tapp_${user}_tasks`,
    profile: user => `tapp_${user}_profile`,
    session: 'tapp_session',
  };

  const V = (typeof AppValidate !== 'undefined')
    ? AppValidate
    : (typeof require === 'function' ? require('./validate.js') : null);

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.warn(`[AppData] Error leyendo "${key}":`, e);
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return { ok: true };
    } catch (e) {
      console.error(`[AppData] Error escribiendo "${key}":`, e);
      return { ok: false, error: e, quota: e && (e.name === 'QuotaExceededError' || e.code === 22) };
    }
  }

  function remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.warn(`[AppData] Error eliminando "${key}":`, e);
    }
  }

  let _currentUser = null;
  let _lastWrite = { ok: true };

  function requireUser(method) {
    if (!_currentUser) throw new Error(`[AppData.${method}] No hay usuario activo.`);
  }

  function cryptoUnavailableResult() {
    return {
      ok: false,
      error: 'Este navegador no permite guardar contraseñas de forma segura en este contexto. Abrí la app en HTTPS o en localhost.',
      code: 'NO_CRYPTO_SUBTLE',
    };
  }

  return {

    setUser(user)    { _currentUser = user ? V.normalizeUsername(user) : null; },
    getUser()        { return _currentUser; },
    clearUser()      { _currentUser = null; },

    getLastWrite()   { return _lastWrite; },

    getUsers() {
      return V.toUserMap(read(KEYS.users, Object.create(null)));
    },

    saveUsers(users) {
      _lastWrite = write(KEYS.users, V.toUserMap(users));
      return _lastWrite;
    },

    hasUser(username) {
      const users = this.getUsers();
      const name = V.normalizeUsername(username);
      return Boolean(name) && Object.hasOwn(users, name);
    },

    async addUser(username, password) {
      const name = V.normalizeUsername(username);
      if (!V.isValidUsername(name)) return { ok: false, error: 'Nombre de usuario no válido.' };
      if (!V.hasCryptoSubtle()) return cryptoUnavailableResult();

      const users = this.getUsers();
      if (Object.hasOwn(users, name)) return { ok: false, error: 'Ese usuario ya existe. Elegí otro.' };

      users[name] = await V.hashPassword(password);
      const saved = this.saveUsers(users);
      if (!saved.ok) return saved;
      return { ok: true, username: name };
    },

    async validateUser(username, password) {
      const name = V.normalizeUsername(username);
      const users = this.getUsers();
      if (!name || !Object.hasOwn(users, name)) return false;
      if (!V.hasCryptoSubtle() && V.isHashedPassword(users[name])) {
        const err = new Error(cryptoUnavailableResult().error);
        err.code = 'NO_CRYPTO_SUBTLE';
        throw err;
      }

      const stored = users[name];
      const matches = await V.verifyPassword(password, stored);
      if (!matches) return false;

      if (typeof stored === 'string') {
        if (!V.hasCryptoSubtle()) {
          const err = new Error(cryptoUnavailableResult().error);
          err.code = 'NO_CRYPTO_SUBTLE';
          throw err;
        }
        users[name] = await V.hashPassword(password);
        this.saveUsers(users);
      }
      return true;
    },

    getTasks() {
      requireUser('getTasks');
      return read(KEYS.tasks(_currentUser), []);
    },

    saveTasks(tasks) {
      requireUser('saveTasks');
      _lastWrite = write(KEYS.tasks(_currentUser), tasks);
      return _lastWrite;
    },

    getProfile() {
      requireUser('getProfile');
      return read(KEYS.profile(_currentUser), {});
    },

    saveProfile(profile) {
      requireUser('saveProfile');
      _lastWrite = write(KEYS.profile(_currentUser), profile);
      return _lastWrite;
    },

    updateProfile(changes) {
      const profile = this.getProfile();
      return this.saveProfile({ ...profile, ...changes });
    },

    clearUserData() {
      requireUser('clearUserData');
      remove(KEYS.tasks(_currentUser));
      remove(KEYS.profile(_currentUser));
    },

    saveSession(user) {
      const name = V.normalizeUsername(user);
      try {
        if (name) sessionStorage.setItem(KEYS.session, name);
        else sessionStorage.removeItem(KEYS.session);
      } catch (e) {
        console.warn('[AppData] No se pudo persistir la sesión:', e);
      }
    },

    getSession() {
      try {
        const raw = sessionStorage.getItem(KEYS.session);
        return raw ? V.normalizeUsername(raw) : null;
      } catch (e) {
        return null;
      }
    },

    clearSession() {
      try {
        sessionStorage.removeItem(KEYS.session);
      } catch (e) {
        console.warn('[AppData] No se pudo limpiar la sesión:', e);
      }
    },

  };
})();

function getCurrentUser() {
  return AppData.getUser();
}

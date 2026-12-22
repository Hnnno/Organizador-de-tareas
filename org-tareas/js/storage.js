const AppData = (() => {

  const KEYS = {
    users:   'tapp_users',
    tasks:   user => `tapp_${user}_tasks`,
    profile: user => `tapp_${user}_profile`,
    session: 'tapp_session',
    migrated: 'tapp_migrated',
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

  function readRaw(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      console.warn(`[AppData] Error leyendo "${key}":`, e);
      return null;
    }
  }

  function parseArrayStrict(raw) {
    if (raw == null || raw === '') return [];
    const value = JSON.parse(raw);
    if (!Array.isArray(value)) throw new Error('Las tareas guardadas no son una lista.');
    return value;
  }

  function parseObjectStrict(raw) {
    if (raw == null || raw === '') return {};
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('El perfil guardado no es un objeto.');
    }
    return value;
  }

  function mergeTasks(keys) {
    const seen = new Set();
    const merged = [];
    keys.forEach(key => {
      const raw = readRaw(KEYS.tasks(key));
      if (raw != null && !canParseKind('tasks', raw)) return;
      parseArrayStrict(raw).forEach(task => {
        const id = task && task.id != null ? `id:${task.id}` : JSON.stringify(task);
        if (seen.has(id)) return;
        seen.add(id);
        merged.push(task);
      });
    });
    return merged;
  }

  function mergeProfiles(preferredKey, otherKeys) {
    const merged = {};
    otherKeys.forEach(key => {
      const raw = readRaw(KEYS.profile(key));
      if (raw != null && !canParseKind('profile', raw)) return;
      Object.assign(merged, parseObjectStrict(raw));
    });
    const preferredRaw = readRaw(KEYS.profile(preferredKey));
    if (preferredRaw == null || canParseKind('profile', preferredRaw)) {
      Object.assign(merged, parseObjectStrict(preferredRaw));
    }
    return merged;
  }

  function canParseKind(kind, raw) {
    try {
      if (kind === 'tasks') parseArrayStrict(raw);
      else parseObjectStrict(raw);
      return true;
    } catch (e) {
      return false;
    }
  }

  function clearLegacyData(name, kind) {
    legacyUsernames(name).forEach(user => remove(KEYS[kind](user)));
  }

  function migratedUsers() {
    const raw = read(KEYS.migrated, {});
    return raw && typeof raw === 'object' ? raw : {};
  }

  function markMigrated(name) {
    const current = migratedUsers();
    current[name] = true;
    write(KEYS.migrated, current);
  }

  function migrateUserData(originalKeys, preferredKey, name) {
    try {
      const ready = Boolean(migratedUsers()[name]);
      const lowerTasks = readRaw(KEYS.tasks(name));
      const lowerProfile = readRaw(KEYS.profile(name));
      const ordered = [preferredKey, ...originalKeys.filter(key => key !== preferredKey)];

      const validTaskSources = ordered.filter(key => {
        const raw = readRaw(KEYS.tasks(key));
        return raw != null && canParseKind('tasks', raw);
      });
      const validProfileSources = ordered.filter(key => {
        const raw = readRaw(KEYS.profile(key));
        return raw != null && canParseKind('profile', raw);
      });
      const hasTaskData = ordered.some(key => readRaw(KEYS.tasks(key)) != null);
      const hasProfileData = ordered.some(key => readRaw(KEYS.profile(key)) != null);

      if (!(ready && lowerTasks != null && canParseKind('tasks', lowerTasks))) {
        if (hasTaskData && validTaskSources.length === 0) return false;
        if (validTaskSources.length) {
          const tasksWrite = write(KEYS.tasks(name), mergeTasks(validTaskSources));
          if (!tasksWrite.ok) return false;
        }
      }

      if (!(ready && lowerProfile != null && canParseKind('profile', lowerProfile))) {
        if (hasProfileData && validProfileSources.length === 0) return false;
        if (validProfileSources.length) {
          const preferred = validProfileSources.includes(preferredKey) ? preferredKey : validProfileSources[0];
          const profileWrite = write(
            KEYS.profile(name),
            mergeProfiles(preferred, validProfileSources.filter(key => key !== preferred))
          );
          if (!profileWrite.ok) return false;
        }
      }

      originalKeys.forEach(key => {
        if (key === name) return;
        remove(KEYS.tasks(key));
        remove(KEYS.profile(key));
      });
      markMigrated(name);
      return true;
    } catch (e) {
      console.warn('[AppData] No se pudieron migrar los datos de usuario:', e);
      return false;
    }
  }

  function legacyUsernames(name) {
    const found = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        const match = key && key.match(/^tapp_(.+)_(tasks|profile)$/);
        if (!match) continue;
        if (V.normalizeUsername(match[1]) === name && match[1] !== name && !found.includes(match[1])) {
          found.push(match[1]);
        }
      }
    } catch (e) {
      console.warn('[AppData] No se pudieron listar claves legacy:', e);
    }
    return found;
  }

  function readUserValue(kind, fallback) {
    const name = _currentUser;
    const primary = KEYS[kind](name);
    const primaryRaw = readRaw(primary);
    const primaryOk = primaryRaw != null && canParseKind(kind, primaryRaw);
    const legacy = legacyUsernames(name);
    const pendingMerge = legacy.length > 0 && !migratedUsers()[name];

    if (primaryOk && !pendingMerge) return read(primary, fallback);

    const keys = [];
    if (primaryOk) keys.push(name);
    legacy.forEach(user => keys.push(user));
    if (!keys.length) return primaryRaw != null ? read(primary, fallback) : fallback;

    if (kind === 'tasks') return mergeTasks(keys);
    const preferred = primaryOk ? name : keys[0];
    return mergeProfiles(preferred, keys.filter(key => key !== preferred));
  }

  function sameCredential(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    return a.algo === b.algo && a.salt === b.salt && a.hash === b.hash;
  }

  let _currentUser = null;
  let _lastWrite = { ok: true };
  let _usersWrite = Promise.resolve();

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

  function withUsersLock(fn) {
    const run = _usersWrite.then(fn, fn);
    _usersWrite = run.then(() => undefined, () => undefined);
    return run;
  }

  function migrateLegacyStorage() {
    const raw = read(KEYS.users, null);
    if (!raw || typeof raw !== 'object') return V.toUserMap(raw);

    const groups = Object.create(null);
    Object.keys(raw).forEach(key => {
      const name = V.normalizeUsername(key);
      if (!name || V.isReservedUsername(name)) return;
      if (!groups[name]) groups[name] = [];
      groups[name].push(key);
    });

    const next = Object.create(null);
    let changed = Object.keys(raw).length !== Object.keys(groups).length;

    Object.keys(groups).forEach(name => {
      const keys = groups[name];
      const preferredKey = keys.includes(name) ? name : keys[0];
      const legacyNames = legacyUsernames(name);
      const dataKeys = [...new Set([...keys, name, ...legacyNames])];
      const needsDataMigration = keys.some(key => key !== name) || keys.length > 1 || legacyNames.length > 0;
      if (needsDataMigration) {
        const migrated = migrateUserData(dataKeys, preferredKey, name);
        if (!migrated) {
          keys.forEach(key => { next[key] = raw[key]; });
          return;
        }
        changed = true;
      }
      next[name] = raw[preferredKey];
      if (preferredKey !== name || keys.length > 1) changed = true;
    });

    if (Object.hasOwn(next, 'admin') && next.admin === '1234') {
      delete next.admin;
      remove(KEYS.tasks('admin'));
      remove(KEYS.profile('admin'));
      changed = true;
    }

    if (changed) write(KEYS.users, next);
    return V.toUserMap(read(KEYS.users, next));
  }

  return {

    setUser(user)    { _currentUser = user ? V.normalizeUsername(user) : null; },
    getUser()        { return _currentUser; },
    clearUser()      { _currentUser = null; },

    getLastWrite()   { return _lastWrite; },

    getUsers() {
      return migrateLegacyStorage();
    },

    saveUsers(users) {
      migrateLegacyStorage();
      const stored = read(KEYS.users, Object.create(null));
      const next = V.toUserMap(users);
      Object.keys(stored || {}).forEach(key => {
        const name = V.normalizeUsername(key);
        if (!name || key === name) return;
        if (legacyUsernames(name).length === 0) return;
        const updated = Object.hasOwn(next, name) ? next[name] : stored[key];
        delete next[name];
        next[key] = updated;
      });
      _lastWrite = write(KEYS.users, next);
      return _lastWrite;
    },

    hasUser(username) {
      const users = this.getUsers();
      const name = V.normalizeUsername(username);
      return Boolean(name) && Object.hasOwn(users, name);
    },

    async migrateLegacyData() {
      migrateLegacyStorage();
      const users = this.getUsers();
      if (!Object.hasOwn(users, 'admin')) return;
      const stored = users.admin;
      let isDefault = stored === '1234';
      if (!isDefault && V.isHashedPassword(stored) && V.hasCryptoSubtle()) {
        isDefault = await V.verifyPassword('1234', stored);
      }
      if (!isDefault) return;
      await withUsersLock(async () => {
        const latest = this.getUsers();
        if (!Object.hasOwn(latest, 'admin')) return;
        if (!sameCredential(latest.admin, stored)) return;
        delete latest.admin;
        this.saveUsers(latest);
        remove(KEYS.tasks('admin'));
        remove(KEYS.profile('admin'));
      });
    },

    async addUser(username, password) {
      const name = V.normalizeUsername(username);
      if (!V.isValidUsername(name)) return { ok: false, error: 'Nombre de usuario no válido.' };
      if (!V.hasCryptoSubtle()) return cryptoUnavailableResult();

      return withUsersLock(async () => {
        const users = this.getUsers();
        if (Object.hasOwn(users, name)) return { ok: false, error: 'Ese usuario ya existe. Elegí otro.' };

        const hashed = await V.hashPassword(password);
        const latest = this.getUsers();
        if (Object.hasOwn(latest, name)) return { ok: false, error: 'Ese usuario ya existe. Elegí otro.' };
        latest[name] = hashed;
        const saved = this.saveUsers(latest);
        if (!saved.ok) return saved;
        return { ok: true, username: name };
      });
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
        const hashed = await V.hashPassword(password);
        await withUsersLock(async () => {
          const latest = this.getUsers();
          if (Object.hasOwn(latest, name) && typeof latest[name] === 'string') {
            latest[name] = hashed;
            this.saveUsers(latest);
          }
        });
      }
      return true;
    },

    getTasks() {
      requireUser('getTasks');
      return readUserValue('tasks', []);
    },

    saveTasks(tasks) {
      requireUser('saveTasks');
      _lastWrite = write(KEYS.tasks(_currentUser), tasks);
      if (_lastWrite.ok) {
        clearLegacyData(_currentUser, 'tasks');
        markMigrated(_currentUser);
      }
      return _lastWrite;
    },

    getProfile() {
      requireUser('getProfile');
      return readUserValue('profile', {});
    },

    saveProfile(profile) {
      requireUser('saveProfile');
      _lastWrite = write(KEYS.profile(_currentUser), profile);
      if (_lastWrite.ok) {
        clearLegacyData(_currentUser, 'profile');
        markMigrated(_currentUser);
      }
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

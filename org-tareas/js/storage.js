const AppData = (() => {

  const KEYS = {
    users:   'tapp_users',
    tasks:   user => `tapp_${user}_tasks`,
    profile: user => `tapp_${user}_profile`,
  };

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
    } catch (e) {
      console.error(`[AppData] Error escribiendo "${key}":`, e);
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

  function requireUser(method) {
    if (!_currentUser) throw new Error(`[AppData.${method}] No hay usuario activo.`);
  }

  // API
  return {

    setUser(user)    { _currentUser = user || null; },
    getUser()        { return _currentUser; },
    clearUser()      { _currentUser = null; },

    getUsers()       { return read(KEYS.users, { admin: '1234' }); },
    saveUsers(users) { write(KEYS.users, users); },

    addUser(username, password) {
      const users = this.getUsers();
      if (users[username]) return false;
      users[username] = password;
      this.saveUsers(users);
      return true;
    },

    validateUser(username, password) {
      const users = this.getUsers();
      return users[username] === password;
    },

    getTasks() {
      requireUser('getTasks');
      return read(KEYS.tasks(_currentUser), []);
    },

    saveTasks(tasks) {
      requireUser('saveTasks');
      write(KEYS.tasks(_currentUser), tasks);
    },

    getProfile() {
      requireUser('getProfile');
      return read(KEYS.profile(_currentUser), {});
    },

    saveProfile(profile) {
      requireUser('saveProfile');
      write(KEYS.profile(_currentUser), profile);
    },

    updateProfile(changes) {
      const profile = this.getProfile();
      this.saveProfile({ ...profile, ...changes });
    },

    clearUserData() {
      requireUser('clearUserData');
      remove(KEYS.tasks(_currentUser));
      remove(KEYS.profile(_currentUser));
    },

  };
})();

let currentUser = null;
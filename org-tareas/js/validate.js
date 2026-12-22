(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AppValidate = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  const DEFAULT_TASK_COLOR = '#3a7d44';
  const AVATAR_DATA_URL_RE = /^data:image\/(png|jpe?g|webp|gif);base64,/i;
  const TASK_COLOR_RE = /^#[0-9a-f]{6}$/i;
  const EMAIL_RE = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
  const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
  const RESERVED_USERNAMES = [
    '__proto__', 'prototype', 'constructor',
    'tostring', 'valueof', 'hasownproperty',
    'isprototypeof', 'propertyisenumerable', 'tolocalestring',
  ];
  const PBKDF2_ITERATIONS = 120000;
  const PBKDF2_HASH = 'SHA-256';
  const PBKDF2_BITS = 256;

  function normalizeUsername(username) {
    return String(username || '').trim().toLowerCase();
  }

  function isReservedUsername(username) {
    const name = normalizeUsername(username);
    return RESERVED_USERNAMES.includes(name);
  }

  function isValidUsername(username) {
    const name = normalizeUsername(username);
    return name.length >= 3 && !isReservedUsername(name);
  }

  function isValidEmail(email) {
    return EMAIL_RE.test(String(email || '').trim());
  }

  function isSafeAvatarDataUrl(value) {
    return typeof value === 'string' && AVATAR_DATA_URL_RE.test(value);
  }

  function isAllowedImageType(type) {
    return ALLOWED_IMAGE_TYPES.includes(String(type || '').toLowerCase());
  }

  function sanitizeTaskColor(color, fallback) {
    const safeFallback = TASK_COLOR_RE.test(fallback) ? fallback : DEFAULT_TASK_COLOR;
    return TASK_COLOR_RE.test(color) ? String(color).toLowerCase() : safeFallback;
  }

  function isValidDateKey(key) {
    if (!DATE_KEY_RE.test(key || '')) return false;
    const [y, m, d] = key.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function isEndBeforeStart(start, end) {
    if (!start || !end) return false;
    return end < start;
  }

  function dateFromKey(k) {
    const [y, m, d] = String(k).split('-');
    return new Date(+y, +m - 1, +d);
  }

  function dateKey(y, m, d) {
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  function todayKey(now) {
    const d = now instanceof Date ? now : new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function effectiveEnd(task, monthEnd, today) {
    const todayStr = today || todayKey();
    if (task.openEnded || !task.endDate || task.endDate === '') {
      return todayStr < monthEnd ? todayStr : monthEnd;
    }
    return task.endDate;
  }

  function keyInRange(k, start, end) {
    const d = dateFromKey(k);
    const s = dateFromKey(start);
    const e = dateFromKey(end || start);
    return d >= s && d <= e;
  }

  function taskStart(task) {
    return task.startDate || task.dateKey || '';
  }

  function migrateTaskDates(task) {
    if (!task || task.openEnded !== undefined) return false;
    const hasEnd = Boolean(task.endDate);
    task.openEnded = !hasEnd;
    if (task.openEnded) task.endDate = '';
    return true;
  }

  function sortTasksByStart(tasks) {
    return [...tasks].sort((a, b) => {
      const sa = taskStart(a);
      const sb = taskStart(b);
      if (sa !== sb) return sa < sb ? -1 : 1;
      return (a.id || 0) - (b.id || 0);
    });
  }

  function assignCalendarLanes(activeTasks, monthEnd, today) {
    const lanes = [];
    sortTasksByStart(activeTasks).forEach(task => {
      const start = taskStart(task);
      const end = effectiveEnd(task, monthEnd, today);
      let placed = false;
      for (let i = 0; i < lanes.length; i++) {
        const last = lanes[i][lanes[i].length - 1];
        const lastEnd = effectiveEnd(last, monthEnd, today);
        if (dateFromKey(start) > dateFromKey(lastEnd)) {
          lanes[i].push(task);
          placed = true;
          break;
        }
      }
      if (!placed) lanes.push([task]);
    });
    return lanes;
  }

  function extraLaneCount(laneCount, maxVisible) {
    const max = maxVisible == null ? 4 : maxVisible;
    return laneCount > max ? laneCount - max : 0;
  }

  function bytesToBase64(bytes) {
    let bin = '';
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
    if (typeof btoa === 'function') return btoa(bin);
    return Buffer.from(arr).toString('base64');
  }

  function base64ToBytes(b64) {
    if (typeof atob === 'function') {
      const bin = atob(b64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }

  function getSubtle() {
    const c = (typeof globalThis !== 'undefined' && globalThis.crypto) ? globalThis.crypto : null;
    return c && c.subtle ? c : null;
  }

  function hasCryptoSubtle() {
    return Boolean(getSubtle());
  }

  function isHashedPassword(stored) {
    return Boolean(
      stored &&
      typeof stored === 'object' &&
      stored.algo === 'pbkdf2-sha256' &&
      typeof stored.salt === 'string' &&
      typeof stored.hash === 'string'
    );
  }

  async function hashPassword(password) {
    const cryptoObj = getSubtle();
    if (!cryptoObj) {
      const err = new Error('crypto.subtle no está disponible en este contexto.');
      err.code = 'NO_CRYPTO_SUBTLE';
      throw err;
    }
    const salt = cryptoObj.getRandomValues(new Uint8Array(16));
    const hash = await derivePbkdf2(cryptoObj, password, salt, PBKDF2_ITERATIONS);
    return {
      algo: 'pbkdf2-sha256',
      iterations: PBKDF2_ITERATIONS,
      salt: bytesToBase64(salt),
      hash: bytesToBase64(hash),
    };
  }

  async function derivePbkdf2(cryptoObj, password, salt, iterations) {
    const enc = new TextEncoder();
    const keyMaterial = await cryptoObj.subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const bits = await cryptoObj.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations, hash: PBKDF2_HASH },
      keyMaterial,
      PBKDF2_BITS
    );
    return new Uint8Array(bits);
  }

  function timingSafeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let out = 0;
    for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return out === 0;
  }

  async function verifyPassword(password, stored) {
    if (isHashedPassword(stored)) {
      const cryptoObj = getSubtle();
      if (!cryptoObj) {
        const err = new Error('crypto.subtle no está disponible en este contexto.');
        err.code = 'NO_CRYPTO_SUBTLE';
        throw err;
      }
      const salt = base64ToBytes(stored.salt);
      const iterations = stored.iterations || PBKDF2_ITERATIONS;
      const hash = await derivePbkdf2(cryptoObj, password, salt, iterations);
      return timingSafeEqual(bytesToBase64(hash), stored.hash);
    }
    if (typeof stored === 'string') {
      return stored === password;
    }
    return false;
  }

  function toUserMap(raw) {
    const map = Object.create(null);
    if (!raw || typeof raw !== 'object') return map;
    Object.keys(raw).forEach(key => {
      const name = normalizeUsername(key);
      if (!name || isReservedUsername(name)) return;
      map[name] = raw[key];
    });
    return map;
  }

  return {
    DEFAULT_TASK_COLOR,
    AVATAR_DATA_URL_RE,
    TASK_COLOR_RE,
    EMAIL_RE,
    ALLOWED_IMAGE_TYPES,
    RESERVED_USERNAMES,
    PBKDF2_ITERATIONS,
    normalizeUsername,
    isReservedUsername,
    isValidUsername,
    isValidEmail,
    isSafeAvatarDataUrl,
    isAllowedImageType,
    sanitizeTaskColor,
    isValidDateKey,
    isEndBeforeStart,
    dateFromKey,
    dateKey,
    todayKey,
    effectiveEnd,
    keyInRange,
    taskStart,
    migrateTaskDates,
    sortTasksByStart,
    assignCalendarLanes,
    extraLaneCount,
    hasCryptoSubtle,
    isHashedPassword,
    hashPassword,
    verifyPassword,
    toUserMap,
  };
});

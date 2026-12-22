const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function memoryStorage() {
  const data = new Map();
  return {
    get length() { return data.size; },
    key(index) { return [...data.keys()][index] ?? null; },
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(String(key), String(value)); },
    removeItem(key) { data.delete(key); },
  };
}

function loadAppData() {
  const sandbox = {
    console,
    crypto: global.crypto,
    TextEncoder,
    Buffer,
    localStorage: memoryStorage(),
    sessionStorage: memoryStorage(),
    require,
    module: { exports: {} },
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  const jsDir = path.join(__dirname, '..', 'org-tareas', 'js');
  vm.runInContext(fs.readFileSync(path.join(jsDir, 'validate.js'), 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync(path.join(jsDir, 'storage.js'), 'utf8') + '\nthis.AppData = AppData;', sandbox);
  return sandbox;
}

describe('migración y persistencia de cuentas', () => {
  let ctx;

  beforeEach(() => {
    ctx = loadAppData();
  });

  it('migra tareas y perfil de usuarios con mayúsculas', () => {
    ctx.localStorage.setItem('tapp_users', JSON.stringify({ JuanDev: 'secreto123' }));
    ctx.localStorage.setItem('tapp_JuanDev_tasks', JSON.stringify([{ id: 1, text: 'vieja' }]));
    ctx.localStorage.setItem('tapp_JuanDev_profile', JSON.stringify({ email: 'juan@gmail.com' }));

    const users = ctx.AppData.getUsers();
    assert.equal(Object.hasOwn(users, 'juandev'), true);
    assert.equal(Object.hasOwn(users, 'JuanDev'), false);

    ctx.AppData.setUser('JuanDev');
    assert.equal(ctx.AppData.getTasks()[0].text, 'vieja');
    assert.equal(ctx.AppData.getProfile().email, 'juan@gmail.com');
    assert.equal(ctx.localStorage.getItem('tapp_JuanDev_tasks'), null);
  });

  it('elimina la cuenta por defecto admin/1234 persistida', async () => {
    ctx.localStorage.setItem('tapp_users', JSON.stringify({ admin: '1234', ana: 'otra' }));
    ctx.localStorage.setItem('tapp_admin_tasks', JSON.stringify([{ id: 9 }]));
    await ctx.AppData.migrateLegacyData();
    const users = ctx.AppData.getUsers();
    assert.equal(Object.hasOwn(users, 'admin'), false);
    assert.equal(Object.hasOwn(users, 'ana'), true);
    assert.equal(ctx.localStorage.getItem('tapp_admin_tasks'), null);
  });

  it('fusiona cuentas que solo difieren en mayúsculas sin perder datos', () => {
    ctx.localStorage.setItem('tapp_users', JSON.stringify({ Juan: 'claveJuan', juan: 'clavejuan' }));
    ctx.localStorage.setItem('tapp_Juan_tasks', JSON.stringify([{ id: 1, text: 'de Juan' }]));
    ctx.localStorage.setItem('tapp_juan_tasks', JSON.stringify([{ id: 2, text: 'de juan' }]));
    ctx.localStorage.setItem('tapp_Juan_profile', JSON.stringify({ nickname: 'Mayus' }));
    ctx.localStorage.setItem('tapp_juan_profile', JSON.stringify({ email: 'juan@gmail.com' }));

    const users = ctx.AppData.getUsers();
    assert.equal(users.juan, 'clavejuan');
    ctx.AppData.setUser('juan');
    const texts = Array.from(ctx.AppData.getTasks().map(t => t.text)).sort();
    assert.equal(texts.join('|'), 'de Juan|de juan');
    assert.equal(ctx.AppData.getProfile().email, 'juan@gmail.com');
    assert.equal(ctx.AppData.getProfile().nickname, 'Mayus');
  });

  it('conserva datos legacy si ya existen datos en minúsculas', () => {
    ctx.localStorage.setItem('tapp_users', JSON.stringify({ Ana: 'claveAna' }));
    ctx.localStorage.setItem('tapp_Ana_tasks', JSON.stringify([{ id: 1, text: 'legacy' }]));
    ctx.localStorage.setItem('tapp_ana_tasks', JSON.stringify([{ id: 2, text: 'nueva' }]));

    ctx.AppData.getUsers();
    ctx.AppData.setUser('ana');
    const texts = Array.from(ctx.AppData.getTasks().map(t => t.text)).sort();
    assert.equal(texts.join('|'), 'legacy|nueva');
  });

  it('no borra datos legacy si la copia falla', () => {
    ctx.localStorage.setItem('tapp_users', JSON.stringify({ Luis: 'claveLuis' }));
    ctx.localStorage.setItem('tapp_Luis_tasks', JSON.stringify([{ id: 1, text: 'legacy' }]));
    const originalSet = ctx.localStorage.setItem.bind(ctx.localStorage);
    ctx.localStorage.setItem = (key, value) => {
      if (key === 'tapp_luis_tasks') {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return originalSet(key, value);
    };

    ctx.AppData.getUsers();
    assert.equal(ctx.localStorage.getItem('tapp_Luis_tasks') !== null, true);
  });

  it('no borra una cuenta admin nueva creada durante la verificación', async () => {
    const V = require('../org-tareas/js/validate.js');
    ctx.localStorage.setItem('tapp_users', JSON.stringify({
      admin: await V.hashPassword('1234'),
    }));

    const migrate = ctx.AppData.migrateLegacyData();
    const latest = JSON.parse(ctx.localStorage.getItem('tapp_users'));
    latest.admin = await V.hashPassword('OtraClave1');
    ctx.localStorage.setItem('tapp_users', JSON.stringify(latest));
    ctx.localStorage.setItem('tapp_admin_tasks', JSON.stringify([{ id: 3, text: 'nueva admin' }]));
    await migrate;

    const after = JSON.parse(ctx.localStorage.getItem('tapp_users'));
    assert.equal(Object.hasOwn(after, 'admin'), true);
    assert.equal(ctx.localStorage.getItem('tapp_admin_tasks') !== null, true);
  });

  it('no reescribe tareas de una cuenta que ya está en minúsculas', () => {
    ctx.localStorage.setItem('tapp_users', JSON.stringify({ ana: 'claveAna' }));
    ctx.localStorage.setItem('tapp_ana_tasks', JSON.stringify([{ id: 1, text: 'intacta' }]));
    const before = ctx.localStorage.getItem('tapp_ana_tasks');
    ctx.AppData.getUsers();
    assert.equal(ctx.localStorage.getItem('tapp_ana_tasks'), before);
  });

  it('si la migración falla, el login sigue leyendo los datos legacy', () => {
    ctx.localStorage.setItem('tapp_users', JSON.stringify({ Luis: 'claveLuis' }));
    ctx.localStorage.setItem('tapp_Luis_tasks', JSON.stringify([{ id: 1, text: 'legacy' }]));
    const originalSet = ctx.localStorage.setItem.bind(ctx.localStorage);
    ctx.localStorage.setItem = (key, value) => {
      if (key === 'tapp_luis_tasks' || key === 'tapp_users') {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return originalSet(key, value);
    };

    const users = ctx.AppData.getUsers();
    assert.equal(Object.hasOwn(users, 'luis'), true);
    ctx.AppData.setUser('luis');
    assert.equal(ctx.AppData.getTasks()[0].text, 'legacy');
  });

  it('si la clave en minúsculas está corrupta, lee los datos legacy', () => {
    ctx.localStorage.setItem('tapp_users', JSON.stringify({ Luis: 'claveLuis' }));
    ctx.localStorage.setItem('tapp_luis_tasks', '{no-json');
    ctx.localStorage.setItem('tapp_Luis_tasks', JSON.stringify([{ id: 1, text: 'legacy' }]));
    ctx.AppData.setUser('luis');
    assert.equal(ctx.AppData.getTasks()[0].text, 'legacy');
  });

  it('fusiona varias claves legacy si la migración no pudo escribir', () => {
    ctx.localStorage.setItem('tapp_users', JSON.stringify({ Luis: 'a', luis: 'b' }));
    ctx.localStorage.setItem('tapp_Luis_tasks', JSON.stringify([{ id: 1, text: 'Luis' }]));
    ctx.localStorage.setItem('tapp_luis_tasks', '{roto');
    ctx.AppData.setUser('luis');
    const texts = Array.from(ctx.AppData.getTasks().map(t => t.text));
    assert.equal(texts.join('|'), 'Luis');
  });

  it('después de guardar, una migración posterior no revive tareas borradas', () => {
    ctx.localStorage.setItem('tapp_users', JSON.stringify({ Luis: 'claveLuis' }));
    ctx.localStorage.setItem('tapp_Luis_tasks', JSON.stringify([{ id: 1, text: 'vieja' }, { id: 2, text: 'queda' }]));
    ctx.AppData.setUser('luis');
    ctx.AppData.saveTasks([{ id: 2, text: 'queda' }]);
    ctx.localStorage.setItem('tapp_Luis_tasks', JSON.stringify([{ id: 1, text: 'vieja' }, { id: 2, text: 'queda' }]));
    ctx.AppData.getUsers();
    const texts = Array.from(ctx.AppData.getTasks().map(t => t.text));
    assert.equal(texts.join('|'), 'queda');
    assert.equal(ctx.localStorage.getItem('tapp_Luis_tasks'), null);
  });

  it('conserva una credencial rehasheada aunque queden datos legacy', async () => {
    const V = require('../org-tareas/js/validate.js');
    ctx.localStorage.setItem('tapp_users', JSON.stringify({ Luis: 'claveLuis' }));
    ctx.localStorage.setItem('tapp_Luis_tasks', JSON.stringify([{ id: 1, text: 'legacy' }]));
    const users = ctx.AppData.getUsers();
    users.luis = await V.hashPassword('claveLuis');
    ctx.AppData.saveUsers(users);
    const stored = JSON.parse(ctx.localStorage.getItem('tapp_users'));
    const credential = stored.luis || stored.Luis;
    assert.equal(V.isHashedPassword(credential), true);
  });

  it('no borra datos legacy no fusionados al guardar una instantánea parcial', () => {
    ctx.localStorage.setItem('tapp_users', JSON.stringify({ Luis: 'a', luis: 'b' }));
    ctx.localStorage.setItem('tapp_luis_tasks', JSON.stringify([{ id: 1, text: 'minuscula' }]));
    ctx.localStorage.setItem('tapp_Luis_tasks', JSON.stringify([{ id: 2, text: 'legacy' }]));
    ctx.AppData.setUser('luis');
    const loaded = Array.from(ctx.AppData.getTasks().map(t => t.text)).sort();
    assert.equal(loaded.join('|'), 'legacy|minuscula');
    ctx.AppData.saveTasks(ctx.AppData.getTasks());
    const saved = JSON.parse(ctx.localStorage.getItem('tapp_luis_tasks')).map(t => t.text).sort();
    assert.equal(saved.join('|'), 'legacy|minuscula');
  });

  it('una clave legacy corrupta no oculta las demás variantes válidas', () => {
    ctx.localStorage.setItem('tapp_users', JSON.stringify({ luis: 'b' }));
    ctx.localStorage.setItem('tapp_luis_tasks', '{roto');
    ctx.localStorage.setItem('tapp_Luis_tasks', '{tambien-roto');
    ctx.localStorage.setItem('tapp_LUIS_tasks', JSON.stringify([{ id: 3, text: 'valida' }]));
    ctx.AppData.setUser('luis');
    assert.equal(ctx.AppData.getTasks()[0].text, 'valida');
  });

  it('una migración marcada no borra datos legacy si la clave nueva está corrupta', () => {
    ctx.localStorage.setItem('tapp_users', JSON.stringify({ luis: 'clave' }));
    ctx.localStorage.setItem('tapp_migrated', JSON.stringify({ luis: true }));
    ctx.localStorage.setItem('tapp_luis_tasks', '{roto');
    ctx.localStorage.setItem('tapp_Luis_tasks', JSON.stringify([{ id: 1, text: 'legacy' }]));
    ctx.localStorage.setItem('tapp_luis_profile', '{roto');
    ctx.localStorage.setItem('tapp_Luis_profile', JSON.stringify({ email: 'luis@gmail.com' }));

    ctx.AppData.getUsers();
    assert.equal(ctx.localStorage.getItem('tapp_Luis_tasks') !== null || JSON.parse(ctx.localStorage.getItem('tapp_luis_tasks') || '[]')[0]?.text === 'legacy', true);
    ctx.AppData.setUser('luis');
    assert.equal(ctx.AppData.getTasks()[0].text, 'legacy');
    assert.equal(ctx.AppData.getProfile().email, 'luis@gmail.com');
  });

  it('no pisa una cuenta creada mientras otra se hashea', async () => {
    const first = ctx.AppData.addUser('primera', 'Segura123');
    const second = ctx.AppData.addUser('segunda', 'Segura123');
    const [a, b] = await Promise.all([first, second]);
    assert.equal(a.ok, true);
    assert.equal(b.ok, true);
    const users = ctx.AppData.getUsers();
    assert.equal(Object.hasOwn(users, 'primera'), true);
    assert.equal(Object.hasOwn(users, 'segunda'), true);
  });
});

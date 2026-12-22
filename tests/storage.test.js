const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function memoryStorage() {
  const data = new Map();
  return {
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

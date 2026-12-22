const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const V = require('../org-tareas/js/validate.js');

describe('validación y sanitización', () => {
  it('acepta avatares data URL de imagen y rechaza payloads inseguros', () => {
    assert.equal(V.isSafeAvatarDataUrl('data:image/png;base64,abc'), true);
    assert.equal(V.isSafeAvatarDataUrl('data:image/jpeg;base64,abc'), true);
    assert.equal(V.isSafeAvatarDataUrl('data:image/jpg;base64,abc'), true);
    assert.equal(V.isSafeAvatarDataUrl('data:image/webp;base64,abc'), true);
    assert.equal(V.isSafeAvatarDataUrl('data:image/gif;base64,abc'), true);
    assert.equal(V.isSafeAvatarDataUrl('data:text/html;base64,abc'), false);
    assert.equal(V.isSafeAvatarDataUrl('javascript:alert(1)'), false);
    assert.equal(V.isSafeAvatarDataUrl('data:image/svg+xml;base64,abc'), false);
    assert.equal(V.isSafeAvatarDataUrl('https://example.com/a.png'), false);
  });

  it('acepta solo tipos de archivo de imagen permitidos', () => {
    assert.equal(V.isAllowedImageType('image/png'), true);
    assert.equal(V.isAllowedImageType('image/jpeg'), true);
    assert.equal(V.isAllowedImageType('image/webp'), true);
    assert.equal(V.isAllowedImageType('image/gif'), true);
    assert.equal(V.isAllowedImageType('image/svg+xml'), false);
    assert.equal(V.isAllowedImageType('text/html'), false);
  });

  it('sanitiza colores de tarea y usa un fallback seguro', () => {
    assert.equal(V.sanitizeTaskColor('#3A7D44'), '#3a7d44');
    assert.equal(V.sanitizeTaskColor('#fff'), V.DEFAULT_TASK_COLOR);
    assert.equal(V.sanitizeTaskColor('red'), V.DEFAULT_TASK_COLOR);
    assert.equal(V.sanitizeTaskColor('url(javascript:alert(1))'), V.DEFAULT_TASK_COLOR);
    assert.equal(V.sanitizeTaskColor('#3a7d44;background:red'), V.DEFAULT_TASK_COLOR);
  });

  it('normaliza usuarios y rechaza nombres reservados', () => {
    assert.equal(V.normalizeUsername('  JuanDev '), 'juandev');
    assert.equal(V.isReservedUsername('__proto__'), true);
    assert.equal(V.isReservedUsername('Constructor'), true);
    assert.equal(V.isReservedUsername('toString'), true);
    assert.equal(V.isValidUsername('ab'), false);
    assert.equal(V.isValidUsername('ana'), true);
    assert.equal(V.isValidUsername('__proto__'), false);
  });

  it('valida emails con una expresión regular real', () => {
    assert.equal(V.isValidEmail('ana@gmail.com'), true);
    assert.equal(V.isValidEmail('ana@localhost'), false);
    assert.equal(V.isValidEmail('sin-arroba'), false);
    assert.equal(V.isValidEmail('a@b'), false);
    assert.equal(V.isValidEmail('ana @mail.com'), false);
  });

  it('detecta fechas de fin anteriores al inicio', () => {
    assert.equal(V.isEndBeforeStart('2026-03-10', '2026-03-09'), true);
    assert.equal(V.isEndBeforeStart('2026-03-10', '2026-03-10'), false);
    assert.equal(V.isEndBeforeStart('2026-03-10', ''), false);
  });

  it('no convierte tareas de un solo día en abiertas al migrar', () => {
    const sameDay = { startDate: '2026-03-10', endDate: '2026-03-10' };
    assert.equal(V.migrateTaskDates(sameDay), true);
    assert.equal(sameDay.openEnded, false);
    assert.equal(sameDay.endDate, '2026-03-10');

    const open = { startDate: '2026-03-10', endDate: '' };
    V.migrateTaskDates(open);
    assert.equal(open.openEnded, true);
    assert.equal(open.endDate, '');
  });

  it('construye un mapa de usuarios sin prototype pollution', () => {
    const raw = JSON.parse('{"Admin":"x","__proto__":{"polluted":true},"constructor":"nope"}');
    const map = V.toUserMap(raw);
    assert.equal(Object.getPrototypeOf(map), null);
    assert.equal(Object.hasOwn(map, 'admin'), true);
    assert.equal(Object.hasOwn(map, '__proto__'), false);
    assert.equal(Object.hasOwn(map, 'constructor'), false);
    assert.equal({}.polluted, undefined);
  });
});

describe('hash de contraseñas', () => {
  it('hashea y verifica con PBKDF2 y salt aleatorio', async () => {
    assert.equal(V.hasCryptoSubtle(), true);
    const hashed = await V.hashPassword('secreto123');
    assert.equal(V.isHashedPassword(hashed), true);
    assert.equal(hashed.algo, 'pbkdf2-sha256');
    assert.notEqual(hashed.hash, 'secreto123');
    assert.equal(await V.verifyPassword('secreto123', hashed), true);
    assert.equal(await V.verifyPassword('otra', hashed), false);

    const again = await V.hashPassword('secreto123');
    assert.notEqual(again.salt, hashed.salt);
    assert.notEqual(again.hash, hashed.hash);
  });
});

describe('carriles del calendario', () => {
  const monthEnd = '2026-03-31';
  const today = '2026-03-20';

  it('usa effectiveEnd para tareas abiertas', () => {
    const open = { startDate: '2026-03-01', endDate: '', openEnded: true };
    assert.equal(V.effectiveEnd(open, monthEnd, today), today);
    const closed = { startDate: '2026-03-01', endDate: '2026-03-05', openEnded: false };
    assert.equal(V.effectiveEnd(closed, monthEnd, today), '2026-03-05');
  });

  it('ordena por fecha de inicio antes de asignar carriles', () => {
    const tasks = [
      { id: 2, startDate: '2026-03-10', endDate: '2026-03-12', openEnded: false },
      { id: 1, startDate: '2026-03-01', endDate: '2026-03-03', openEnded: false },
    ];
    const lanes = V.assignCalendarLanes(tasks, monthEnd, today);
    assert.equal(lanes.length, 1);
    assert.equal(lanes[0][0].id, 1);
    assert.equal(lanes[0][1].id, 2);
  });

  it('abre un carril nuevo cuando las tareas se solapan', () => {
    const tasks = [
      { id: 1, startDate: '2026-03-01', endDate: '2026-03-10', openEnded: false },
      { id: 2, startDate: '2026-03-05', endDate: '2026-03-08', openEnded: false },
    ];
    const lanes = V.assignCalendarLanes(tasks, monthEnd, today);
    assert.equal(lanes.length, 2);
  });

  it('calcula el indicador +N cuando hay más de 4 carriles', () => {
    assert.equal(V.extraLaneCount(4), 0);
    assert.equal(V.extraLaneCount(5), 1);
    assert.equal(V.extraLaneCount(7), 3);
  });
});

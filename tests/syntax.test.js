const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const jsDir = path.join(__dirname, '..', 'org-tareas', 'js');

describe('sintaxis JavaScript', () => {
  const files = fs.readdirSync(jsDir).filter(name => name.endsWith('.js'));

  it('encuentra los módulos de la app', () => {
    assert.ok(files.includes('validate.js'));
    assert.ok(files.includes('storage.js'));
    assert.ok(files.includes('auth.js'));
    assert.ok(files.includes('tasks.js'));
    assert.ok(files.includes('calendar.js'));
    assert.ok(files.includes('profile.js'));
  });

  for (const file of files) {
    it(`parsea ${file}`, () => {
      const full = path.join(jsDir, file);
      const result = spawnSync(process.execPath, ['--check', full], { encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr || result.stdout);
    });
  }
});

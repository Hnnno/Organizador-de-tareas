const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const htmlFiles = [
  path.join(root, 'index.html'),
  ...fs.readdirSync(path.join(root, 'org-tareas'))
    .filter(name => name.endsWith('.html'))
    .map(name => path.join(root, 'org-tareas', name)),
];

function attrValues(html, tag, attr) {
  const re = new RegExp(`<${tag}\\b[^>]*\\s${attr}=["']([^"']+)["']`, 'gi');
  const values = [];
  let match;
  while ((match = re.exec(html))) values.push(match[1]);
  return values;
}

function isExternal(href) {
  return /^(https?:|mailto:|data:|javascript:|#)/i.test(href);
}

describe('integridad de HTML', () => {
  it('incluye index.html en la raíz con redirección a la landing', () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.match(html, /org-tareas\/landing\.html/);
  });

  for (const file of htmlFiles) {
    const rel = path.relative(root, file);
    const html = fs.readFileSync(file, 'utf8');
    const dir = path.dirname(file);

    it(`${rel}: scripts, CSS y enlaces locales existen`, () => {
      const refs = [
        ...attrValues(html, 'script', 'src'),
        ...attrValues(html, 'link', 'href'),
        ...attrValues(html, 'a', 'href'),
      ].filter(href => !isExternal(href));

      for (const href of refs) {
        const clean = href.split('#')[0].split('?')[0];
        if (!clean) continue;
        const target = path.resolve(dir, clean);
        assert.equal(fs.existsSync(target), true, `${rel} referencia un archivo inexistente: ${href}`);
      }
    });
  }

  it('las páginas públicas no referencian scripts 404', () => {
    for (const name of ['funciones.html', 'como-funciona.html']) {
      const html = fs.readFileSync(path.join(root, 'org-tareas', name), 'utf8');
      assert.equal(html.includes('js/funciones.js'), false);
      assert.equal(html.includes('js/como-funciona.js'), false);
    }
  });

  it('las páginas públicas incluyen menú hamburguesa accesible', () => {
    for (const name of ['landing.html', 'funciones.html', 'como-funciona.html']) {
      const html = fs.readFileSync(path.join(root, 'org-tareas', name), 'utf8');
      assert.match(html, /class="nav-toggle"/);
      assert.match(html, /aria-controls="navMenu"/);
      assert.match(html, /href="funciones.html"/);
      assert.match(html, /href="como-funciona.html"/);
    }
  });

  it('storage.js no define la cuenta por defecto admin/1234', () => {
    const src = fs.readFileSync(path.join(root, 'org-tareas', 'js', 'storage.js'), 'utf8');
    assert.equal(src.includes("admin: '1234'"), false);
    assert.equal(src.includes('admin: "1234"'), false);
  });
});

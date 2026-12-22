# Tareas — Gestor de Productividad Personal

Aplicación web de gestión de tareas con calendario visual, perfiles de usuario y persistencia local. No requiere servidor ni conexión a internet.

---

## Características

- **Tareas con rangos de fechas** — inicio y fin independientes; sin fecha de fin la tarea se extiende hasta el día actual
- **Descripción opcional** — campo de texto libre por tarea, visible en la lista y en el tooltip del calendario
- **Calendario visual** — barras de colores con carriles automáticos para evitar superposiciones; tooltip por día con listado de tareas
- **Colores personalizados** — paleta de 7 colores predefinidos, selector libre e indicador de color inline por tarea
- **Prioridades** — baja, media y alta con ordenamiento automático
- **Modo de edición** — modificá cualquier tarea existente desde el formulario principal
- **Perfiles de usuario** — apodo, Gmail y foto de perfil por cuenta
- **Cuentas seguras** — validación de contraseña en tiempo real con indicador de fortaleza
- **Textura de fondo** — grano sutil consistente en login y app
- **Accesibilidad** — atributos ARIA en controles interactivos
- **Sin dependencias externas** — funciona completamente offline con `localStorage`

---

## Estructura del proyecto

```
index.html                 → redirige a org-tareas/landing.html
org-tareas/
│
├── landing.html
├── funciones.html
├── como-funciona.html
├── tareas_pro.html
│
├── css/
│   ├── shared.css
│   ├── landing.css
│   ├── funciones.css
│   ├── como-funciona.css
│   ├── login.css
│   ├── layout.css
│   ├── tasks.css
│   ├── calendar.css
│   └── profile.css
│
└── js/
    ├── validate.js
    ├── storage.js
    ├── auth.js
    ├── tasks.js
    ├── calendar.js
    ├── profile.js
    ├── shared.js
    └── app.js
```

---

## Uso

1. Descomprimí el archivo en una carpeta
2. Abrí `index.html` o `org-tareas/landing.html` en cualquier navegador moderno
3. Navegá al sitio o abrí `tareas_pro.html` directamente para ir a la app
4. Creá una cuenta con usuario, Gmail y contraseña
5. Los datos se guardan automáticamente en el navegador
6. Para correr los tests: `npm test`

> ⚠️ Los datos se almacenan en `localStorage`. Si limpiás el caché del navegador, los datos se pierden. No hay sincronización entre dispositivos.

---

## Módulos JS

### `validate.js`
Funciones puras de validación, sanitización, hash PBKDF2 y asignación de carriles del calendario. Se usan en el navegador y en los tests de Node.

### `storage.js` — AppData
Objeto central que encapsula toda la lógica de `localStorage` y `sessionStorage`. Expone métodos tipados por entidad y lanza errores si se intenta acceder a datos sin usuario activo. Las contraseñas se guardan hasheadas.

```js
AppData.setUser('juan')
AppData.getTasks()
AppData.saveTasks(tasks)
AppData.getProfile()
AppData.updateProfile({ nickname: 'juandev' })
await AppData.validateUser('juan', 'pass123')
AppData.clearUser()
```

### `auth.js`
Maneja login, registro y validación de contraseña. Llama a `launchApp()` al autenticar. Incluye migración automática de tareas legacy al iniciar sesión.

### `tasks.js`
Gestiona el estado global `tasks[]`. Incluye modo de edición con `editingTaskId`, campo de descripción opcional, selector de color inline por tarea, y el flag `openEnded` para tareas sin fecha de fin definida.

### `calendar.js`
Renderiza el grid mensual asignando cada tarea a un carril libre (algoritmo greedy). Tareas abiertas se extienden hasta el día actual. El tooltip por día usa `position:absolute` dentro del grid para mantenerse fijo al hacer scroll.

### `profile.js`
Gestiona el panel de perfil, el avatar (foto o iniciales), el menú dropdown y los formularios de nickname y email. Requiere confirmación de contraseña para cambiar el correo.

---

## Notas técnicas

- **Compatibilidad**: Chrome, Firefox, Edge, Safari — versiones modernas
- **Almacenamiento**: `localStorage` con namespace por usuario (`tapp_{user}_tasks`, `tapp_{user}_profile`)
- **Sin frameworks**: HTML, CSS y JS vanilla
- **Migración de datos**: al hacer login se detectan y corrigen automáticamente tareas guardadas con el formato anterior

---

## Pendiente / Hoja de ruta

- [ ] Sincronización entre dispositivos
- [ ] Exportar/importar tareas en JSON
- [ ] Notificaciones de vencimiento
- [ ] Vista semanal en el calendario
- [ ] Recuperación de contraseña
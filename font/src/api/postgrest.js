/**
 * api/postgrest.js
 */

// Con el proxy de Vite, FAST queda vacío en desarrollo
const FAST = import.meta.env.DEV
  ? ''
  : 'https://21jm3j64-8000.brs.devtunnels.ms';

// ── Helpers ───────────────────────────────────────────────────────────────

const checkOk = async (res) => {
  if (!res.ok) {
    const text = await res.text().catch(() => `HTTP ${res.status}`);
    console.error(`❌ ${res.status} ${res.url}`, text.slice(0, 300));
    throw new Error(`HTTP ${res.status} — ${text.slice(0, 200)}`);
  }
  return res;
};

const getJson = async (res) => {
  const checked = await checkOk(res);
  const text = await checked.text();
  try {
    return JSON.parse(text);
  } catch {
    console.error('❌ Respuesta no es JSON:', text.slice(0, 300));
    throw new Error('La respuesta no es JSON: ' + text.slice(0, 200));
  }
};


const postJson = (url, body) =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).then(getJson);

// ── Endpoints ─────────────────────────────────────────────────────────────

export const getUsuarios = () =>
  fetch(`${FAST}/api/usuarios`).then(getJson);

export const deleteUsuario = (id) =>
  fetch(`${FAST}/api/usuarios/${id}`, { method: 'DELETE' }).then(checkOk);

export const updateUsuario = (id, data) =>
  fetch(`${FAST}/api/usuarios/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  }).then(getJson);

export const getLogs = (limit = 100) =>
  fetch(`${FAST}/api/logs?limit=${limit}`).then(getJson);

export const reconocer = (imagenBase64) => {
  const base64Limpia = imagenBase64.replace(/^data:image\/[a-z]+;base64,/, "");
  return postJson(`${FAST}/api/reconocer`, { imagen: base64Limpia });
};

export const registrarUsuario = (nombre, departamento, imagenes, esAdmin) => {
  const imagenesLimpias = imagenes.map(img =>
    img.replace(/^data:image\/[a-z]+;base64,/, "")
  );
  return postJson(`${FAST}/api/registrar`, {
    nombre,
    departamento,
    imagenes: imagenesLimpias,
    is_admin: esAdmin
  });
};

export const adminLoginFacial = (imagenBase64) => {
  const base64Limpia = imagenBase64.replace(/^data:image\/[a-z]+;base64,/, "");
  return postJson(`${FAST}/api/admin/login-facial`, { imagen: base64Limpia });
};

export const adminLogin = (password) =>
  postJson(`${FAST}/api/admin/login`, { password });
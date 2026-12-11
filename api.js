const supabaseOrigin = 'https://mqcyisouralizyrlgfgh.supabase.co';
const publishableKey = 'sb_publishable_RU0kzlZPq0amu9q9Q2MaDw_neUQToB5';
const storageKey = 'pausa.supabase.session';
const verifierKey = 'pausa.supabase.verifier';
const productFields = 'slug,name,description,fragrance,wax,price_cents,stock,image_url,active';
const orderFields = 'id,status,currency,subtotal_cents,shipping_cents,total_cents,delivery_method,delivery_zone,available_from,created_at,status_updated_at,order_items(position,product_slug,name,quantity,unit_price_cents,custom)';

const authErrors = {
  email_not_confirmed: 'Confirma tu correo antes de iniciar sesión.',
  invalid_credentials: 'El correo o la contraseña no coinciden.',
  email_address_not_authorized: 'Durante la prueba solo se pueden confirmar correos autorizados en Supabase.',
  email_provider_disabled: 'El registro por correo aún no está habilitado.',
  signup_disabled: 'El registro de cuentas aún no está habilitado.',
  over_email_send_rate_limit: 'Espera un momento antes de pedir otro correo.',
  over_request_rate_limit: 'Espera un momento antes de volver a intentar.',
  weak_password: 'Elige una contraseña más larga y difícil de adivinar.',
  user_already_exists: 'Si ya tienes una cuenta, inicia sesión con ese correo.',
};

const businessMessages = new Set([
  'La suscripción requiere tu consentimiento.',
  'Escribe un correo válido.',
  'Accede con una cuenta cuyo correo esté verificado.',
  'El pedido requiere una referencia y una lista de productos.',
  'El pedido de prueba admite entre 1 y 12 unidades.',
  'Selecciona un método de entrega.',
  'Selecciona una zona habilitada para la entrega programada.',
  'La zona programada solo aplica a la entrega programada.',
  'La referencia ya pertenece a otro pedido de prueba.',
  'Cada línea requiere una vela y una cantidad de 1 a 12.',
  'El pedido de prueba admite hasta 12 unidades.',
  'La vela seleccionada no está disponible.',
  'Elige una cera, una fragancia y un recipiente disponibles.',
  'Una vela seleccionada cambió de disponibilidad. Revisa el carrito.',
  'Se necesita acceso administrativo.',
  'Pedido de prueba no encontrado.',
  'Ese cambio de estado no está permitido.',
]);

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'PausaApiError';
    this.status = status;
  }
}

let currentSession = null;
let restoreTask = null;
let sessionRevision = 0;

function readStorage(key) {
  try {
    const value = globalThis.sessionStorage?.getItem(key);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value === null) globalThis.sessionStorage?.removeItem(key);
    else globalThis.sessionStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Continue with the in-memory session when browser storage is unavailable.
  }
}

function parseUser(user) {
  if (typeof user?.id !== 'string' || typeof user.email !== 'string') return null;
  return { id: user.id, email: user.email, email_confirmed_at: user.email_confirmed_at ?? null };
}

function setSession(data, revision = sessionRevision) {
  if (revision !== sessionRevision) return null;
  if (!data) {
    currentSession = null;
    writeStorage(storageKey, null);
    return null;
  }

  const expiresAt = Number(data.expires_at || Math.floor(Date.now() / 1000) + Number(data.expires_in));
  if (typeof data.access_token !== 'string' || typeof data.refresh_token !== 'string' || !Number.isFinite(expiresAt)) {
    throw new ApiError('La respuesta de inicio de sesión está incompleta.', 502);
  }

  const tokens = { access_token: data.access_token, refresh_token: data.refresh_token, expires_at: expiresAt };
  const user = parseUser(data.user);
  currentSession = { ...tokens, user };
  writeStorage(storageKey, tokens);
  return currentSession;
}

function visibleSession(session) {
  return session?.user ? { user: { ...session.user }, expiresAt: session.expires_at } : null;
}

async function request(path, { method = 'GET', body, token, prefer } = {}) {
  const url = new URL(path, supabaseOrigin);
  if (url.origin !== supabaseOrigin) throw new ApiError('La dirección del servicio no es válida.', 400);

  const headers = new Headers({ apikey: publishableKey });
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  if (prefer) headers.set('Prefer', prefer);
  if (url.pathname.startsWith('/auth/v1/')) headers.set('X-Supabase-API-Version', '2024-01-01');

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    });
  } catch {
    throw new ApiError('No pudimos conectar con la tienda. Revisa tu conexión e inténtalo de nuevo.', 0);
  }

  const data = method === 'HEAD' || response.status === 204 ? null : await response.json().catch(() => null);
  if (response.ok) return { data, headers: response.headers };

  const code = data?.code ?? data?.error_code ?? data?.error;
  const message = data?.message ?? data?.msg ?? data?.error_description;
  if (typeof code === 'string' && Object.hasOwn(authErrors, code)) {
    throw new ApiError(authErrors[code], response.status);
  }
  if (businessMessages.has(message)) throw new ApiError(message, response.status);
  if (response.status === 401) throw new ApiError('Inicia sesión para continuar.', response.status);
  if (response.status === 403) throw new ApiError('Tu cuenta no tiene acceso a esta opción.', response.status);
  if (response.status === 429) throw new ApiError('Espera un momento antes de volver a intentar.', response.status);
  throw new ApiError('No pudimos completar la solicitud. Revisa los datos e inténtalo de nuevo.', response.status);
}

function tokenGrant(type, body) {
  return request(`/auth/v1/token?grant_type=${type}`, { method: 'POST', body }).then(({ data }) => data);
}

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

async function signupChallenge() {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  writeStorage(verifierKey, verifier);
  return base64url(new Uint8Array(digest));
}

function signupCallbackCode() {
  if (!globalThis.location || !globalThis.history) return null;

  const url = new URL(globalThis.location.href);
  const code = url.searchParams.get('code');
  if (!code) return null;

  url.searchParams.delete('code');
  globalThis.history.replaceState(globalThis.history.state, '', url.pathname + url.search + url.hash);
  return code;
}

async function restoreSession(revision) {
  const code = signupCallbackCode();
  const verifier = code ? readStorage(verifierKey) : null;
  if (code && typeof verifier === 'string') {
    writeStorage(verifierKey, null);
    try {
      const data = await tokenGrant('pkce', { auth_code: code, code_verifier: verifier });
      return setSession(data, revision);
    } catch (error) {
      if (error.status === 0 || error.status >= 500) throw error;
    }
  }

  const stored = currentSession ?? readStorage(storageKey);
  if (!stored?.access_token || !stored.refresh_token || !Number.isFinite(stored.expires_at)) return null;

  try {
    if (stored.expires_at <= Date.now() / 1000 + 45) {
      const data = await tokenGrant('refresh_token', { refresh_token: stored.refresh_token });
      return setSession(data, revision);
    }
    if (stored.user) return revision === sessionRevision ? stored : null;
    const { data } = await request('/auth/v1/user', { token: stored.access_token });
    return setSession({ ...stored, user: data }, revision);
  } catch (error) {
    if (error.status === 0 || error.status === 429 || error.status >= 500) throw error;
    return setSession(null, revision);
  }
}

async function activeSession() {
  if (restoreTask) return restoreTask;

  const task = restoreSession(sessionRevision);
  restoreTask = task;
  try {
    return await task;
  } finally {
    if (restoreTask === task) restoreTask = null;
  }
}

async function requiredToken() {
  const session = await activeSession();
  if (!session?.user) throw new ApiError('Inicia sesión para continuar.', 401);
  return session.access_token;
}

function restPath(table, parameters) {
  return `/rest/v1/${table}?${new URLSearchParams(parameters)}`;
}

async function rpc(name, body, token) {
  const { data } = await request(`/rest/v1/rpc/${name}`, { method: 'POST', body, token });
  return data;
}

async function getProducts(token) {
  const parameters = { select: productFields, order: 'name.asc' };
  if (!token) parameters.active = 'eq.true';
  const { data } = await request(restPath('products', parameters), { token });
  return data;
}

async function getOrders(token, ownerId) {
  const parameters = { select: orderFields, order: 'created_at.desc', 'order_items.order': 'position.asc' };
  if (ownerId) parameters.user_id = `eq.${ownerId}`;
  const { data } = await request(restPath('orders', parameters), { token });
  return data;
}

export const PausaApi = Object.freeze({
  configured: true,

  catalog() {
    return getProducts();
  },

  async session() {
    return visibleSession(await activeSession());
  },

  async login(email, password) {
    const revision = ++sessionRevision;
    restoreTask = null;
    const data = await tokenGrant('password', { email, password });
    return visibleSession(setSession(data, revision));
  },

  async signup(email, password) {
    const revision = ++sessionRevision;
    restoreTask = null;
    const codeChallenge = await signupChallenge();
    const redirect = new URL(globalThis.location.href);
    redirect.search = '';
    redirect.hash = '';
    const path = `/auth/v1/signup?${new URLSearchParams({ redirect_to: redirect.href })}`;
    const { data } = await request(path, {
      method: 'POST',
      body: { email, password, code_challenge: codeChallenge, code_challenge_method: 's256' },
    });
    return data?.access_token ? visibleSession(setSession(data, revision)) : null;
  },

  async logout() {
    const session = currentSession ?? readStorage(storageKey);
    sessionRevision += 1;
    restoreTask = null;
    setSession(null);
    writeStorage(verifierKey, null);
    if (!session?.access_token) return;
    try {
      await request('/auth/v1/logout?scope=local', { method: 'POST', token: session.access_token });
    } catch (error) {
      if (error.status === 0 || error.status >= 500) throw error;
    }
  },

  async getOrders() {
    const session = await activeSession();
    if (!session?.user) throw new ApiError('Inicia sesión para consultar tus pedidos.', 401);
    return getOrders(session.access_token, session.user.id);
  },

  async isStaff() {
    const session = await activeSession();
    if (!session?.user) return false;
    return (await rpc('pausa_is_staff', {}, session.access_token)) === true;
  },

  async adminData() {
    const token = await requiredToken();
    if (!(await rpc('pausa_is_staff', {}, token))) throw new ApiError('Se necesita acceso administrativo.', 403);
    const [products, orders, count] = await Promise.all([
      getProducts(token),
      getOrders(token),
      request(restPath('newsletter_subscribers', { select: 'consented_at' }), { method: 'HEAD', token, prefer: 'count=exact' }),
    ]);
    const countTotal = count.headers.get('content-range')?.split('/').at(-1);
    const subscriberCount = countTotal && /^\d+$/.test(countTotal) ? Number(countTotal) : null;
    return { products, orders, subscriberCount };
  },

  async updateProduct(slug, patch) {
    const token = await requiredToken();
    const path = restPath('products', { slug: `eq.${slug}`, select: productFields });
    const { data } = await request(path, { method: 'PATCH', body: patch, token, prefer: 'return=representation' });
    if (!data?.length) throw new ApiError('No pudimos actualizar ese producto. Verifica tu acceso.', 403);
    return data[0];
  },

  async setOrderStatus(orderId, status) {
    const token = await requiredToken();
    return rpc('set_test_order_status', { p_order_id: orderId, p_status: status }, token);
  },

  async placeOrder(payload) {
    const token = await requiredToken();
    return rpc('place_test_order', payload, token);
  },

  async subscribe(email) {
    await rpc('subscribe_newsletter', { p_email: email, p_consent: true });
  },
});

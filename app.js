import { PausaApi } from './api.js';

const currency = new Intl.NumberFormat('es-SV', { style: 'currency', currency: 'USD' });
const dates = new Intl.DateTimeFormat('es-SV', { dateStyle: 'medium', timeZone: 'America/El_Salvador' });
const money = (cents) => currency.format(Number(cents) / 100);
const byId = (id) => document.getElementById(id);
const catalogExamples = [
  { slug: 'stillness', name: 'Stillness', fragrance: 'Lavanda', wax: 'Cera de soya', price_cents: 2400, stock: 32, description: 'Lavanda suave para acompañar las horas en que baja la luz.' },
  { slug: 'grounded', name: 'Grounded', fragrance: 'Sándalo', wax: 'Cera de coco', price_cents: 2800, stock: 18, description: 'Sándalo de fondo cremoso y madera suave para volver a lo familiar.' },
  { slug: 'soft-moments', name: 'Soft Moments', fragrance: 'Vainilla y ámbar', wax: 'Cera de soya', price_cents: 2600, stock: 4, description: 'Vainilla suave con un fondo cálido de ámbar.' },
  { slug: 'renewal', name: 'Renewal', fragrance: 'Bergamota y eucalipto', wax: 'Cera de coco', price_cents: 2900, stock: 71, description: 'Bergamota luminosa y un toque verde de eucalipto.' },
];
const styleOf = { stillness: 'floral', grounded: 'amaderado', 'soft-moments': 'calido', renewal: 'citrico' };
const waxNames = { beeswax: 'Cera de abeja', coconut: 'Cera de coco', soy: 'Cera de soya' };
const fragranceNames = {
  lavender: 'Lavanda', sandalwood: 'Sándalo', vanilla: 'Vainilla', bergamot: 'Bergamota',
  amber: 'Ámbar', fig: 'Higo', jasmine: 'Jazmín', eucalyptus: 'Eucalipto',
  'rose-oud': 'Rosa y oud', 'white-tea': 'Té blanco',
};
const vesselNames = {
  ceramic: 'Cerámica minimalista', 'amber-glass': 'Cristal ámbar',
  'white-marble': 'Mármol blanco', 'black-gold-glass': 'Cristal negro y dorado',
};
const vesselPhotos = { ceramic: 'stillness', 'amber-glass': 'soft-moments', 'white-marble': 'renewal', 'black-gold-glass': 'grounded' };
const zoneNames = {
  'santa-tecla': 'Santa Tecla', 'antiguo-cuscatlan': 'Antiguo Cuscatlán',
  'santa-elena': 'Santa Elena', escalon: 'Escalón',
};
const statusLabels = {
  test_ordered: 'Recibido', test_preparing: 'En preparación',
  test_ready: 'Listo para entrega', test_delivered: 'Entregado', test_cancelled: 'Cancelado',
};
const nextStatus = { test_ordered: 'test_preparing', test_preparing: 'test_ready', test_ready: 'test_delivered' };
const catalogKey = 'pausa-cart-v1';
const shippingPrice = 450;
const maxUnits = 12;
let catalog = catalogExamples;
let catalogConnected = false;
let editorial;
let filter = 'all';
let userSession;
let adminAllowed = false;
let deliveryMethod = 'scheduled';
let deliveryZone = '';
let checkoutOptIn = false;
let checkingOut = false;
let cart = readStorage(catalogKey, []);
if (!Array.isArray(cart)) cart = [];
cart = cart.filter((line) => line && Number.isInteger(line.quantity) && line.quantity > 0 &&
  line.quantity <= maxUnits && (typeof line.product_slug === 'string' || validCustom(line.custom)));

function readStorage(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The current session still works when browser storage is disabled.
  }
}
function el(tag, className, copy) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (copy != null) node.textContent = copy;
  return node;
}
function info(copy) {
  return el('p', 'notice', copy);
}
function addStatus(target) {
  const message = el('p', 'status-message');
  message.setAttribute('role', 'status');
  target.append(message);
  return message;
}
function setText(id, copy) {
  const node = byId(id);
  if (node) node.textContent = copy;
}
function say(copy) {
  const toast = byId('toast');
  if (!toast) return;
  clearTimeout(say.timer);
  toast.hidden = false;
  toast.textContent = copy;
  say.timer = setTimeout(() => { toast.hidden = true; }, 3200);
}
function button(copy, className, action) {
  const node = el('button', className, copy);
  node.type = 'button';
  if (action) node.addEventListener('click', action);
  return node;
}
function field(form, label, nativeControl) {
  const wrap = el('label', 'form-field');
  wrap.append(el('span', '', label), nativeControl);
  form.append(wrap);
}
function input(name, type = 'text', required = true) {
  const node = el('input');
  node.type = type;
  node.name = name;
  node.required = required;
  return node;
}
function select(options, initial, name) {
  const selectNode = el('select');
  selectNode.name = name;
  for (const [key, label] of Object.entries(options)) {
    const option = el('option', '', label);
    option.value = key;
    selectNode.append(option);
  }
  selectNode.value = initial;
  return selectNode;
}
function imagePath(value, fallback) {
  if (!value) return fallback;
  try {
    const url = new URL(value, document.baseURI);
    if (url.protocol === 'https:' || (url.origin === location.origin && url.protocol === 'http:')) return url.href;
  } catch {
    return fallback;
  }
  return fallback;
}
function image(src, alt) {
  const element = el('img');
  element.src = src;
  element.alt = alt;
  element.loading = 'lazy';
  element.decoding = 'async';
  return element;
}
function productImage(slug) {
  return 'assets/' + (Object.hasOwn(styleOf, slug) ? slug : 'stillness') + '.jpg';
}
function validCustom(custom) {
  return Boolean(custom && Object.hasOwn(waxNames, custom.wax) &&
    Object.hasOwn(fragranceNames, custom.fragrance) && Object.hasOwn(vesselNames, custom.vessel));
}
function customCost(custom) {
  const waxCost = { beeswax: 300, coconut: 100, soy: 0 };
  const vesselCost = { ceramic: 0, 'amber-glass': 200, 'white-marble': 800, 'black-gold-glass': 500 };
  return 3200 + waxCost[custom.wax] + vesselCost[custom.vessel];
}
function customLabel(custom) {
  return [waxNames[custom.wax], fragranceNames[custom.fragrance], vesselNames[custom.vessel]].join(' · ');
}
function customSelection() {
  const form = new FormData(byId('custom-form'));
  return Object.fromEntries(['wax', 'fragrance', 'vessel'].map((key) => [key, form.get(key)]));
}
function renderCustom() {
  const custom = customSelection();
  if (!validCustom(custom)) return;
  setText('custom-price', money(customCost(custom)));
  setText('custom-summary', customLabel(custom));
  const preview = byId('custom-image');
  if (preview) {
    preview.alt = 'Referencia de estilo para ' + vesselNames[custom.vessel].toLocaleLowerCase('es-SV');
    preview.src = custom.vessel === 'ceramic' ? 'assets/hero.jpg' : productImage(vesselPhotos[custom.vessel]);
  }
}
function rank(slug) {
  const index = catalogExamples.findIndex((item) => item.slug === slug);
  return index === -1 ? catalogExamples.length : index;
}
function renderCatalog() {
  const grid = byId('catalog-grid');
  if (!grid) return;
  const products = catalog.filter((item) => item.active !== false && (filter === 'all' || styleOf[item.slug] === filter));
  grid.replaceChildren();
  if (!products.length) {
    grid.append(info('No hay velas en esta selección.'));
    return;
  }
  for (const product of products) {
    const card = el('article', 'product-card');
    const visual = el('div', 'product-visual');
    visual.append(image(imagePath(product.image_url, productImage(product.slug)), product.name + ', foto de referencia'));
    const details = el('div', 'product-info');
    const header = el('div', 'product-heading');
    header.append(el('h3', '', product.name), el('span', 'product-price', money(product.price_cents)));
    const add = button('+', 'add-product', () => addItem({ product_slug: product.slug, quantity: 1 }));
    add.disabled = !product.stock;
    add.setAttribute('aria-label', 'Agregar ' + product.name + ' al carrito');
    const description = editorial?.products?.[product.slug]?.description ?? product.description;
    const line = el('div', 'product-bottom');
    const stockLabel = product.stock <= 0 ? 'Agotada' :
      product.stock <= 5 ? 'Últimas ' + product.stock + ' unidades' : 'Disponible';
    line.append(el('span', 'product-availability', stockLabel), add);
    details.append(header, el('p', 'product-notes', [product.fragrance, product.wax].join(' · ')),
      el('p', 'product-description', description), line);
    card.append(visual, details);
    grid.append(card);
  }
}
async function loadCatalog() {
  try {
    const remote = await PausaApi.catalog();
    catalog = remote.slice().sort((a, b) => rank(a.slug) - rank(b.slug));
    catalogConnected = true;
    setText('catalog-status', '');
  } catch {
    catalogConnected = false;
    setText('catalog-status', 'Catálogo de referencia. Si vuelve la conexión, podrás confirmar un pedido de prueba.');
  }
  renderCatalog();
}
function keyFor(line) {
  return line.product_slug || JSON.stringify(line.custom);
}
function itemCount() {
  return cart.reduce((sum, line) => sum + line.quantity, 0);
}
function cartItem(line) {
  if (line.custom) return { name: 'Vela personalizada', price: customCost(line.custom), stock: maxUnits,
    notes: customLabel(line.custom), image: productImage(vesselPhotos[line.custom.vessel]) };
  const product = catalog.find((entry) => entry.slug === line.product_slug && entry.active !== false);
  if (!product) return { name: 'Vela no disponible', price: 0, stock: 0, notes: '', image: productImage(line.product_slug) };
  return { name: product.name, price: product.price_cents, stock: product.stock, notes: product.fragrance,
    image: imagePath(product.image_url, productImage(product.slug)) };
}
function saveCart(render = true) {
  writeStorage(catalogKey, cart);
  setText('cart-count', itemCount());
  if (render && byId('cart-dialog')?.open) renderCart();
}
function addItem(item, fromStudio = false) {
  const match = cart.find((line) => keyFor(line) === keyFor(item));
  const product = cartItem(item);
  if (itemCount() >= maxUnits) {
    const message = 'Puedes agregar hasta 12 velas a cada pedido de prueba.';
    if (fromStudio) setText('custom-status', message);
    say(message);
    return;
  }
  if ((match?.quantity ?? 0) >= product.stock) {
    say('Ya agregaste las unidades disponibles de esta vela.');
    return;
  }
  if (match) match.quantity += 1;
  else cart.push(item);
  saveCart();
  const message = product.name + ' en el carrito.';
  if (fromStudio) setText('custom-status', message);
  say(message);
}
function changeQuantity(index, delta) {
  if (checkingOut) return;
  const line = cart[index];
  if (delta > 0 && (itemCount() >= maxUnits || line.quantity >= cartItem(line).stock)) return;
  line.quantity = Math.max(0, line.quantity + delta);
  if (!line.quantity) cart.splice(index, 1);
  saveCart();
  const next = byId('cart-body')?.querySelector('[data-quantity="' + index + ':' + delta + '"]');
  if (next && !next.disabled) next.focus();
  else byId('cart-body')?.querySelector('button:not([disabled])')?.focus();
}
function openDialog(id) {
  const dialog = byId(id + '-dialog');
  if (dialog && !dialog.open) dialog.showModal();
}
function deliveryLabel(order) {
  return order.delivery_method === 'scheduled'
    ? 'Entrega programada en ' + (zoneNames[order.delivery_zone] || 'zona autorizada')
    : 'Envío coordinado por Uber desde Bosques de la Escalón';
}
function renderReceipt(order) {
  const body = byId('cart-body');
  const h = el('h2', '', 'Pedido de prueba recibido');
  h.tabIndex = -1;
  body.replaceChildren(h, el('p', '', 'Referencia ' + order.id), info('Total de prueba ' + money(order.total_cents) + '. No se realizó un cobro.'),
    el('p', '', deliveryLabel(order)), el('p', '', 'Disponibilidad estimada ' + dates.format(new Date(order.available_from)) + '.'),
    button('Ver mis pedidos', 'drawer-action', async () => {
      byId('cart-dialog').close();
      await openPanel('account');
    }));
  if (byId('cart-dialog').open) h.focus();
}
function renderCart() {
  const body = byId('cart-body');
  if (!body) return;
  const content = el('div', 'panel-stack');
  body.replaceChildren(content);
  if (!cart.length) {
    const link = el('a', 'drawer-action', 'Explorar la colección');
    link.href = '#coleccion';
    link.addEventListener('click', () => byId('cart-dialog').close());
    content.append(info('Tu carrito está vacío.'), link);
    return;
  }

  let subtotal = 0;
  let invalidStock = false;
  for (let i = 0; i < cart.length; i += 1) {
    const line = cart[i];
    const item = cartItem(line);
    const row = el('div', 'cart-line');
    row.append(image(item.image, ''));
    const details = el('div');
    details.append(el('strong', '', item.name), el('p', '', item.notes), el('span', '', money(item.price * line.quantity)));
    if (line.quantity > item.stock) {
      invalidStock = true;
      details.append(el('p', 'notice', item.stock ? 'Solo quedan ' + item.stock + ' unidades.' : 'Producto agotado.'));
    }
    const controls = el('div', 'cart-quantity');
    const less = button('−', 'quiet-action', () => changeQuantity(i, -1));
    const more = button('+', 'quiet-action', () => changeQuantity(i, 1));
    const remove = button('Quitar', 'quiet-action', () => changeQuantity(i, -line.quantity));
    less.setAttribute('aria-label', 'Quitar una unidad de ' + item.name);
    more.setAttribute('aria-label', 'Agregar una unidad de ' + item.name);
    remove.setAttribute('aria-label', 'Quitar ' + item.name + ' del carrito');
    less.dataset.quantity = i + ':-1';
    more.dataset.quantity = i + ':1';
    more.disabled = itemCount() >= maxUnits || line.quantity >= item.stock;
    for (const control of [less, more, remove]) control.disabled ||= checkingOut;
    controls.append(less, el('span', '', line.quantity), more, remove);
    details.append(controls);
    row.append(details);
    content.append(row);
    subtotal += item.price * line.quantity;
  }

  const form = el('form', 'panel-stack');
  const option = select({ scheduled: 'Entrega programada', uber: 'Uber a cargo del cliente' }, deliveryMethod, 'delivery');
  const zone = select({ '': 'Selecciona una zona', ...zoneNames }, deliveryZone, 'zone');
  zone.required = deliveryMethod === 'scheduled';
  const optIn = input('opt-in', 'checkbox', false);
  optIn.checked = checkoutOptIn;
  optIn.addEventListener('change', () => { checkoutOptIn = optIn.checked; });
  option.addEventListener('change', () => {
    deliveryMethod = option.value;
    renderCart();
    byId('cart-body')?.querySelector('[name="delivery"]')?.focus();
  });
  zone.addEventListener('change', () => { deliveryZone = zone.value; });
  field(form, 'Método de entrega de prueba', option);
  if (deliveryMethod === 'scheduled') field(form, 'Zona de entrega', zone);
  for (const control of [option, zone, optIn]) control.disabled = checkingOut;
  const custom = cart.some((line) => Boolean(line.custom));
  const timeCopy = custom ? 'Tu pedido incluye una vela personalizada. Preparación estimada de 7 días antes de coordinar la entrega.'
    : 'Entrega programada de referencia dentro de las próximas 24 horas para velas en stock.';
  const deliveryCopy = deliveryMethod === 'scheduled' ? timeCopy + ' Aquí no se reserva una hora.'
    : 'Salida desde Bosques de la Escalón. El cliente coordina y paga el transporte por separado.' + (custom ? ' Preparación estimada de 7 días.' : '');
  form.append(info(deliveryCopy));
  field(form, 'Quiero recibir The Slow Living Journal por correo (opcional).', optIn);
  const shipping = deliveryMethod === 'scheduled' ? shippingPrice : 0;
  const total = el('dl', 'cart-totals');
  total.append(el('dt', '', 'Subtotal'), el('dd', '', money(subtotal)),
    el('dt', '', deliveryMethod === 'scheduled' ? 'Entrega de prueba' : 'Transporte Uber'), el('dd', '', deliveryMethod === 'scheduled' ? money(shipping) : 'Por separado'),
    el('dt', '', 'Total de prueba'), el('dd', '', money(subtotal + shipping)));
  form.append(total, info('Tienda en modo de prueba. No se solicitan tarjetas ni se realizan cobros.'));
  let submit;
  if (!catalogConnected) {
    form.append(info('El servicio de pedidos está temporalmente desconectado.'));
    form.append(button('Volver a comprobar la conexión', 'quiet-action', async () => {
      await loadCatalog();
      renderCart();
    }));
  } else if (!userSession?.user) {
    form.append(button('Entrar para continuar', 'drawer-action', async () => {
      byId('cart-dialog').close();
      await openPanel('account', true);
    }));
  } else {
    submit = button(checkingOut ? 'Confirmando…' : 'Confirmar pedido de prueba', 'drawer-action');
    submit.type = 'submit';
    submit.disabled = invalidStock || checkingOut;
    form.append(submit);
  }
  const message = addStatus(form);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!submit || !form.reportValidity() || checkingOut || invalidStock || !catalogConnected || !userSession?.user) return;

    checkingOut = true;
    for (const control of body.querySelectorAll('button, select, input')) control.disabled = true;
    submit.textContent = 'Confirmando…';
    message.textContent = 'Guardando el pedido de prueba…';
    const details = {
      p_items: cart.map((line) => line.custom ? { custom: line.custom, quantity: line.quantity } : { product_slug: line.product_slug, quantity: line.quantity }),
      p_delivery_method: deliveryMethod,
      p_delivery_zone: deliveryMethod === 'scheduled' ? deliveryZone : null,
      p_newsletter_opt_in: checkoutOptIn,
    };
    const fingerprint = JSON.stringify({ account: userSession.user.id, details });
    const pending = readStorage('pausa-checkout-pending-v1', {});
    const id = pending?.fingerprint === fingerprint ? pending.id : crypto.randomUUID();
    writeStorage('pausa-checkout-pending-v1', { fingerprint, id });
    try {
      const order = await PausaApi.placeOrder({ p_request_id: id, ...details });
      cart = [];
      checkoutOptIn = false;
      checkingOut = false;
      writeStorage('pausa-checkout-pending-v1', null);
      saveCart(false);
      renderReceipt(order);
      loadCatalog();
    } catch (error) {
      checkingOut = false;
      await loadCatalog();
      if (error.status === 401) await updateSession();
      renderCart();
      const status = byId('cart-body')?.querySelector('.status-message');
      if (status) status.textContent = error.message;
    }
  });
  content.append(form);
}

function renderJournal() {
  const list = byId('journal-list');
  if (!list || !editorial?.journal) return;
  list.replaceChildren();
  for (const entry of editorial.journal) {
    const row = el('article', 'article-item');
    const content = el('div', 'article-info');
    const trigger = button(entry.title + ' ↗', 'quiet-action', () => {
      const body = byId('article-body');
      if (!body) return;
      const heading = el('h2', '', entry.title);
      body.replaceChildren(el('p', 'article-tag', entry.tag + ' · ' + entry.minutes + ' min'), heading,
        ...entry.paragraphs.map((paragraph) => el('p', '', paragraph)));
      openDialog('article');
    });
    trigger.setAttribute('aria-label', 'Leer ' + entry.title);
    const title = el('h3');
    title.append(trigger);
    content.append(el('p', 'article-tag', entry.tag + ' · ' + entry.minutes + ' min'), title, el('p', '', entry.summary));
    row.append(content);
    list.append(row);
  }
}
async function loadEditorial() {
  try {
    const response = await fetch('./editorial.json');
    if (!response.ok) return;
    editorial = await response.json();
    renderJournal();
    renderCatalog();
  } catch {
    if (byId('journal-list') && !byId('journal-list').children.length) {
      byId('journal-list').append(info('El diario no está disponible por el momento.'));
    }
  }
}
async function updateSession() {
  try {
    userSession = await PausaApi.session();
  } catch {
    userSession = null;
  }
  try {
    adminAllowed = Boolean(userSession && await PausaApi.isStaff());
  } catch {
    adminAllowed = false;
  }
  for (const trigger of document.querySelectorAll('[data-open="admin"]')) trigger.hidden = !adminAllowed;
  return userSession;
}
function orderCard(order) {
  const article = el('article', 'order-item panel-stack');
  article.append(el('strong', '', 'Pedido de prueba · ' + (statusLabels[order.status] ?? order.status)),
    el('small', '', (order.id ?? '') + ' · ' + dates.format(new Date(order.created_at))),
    el('p', '', deliveryLabel(order)));
  const lines = el('ul', 'order-lines');
  for (const item of order.order_items ?? []) {
    const name = item.custom && validCustom(item.custom) ? item.name + ' · ' + customLabel(item.custom) : item.name;
    lines.append(el('li', '', item.quantity + ' × ' + name));
  }
  article.append(lines, el('strong', '', money(order.total_cents)));
  return article;
}
async function renderAccount(fromCart = false) {
  const body = byId('account-body');
  const panel = el('div', 'panel-stack');
  body.replaceChildren(panel);
  if (userSession?.user) {
    panel.append(el('p', '', userSession.user.email),
      button('Cerrar sesión', 'quiet-action', async () => {
        try {
          await PausaApi.logout();
        } catch {
          say('Sesión cerrada en este navegador.');
        }
        await updateSession();
        renderAccount();
      }));
    if (fromCart) panel.append(button('Volver al carrito', 'drawer-action', () => {
      byId('account-dialog').close();
      openPanel('cart');
    }));
    panel.append(el('h2', '', 'Mis pedidos de prueba'));
    const orders = el('div', 'panel-stack');
    panel.append(orders);
    try {
      const records = await PausaApi.getOrders();
      orders.replaceChildren(...(records.length ? records.map(orderCard) : [info('Aún no tienes pedidos de prueba.')]));
    } catch (error) {
      orders.replaceChildren(info(error.message));
    }
    return;
  }

  const form = el('form', 'panel-stack');
  const email = input('email', 'email');
  email.autocomplete = 'email';
  email.maxLength = 254;
  email.autofocus = true;
  const password = input('password', 'password');
  password.autocomplete = 'current-password';
  password.minLength = 8;
  const submit = button('Entrar', 'drawer-action');
  submit.type = 'submit';
  const signup = button('Solicitar registro de prueba', 'quiet-action', () => {
    const registering = submit.value === 'register';
    submit.value = registering ? 'login' : 'register';
    submit.textContent = registering ? 'Entrar' : 'Crear cuenta de prueba';
    signup.textContent = registering ? 'Solicitar registro de prueba' : 'Ya tengo una cuenta';
    password.autocomplete = registering ? 'current-password' : 'new-password';
    status.textContent = registering ? '' : 'El registro por correo está disponible para direcciones autorizadas durante la prueba.';
  });
  field(form, 'Correo electrónico', email);
  field(form, 'Contraseña', password);
  form.append(submit, signup);
  const status = addStatus(form);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    submit.disabled = signup.disabled = true;
    status.textContent = 'Un momento…';
    try {
      const registering = submit.value === 'register';
      userSession = registering
        ? await PausaApi.signup(email.value, password.value)
        : await PausaApi.login(email.value, password.value);
      if (!userSession?.user && registering) {
        status.textContent = 'Revisa tu correo para confirmar el registro de prueba.';
        return;
      }
      await updateSession();
      if (fromCart) {
        byId('account-dialog').close();
        await openPanel('cart');
      } else {
        await renderAccount();
      }
    } catch (error) {
      status.textContent = error.message;
    } finally {
      submit.disabled = signup.disabled = false;
    }
  });
  panel.append(info('Usa tu cuenta de prueba para consultar y seguir tus pedidos.'), form);
}

async function renderAdmin() {
  const body = byId('admin-body');
  const panel = el('div', 'panel-stack');
  body.replaceChildren(panel);
  if (!adminAllowed) {
    panel.append(info('Acceso reservado al personal autorizado.'));
    return;
  }
  panel.append(info('Inventario y pedidos de prueba.'));
  try {
    const data = await PausaApi.adminData();
    panel.append(el('p', '', 'Pedidos · ' + data.orders.length + ' | Suscriptores · ' + (data.subscriberCount ?? 'Sin conteo')),
      el('h2', '', 'Inventario'));
    for (const product of data.products.slice().sort((a, b) => rank(a.slug) - rank(b.slug))) {
      const form = el('form', 'panel-stack inventory-item');
      const price = input('price', 'number');
      price.value = (product.price_cents / 100).toFixed(2);
      price.min = '0.01';
      price.step = '0.01';
      const stock = input('stock', 'number');
      stock.value = product.stock;
      stock.min = '0';
      stock.step = '1';
      const photo = input('photo', 'url', false);
      photo.value = product.image_url ?? '';
      const active = input('active', 'checkbox', false);
      active.checked = product.active;
      const save = button('Guardar cambios', 'quiet-action');
      save.type = 'submit';
      const stockAlert = el('p', 'notice', product.stock <= 5 ? 'Stock bajo' : '');
      form.append(el('h3', '', product.name), stockAlert);
      field(form, 'Precio en USD', price);
      field(form, 'Unidades en stock', stock);
      field(form, 'URL de la fotografía', photo);
      field(form, 'Visible en la tienda', active);
      form.append(save);
      const status = addStatus(form);
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        save.disabled = true;
        try {
          const updated = await PausaApi.updateProduct(product.slug, { price_cents: Math.round(Number(price.value) * 100),
            stock: Number(stock.value), image_url: photo.value || null, active: active.checked });
          stockAlert.textContent = updated.stock <= 5 ? 'Stock bajo' : '';
          status.textContent = 'Cambios guardados.';
          await loadCatalog();
        } catch (error) {
          status.textContent = error.message;
        } finally {
          save.disabled = false;
        }
      });
      panel.append(form);
    }
    panel.append(el('h2', '', 'Pedidos y entregas'));
    const newsletter = el('details', 'panel-stack');
    newsletter.append(el('summary', '', 'Borrador editorial de ejemplo'));
    if (editorial?.newsletter?.issue) {
      newsletter.append(el('h3', '', editorial.newsletter.issue.subject),
        ...editorial.newsletter.issue.paragraphs.map((paragraph) => el('p', '', paragraph)));
    }
    panel.append(newsletter);
    if (!data.orders.length) panel.append(info('Todavía no hay pedidos de prueba.'));
    for (const order of data.orders) {
      const card = orderCard(order);
      const next = nextStatus[order.status];
      if (next) {
        const form = el('form', 'panel-stack');
        const state = select({ [next]: statusLabels[next], test_cancelled: statusLabels.test_cancelled }, next, 'state');
        field(form, 'Actualizar estado del pedido', state);
        const save = button('Guardar estado', 'quiet-action');
        save.type = 'submit';
        form.append(save);
        const status = addStatus(form);
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          if (state.value === 'test_cancelled' && !confirm('¿Cancelar este pedido de prueba y devolver las unidades al stock?')) return;
          save.disabled = true;
          try {
            await PausaApi.setOrderStatus(order.id, state.value);
            await loadCatalog();
            await renderAdmin();
          } catch (error) {
            status.textContent = error.message;
          } finally {
            save.disabled = false;
          }
        });
        card.append(form);
      }
      panel.append(card);
    }
  } catch (error) {
    panel.append(info(error.message));
  }
}

async function openPanel(name, fromCart = false) {
  if (name === 'cart') {
    renderCart();
    openDialog('cart');
    return;
  }
  await updateSession();
  if (name === 'account') {
    renderAccount(fromCart);
    openDialog('account');
  }
  if (name === 'admin') {
    renderAdmin();
    openDialog('admin');
  }
}
for (const trigger of document.querySelectorAll('[data-open]')) {
  trigger.addEventListener('click', () => openPanel(trigger.dataset.open));
}
for (const trigger of document.querySelectorAll('[data-filter]')) {
  trigger.addEventListener('click', () => {
    filter = trigger.dataset.filter;
    for (const control of document.querySelectorAll('[data-filter]')) {
      control.setAttribute('aria-pressed', String(control.dataset.filter === filter));
    }
    renderCatalog();
  });
}
byId('custom-form')?.addEventListener('change', () => {
  setText('custom-status', '');
  renderCustom();
});
byId('custom-form')?.addEventListener('submit', (event) => {
  event.preventDefault();
  const custom = customSelection();
  if (validCustom(custom)) addItem({ custom, quantity: 1 }, true);
});
byId('newsletter-form')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  if (!values.get('consent')) {
    setText('newsletter-status', 'Marca la casilla si deseas recibir el diario.');
    return;
  }
  const submit = form.querySelector('[type="submit"]');
  if (submit) submit.disabled = true;
  try {
    await PausaApi.subscribe(String(values.get('email')));
    form.reset();
    setText('newsletter-status', 'Tu suscripción ha quedado registrada.');
  } catch (error) {
    setText('newsletter-status', error.message);
  } finally {
    if (submit) submit.disabled = false;
  }
});
renderCatalog();
if (byId('custom-form')) renderCustom();
saveCart(false);
loadCatalog();
loadEditorial();
updateSession();


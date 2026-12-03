// Loja de prévia: catálogo, página de produto e carrinho (localStorage).
const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const byId = id => PRODUTOS.find(p => p.id === id);

function precoDe(p, escolhas = {}) {
  if (p.precos) {
    const tam = escolhas['Tamanho'] || Object.keys(p.precos)[0];
    return p.precos[tam];
  }
  return p.preco;
}
const precoMin = p => (p.precos ? Math.min(...Object.values(p.precos)) : p.preco);

/* ---------- carrinho ---------- */
const CART_KEY = 'naju_cart';
const cart = {
  items: JSON.parse(localStorage.getItem(CART_KEY) || '[]'),
  save() { localStorage.setItem(CART_KEY, JSON.stringify(this.items)); renderCart(); },
  add(id, escolhas, qty = 1) {
    const key = id + '|' + JSON.stringify(escolhas);
    const found = this.items.find(i => i.key === key);
    if (found) found.qty += qty; else this.items.push({ key, id, escolhas, qty });
    this.save();
  },
  setQty(key, qty) {
    const it = this.items.find(i => i.key === key);
    if (!it) return;
    it.qty = qty;
    if (it.qty <= 0) this.items = this.items.filter(i => i.key !== key);
    this.save();
  },
  count() { return this.items.reduce((s, i) => s + i.qty, 0); },
  total() { return this.items.reduce((s, i) => s + precoDe(byId(i.id), i.escolhas) * i.qty, 0); },
};

function injectCart() {
  document.body.insertAdjacentHTML('beforeend', `
    <div class="drawer-overlay" id="drawerOverlay"></div>
    <aside class="drawer" id="cartDrawer" aria-label="Sacola">
      <div class="drawer__head">
        <h3>Sua sacola</h3>
        <button class="drawer__close" id="drawerClose" aria-label="Fechar">×</button>
      </div>
      <div class="drawer__body" id="cartItems"></div>
      <div class="drawer__foot" id="cartFoot">
        <div class="drawer__total"><span>Subtotal</span><strong id="cartTotal"></strong></div>
        <p class="drawer__note">Frete calculado na finalização.</p>
        <button class="btn btn--solid btn--block" id="checkoutBtn">Finalizar compra</button>
      </div>
    </aside>
    <div class="modal" id="checkoutModal">
      <div class="modal__box">
        <svg class="lotus lotus--big" viewBox="0 0 48 32" aria-hidden="true"><path d="M24 2c4 5 5 11 0 22-5-11-4-17 0-22Zm0 22c3-7 8-11 15-12-1 7-7 12-15 12Zm0 0c-3-7-8-11-15-12 1 7 7 12 15 12Zm0 0c6-2 12-2 20 1-6 3-13 3-20-1Zm0 0c-6-2-12-2-20 1 6 3 13 3 20-1Z" fill="none" stroke="currentColor" stroke-width=".8"/></svg>
        <h3>Prévia da loja</h3>
        <p>Na loja Shopify, este botão abre o checkout seguro com Pix, cartão e boleto, e o cálculo de frete.</p>
        <button class="btn btn--outline" id="modalClose">Entendi</button>
      </div>
    </div>`);

  const open = () => document.body.classList.add('cart-open');
  const close = () => document.body.classList.remove('cart-open');
  document.querySelectorAll('[data-open-cart]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); open(); }));
  document.getElementById('drawerOverlay').addEventListener('click', close);
  document.getElementById('drawerClose').addEventListener('click', close);
  document.addEventListener('keydown', e => e.key === 'Escape' && close());
  document.getElementById('checkoutBtn').addEventListener('click', () => document.getElementById('checkoutModal').classList.add('show'));
  document.getElementById('modalClose').addEventListener('click', () => document.getElementById('checkoutModal').classList.remove('show'));
  window.openCart = open;
  renderCart();
}

function renderCart() {
  document.querySelectorAll('[data-cart-count]').forEach(el => {
    const n = cart.count();
    el.textContent = n;
    el.classList.toggle('has', n > 0);
  });
  const box = document.getElementById('cartItems');
  if (!box) return;
  const foot = document.getElementById('cartFoot');
  if (!cart.items.length) {
    box.innerHTML = `<div class="drawer__empty"><p>Sua sacola está vazia.</p><a href="loja.html" class="btn btn--link">Ver a loja <span>→</span></a></div>`;
    foot.style.display = 'none';
    return;
  }
  foot.style.display = '';
  box.innerHTML = cart.items.map(i => {
    const p = byId(i.id);
    if (!p) return '';
    const opts = Object.values(i.escolhas).join(' · ');
    return `<div class="line">
      <a href="produto.html?id=${p.id}" class="line__img"><img src="${p.img}" alt="${p.nome}"></a>
      <div class="line__info">
        <a href="produto.html?id=${p.id}" class="line__name">${p.nome}</a>
        ${opts ? `<span class="line__opts">${opts}</span>` : ''}
        <div class="line__row">
          <div class="qty qty--sm">
            <button data-q="${i.key}" data-d="-1" aria-label="Diminuir">−</button><span>${i.qty}</span><button data-q="${i.key}" data-d="1" aria-label="Aumentar">+</button>
          </div>
          <span class="line__price">${brl(precoDe(p, i.escolhas) * i.qty)}</span>
        </div>
      </div>
    </div>`;
  }).join('');
  box.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => {
    const it = cart.items.find(x => x.key === b.dataset.q);
    cart.setQty(b.dataset.q, it.qty + Number(b.dataset.d));
  }));
  document.getElementById('cartTotal').textContent = brl(cart.total());
}

/* ---------- cards ---------- */
function cardHTML(p) {
  const desde = p.precos ? 'a partir de ' : '';
  return `<article class="product reveal">
    <a href="produto.html?id=${p.id}" class="product__img">
      <img src="${p.img}" alt="${p.nome}" loading="lazy" />
      <span class="product__quick">Ver produto</span>
    </a>
    <p class="product__tag">${CATEGORIAS.find(c => c.id === p.categoria).nome}</p>
    <h3><a href="produto.html?id=${p.id}">${p.nome}</a></h3>
    <p class="product__desc">${p.resumo}</p>
    <p class="product__price">${desde}${brl(precoMin(p))}</p>
  </article>`;
}

function renderGrid(el, list) {
  el.innerHTML = list.map(cardHTML).join('');
  if (window.observeReveals) window.observeReveals(el);
}

/* ---------- página da loja ---------- */
function initLoja() {
  const grid = document.getElementById('shopGrid');
  const chips = document.getElementById('chips');
  const count = document.getElementById('shopCount');
  if (!grid) return;
  const params = new URLSearchParams(location.search);
  let atual = params.get('c') || 'todos';
  chips.innerHTML = [{ id: 'todos', nome: 'Todos' }, ...CATEGORIAS]
    .map(c => `<button class="chip" data-c="${c.id}">${c.nome}</button>`).join('');
  const sort = document.getElementById('sort');

  function draw() {
    let list = atual === 'todos' ? [...PRODUTOS] : PRODUTOS.filter(p => p.categoria === atual);
    if (sort.value === 'menor') list.sort((a, b) => precoMin(a) - precoMin(b));
    if (sort.value === 'maior') list.sort((a, b) => precoMin(b) - precoMin(a));
    renderGrid(grid, list);
    count.textContent = `${list.length} ${list.length === 1 ? 'produto' : 'produtos'}`;
    chips.querySelectorAll('.chip').forEach(b => b.classList.toggle('active', b.dataset.c === atual));
  }
  chips.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    atual = b.dataset.c;
    history.replaceState(null, '', atual === 'todos' ? 'loja.html' : `loja.html?c=${atual}`);
    draw();
  });
  sort.addEventListener('change', draw);
  draw();
}

/* ---------- página de produto ---------- */
function initProduto() {
  const root = document.getElementById('pdp');
  if (!root) return;
  const p = byId(new URLSearchParams(location.search).get('id')) || PRODUTOS[0];
  document.title = `${p.nome} · Naju Aromas`;
  const escolhas = {};
  Object.entries(p.opcoes || {}).forEach(([k, v]) => (escolhas[k] = v[0]));
  const cat = CATEGORIAS.find(c => c.id === p.categoria);

  root.innerHTML = `
    <div class="pdp__media reveal"><div class="pdp__img"><img src="${p.img}" alt="${p.nome}"></div></div>
    <div class="pdp__info">
      <nav class="crumbs"><a href="loja.html">Loja</a> / <a href="loja.html?c=${cat.id}">${cat.nome}</a></nav>
      <h1 class="pdp__title">${p.nome}</h1>
      <p class="pdp__price" id="pdpPrice"></p>
      <p class="pdp__desc">${p.descricao}</p>
      <div id="pdpOptions">
        ${Object.entries(p.opcoes || {}).map(([k, v]) => `
          <div class="opt">
            <p class="opt__label">${k}: <span data-sel="${k}">${v[0]}</span></p>
            <div class="opt__values">${v.map((val, i) => `<button class="pill${i === 0 ? ' active' : ''}" data-k="${k}" data-v="${val}">${val}</button>`).join('')}</div>
          </div>`).join('')}
      </div>
      <div class="pdp__buy">
        <div class="qty"><button id="qMinus" aria-label="Diminuir">−</button><span id="qVal">1</span><button id="qPlus" aria-label="Aumentar">+</button></div>
        <button class="btn btn--solid btn--grow" id="addBtn">Adicionar à sacola</button>
      </div>
      <ul class="perks">
        <li>Feito à mão em pequenos lotes</li>
        <li>Embalagem para presente disponível</li>
        <li>Pix, cartão e boleto</li>
      </ul>
      <details class="acc" open><summary>Como usar</summary><p>Retire a tampa, coloque as varetas e vire-as a cada 3 ou 4 dias para renovar o aroma. Mantenha longe do sol direto e de superfícies sensíveis.</p></details>
      <details class="acc"><summary>Entrega</summary><p>Enviamos para todo o Brasil. O prazo e o valor do frete são calculados na finalização da compra.</p></details>
    </div>`;

  if (window.observeReveals) window.observeReveals(root);
  let qty = 1;
  const priceEl = document.getElementById('pdpPrice');
  const updatePrice = () => (priceEl.textContent = brl(precoDe(p, escolhas)));
  updatePrice();
  root.querySelectorAll('.pill').forEach(b => b.addEventListener('click', () => {
    escolhas[b.dataset.k] = b.dataset.v;
    root.querySelectorAll(`.pill[data-k="${b.dataset.k}"]`).forEach(x => x.classList.toggle('active', x === b));
    root.querySelector(`[data-sel="${b.dataset.k}"]`).textContent = b.dataset.v;
    updatePrice();
  }));
  const qVal = document.getElementById('qVal');
  document.getElementById('qMinus').onclick = () => { qty = Math.max(1, qty - 1); qVal.textContent = qty; };
  document.getElementById('qPlus').onclick = () => { qty++; qVal.textContent = qty; };
  document.getElementById('addBtn').onclick = () => {
    cart.add(p.id, { ...escolhas }, qty);
    window.openCart();
  };

  const rel = document.getElementById('related');
  if (rel) renderGrid(rel, PRODUTOS.filter(x => x.categoria === p.categoria && x.id !== p.id).concat(PRODUTOS.filter(x => x.categoria !== p.categoria)).slice(0, 3));
}

/* ---------- home: destaques ---------- */
function initHome() {
  const el = document.getElementById('featuredGrid');
  if (el) renderGrid(el, ['difusor-de-varetas', 'agua-para-lencois', 'aromatizador-floral', 'difusor-botanico', 'kit-lavanda', 'difusor-floral-cha-branco'].map(byId));
}

document.addEventListener('DOMContentLoaded', () => {
  injectCart();
  initHome();
  initLoja();
  initProduto();
});

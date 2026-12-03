(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const designMode = window.Shopify && window.Shopify.designMode;

  /* ---------- dinheiro ---------- */
  function money(cents) {
    const fmt = (window.naju && window.naju.moneyFormat) || 'R$ {{amount_with_comma_separator}}';
    const v = (cents / 100);
    const withComma = v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const noDec = Math.round(v).toLocaleString('pt-BR');
    return fmt
      .replace(/\{\{\s*amount_with_comma_separator\s*\}\}/, withComma)
      .replace(/\{\{\s*amount_no_decimals_with_comma_separator\s*\}\}/, noDec)
      .replace(/\{\{\s*amount_no_decimals\s*\}\}/, Math.round(v).toLocaleString('en-US'))
      .replace(/\{\{\s*amount\s*\}\}/, v.toLocaleString('en-US', { minimumFractionDigits: 2 }));
  }

  /* ---------- nav ---------- */
  const nav = $('#nav');
  if (nav) {
    const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 40 || nav.dataset.solid === 'true');
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
  const toggle = $('#navToggle');
  const links = $('#navLinks');
  if (toggle && links) {
    toggle.addEventListener('click', () => { toggle.classList.toggle('open'); links.classList.toggle('open'); });
    $$('a', links).forEach(a => a.addEventListener('click', () => { toggle.classList.remove('open'); links.classList.remove('open'); }));
  }

  /* ---------- reveal ---------- */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }) : null;
  function observeReveals(root = document) {
    $$('.reveal:not(.in)', root).forEach((el, i) => {
      if (!io || designMode) { el.classList.add('in'); return; }
      el.style.transitionDelay = `${(i % 4) * 90}ms`;
      io.observe(el);
    });
  }
  observeReveals();
  document.addEventListener('shopify:section:load', e => observeReveals(e.target));

  /* ---------- sacola (gaveta) ---------- */
  const SECTION = 'cart-drawer';
  const openCart = () => document.body.classList.add('cart-open');
  const closeCart = () => document.body.classList.remove('cart-open');

  function renderDrawer(html) {
    if (!html) return;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const fresh = doc.getElementById('cart-drawer-root');
    const current = document.getElementById('cart-drawer-root');
    if (fresh && current) {
      current.replaceWith(fresh);
      const count = fresh.dataset.count || '0';
      $$('[data-cart-count]').forEach(el => { el.textContent = count; el.classList.toggle('has', Number(count) > 0); });
    }
  }

  async function refreshDrawer() {
    const res = await fetch(`${window.location.pathname}?sections=${SECTION}`);
    const data = await res.json();
    renderDrawer(data[SECTION]);
  }

  document.addEventListener('click', async e => {
    if (e.target.closest('[data-open-cart]') && !document.body.classList.contains('template-cart')) {
      e.preventDefault();
      openCart();
      return;
    }
    if (e.target.closest('[data-close-cart]')) { closeCart(); return; }

    const qtyBtn = e.target.closest('#cart-drawer-root [data-line]');
    if (qtyBtn) {
      qtyBtn.disabled = true;
      const res = await fetch(`${window.naju.routes.cart_change}.js`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ line: Number(qtyBtn.dataset.line), quantity: Number(qtyBtn.dataset.qty), sections: SECTION }),
      });
      const data = await res.json();
      if (data.sections) renderDrawer(data.sections[SECTION]); else refreshDrawer();
    }
  });
  document.addEventListener('keydown', e => e.key === 'Escape' && closeCart());

  /* ---------- produto ---------- */
  $$('[data-product-section]').forEach(section => {
    const jsonEl = $('[data-product-json]', section);
    if (!jsonEl) return;
    const product = JSON.parse(jsonEl.textContent);
    const form = $('.pdp__form', section);
    const idInput = $('[data-variant-id]', section);
    const priceEl = $('[data-price]', section);
    const compareEl = $('[data-compare]', section);
    const addBtn = $('[data-add-button]', section);
    const errorEl = $('[data-error]', section);
    const mainImg = $('[data-main-image]', section);
    const qtyInput = $('[data-qty-input]', section);

    const current = (product.variants.find(v => String(v.id) === idInput.value) || product.variants[0]);
    const selected = [...current.options];

    function setImage(src) {
      const img = mainImg && $('img', mainImg);
      if (!img || !src) return;
      img.removeAttribute('srcset');
      img.src = src;
    }

    function update() {
      const variant = product.variants.find(v => v.options.every((o, i) => o === selected[i]));
      $$('.pill', section).forEach(p => p.classList.toggle('active', selected[Number(p.dataset.opt)] === p.dataset.value));
      selected.forEach((val, i) => { const s = $(`[data-sel="${i}"]`, section); if (s) s.textContent = val; });
      if (!variant) {
        addBtn.disabled = true; addBtn.textContent = 'Indisponível';
        return;
      }
      idInput.value = variant.id;
      priceEl.textContent = money(variant.price);
      if (variant.compare_at_price > variant.price) { compareEl.hidden = false; compareEl.textContent = money(variant.compare_at_price); }
      else compareEl.hidden = true;
      addBtn.disabled = !variant.available;
      addBtn.textContent = variant.available ? 'Adicionar à sacola' : 'Esgotado';
      if (variant.featured_image) setImage(variant.featured_image.src);
      const url = new URL(window.location.href);
      url.searchParams.set('variant', variant.id);
      window.history.replaceState({}, '', url);
    }

    $$('.pill', section).forEach(p => p.addEventListener('click', () => {
      selected[Number(p.dataset.opt)] = p.dataset.value;
      update();
    }));

    $$('.pdp__thumb', section).forEach(t => t.addEventListener('click', () => {
      $$('.pdp__thumb', section).forEach(x => x.classList.toggle('active', x === t));
      setImage(t.dataset.src);
    }));

    const minus = $('[data-qty-minus]', section);
    const plus = $('[data-qty-plus]', section);
    if (minus) minus.addEventListener('click', () => { qtyInput.value = Math.max(1, Number(qtyInput.value) - 1); });
    if (plus) plus.addEventListener('click', () => { qtyInput.value = Number(qtyInput.value) + 1; });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      errorEl.hidden = true;
      addBtn.classList.add('loading');
      const body = new FormData(form);
      body.append('sections', SECTION);
      try {
        const res = await fetch(`${window.naju.routes.cart_add}.js`, { method: 'POST', body, headers: { Accept: 'application/json' } });
        const data = await res.json();
        if (data.status) {
          errorEl.textContent = data.description || data.message || 'Não foi possível adicionar.';
          errorEl.hidden = false;
        } else {
          if (data.sections) renderDrawer(data.sections[SECTION]); else await refreshDrawer();
          openCart();
        }
      } catch (err) {
        form.submit();
      } finally {
        addBtn.classList.remove('loading');
      }
    });
  });

  /* ---------- ordenação da coleção ---------- */
  const sort = $('[data-sort]');
  if (sort) sort.addEventListener('change', () => {
    const url = new URL(window.location.href);
    url.searchParams.set('sort_by', sort.value);
    url.searchParams.delete('page');
    window.location.href = url.toString();
  });
})();

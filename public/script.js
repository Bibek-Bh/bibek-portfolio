// =========================================================
// Bibek Bhandari — site interactions (Astro version)
// Active nav state is rendered server-side; everything else
// is the same as the static version.
// =========================================================

document.addEventListener('DOMContentLoaded', () => {
  setupNavToggle();
  setupSectionLabelTyping();
  setupFadeIn();
  setupContactForm();
  setupBlog();
  setupPlacesWeb();
  setupSuggestionForms();
  setupDownloads();
  setupProgressBars();
});

function setupNavToggle() {
  const toggle = document.querySelector('.nav-toggle');
  const links  = document.querySelector('.nav-links');
  if (toggle && links) toggle.addEventListener('click', () => links.classList.toggle('open'));
}

function setupSectionLabelTyping() {
  const labels = document.querySelectorAll('.section-label');
  if (!labels.length) return;
  labels.forEach(el => { el.dataset.fullText = el.textContent.trim(); el.textContent = ''; });
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting && !entry.target.dataset.typed) {
        entry.target.dataset.typed = '1';
        typeLabel(entry.target);
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.4 });
  labels.forEach(l => obs.observe(l));
}
function typeLabel(el) {
  const text = el.dataset.fullText || '';
  el.classList.add('typing');
  let i = 0;
  const tick = () => {
    if (i <= text.length) {
      el.textContent = text.slice(0, i);
      i++;
      setTimeout(tick, 32);
    } else {
      el.classList.remove('typing');
      el.classList.add('typed');
    }
  };
  tick();
}

function setupFadeIn() {
  const els = document.querySelectorAll('.fade-in');
  if (!els.length) return;
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  els.forEach(el => obs.observe(el));
}

function setupContactForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;
  const status = form.querySelector('.form-status');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const subject = encodeURIComponent('Hello from ' + (data.get('name') || 'your site'));
    const body    = encodeURIComponent(`Name: ${data.get('name') || ''}\nEmail: ${data.get('email') || ''}\n\n${data.get('message') || ''}`);
    window.location.href = `mailto:bibekbhandari674@gmail.com?subject=${subject}&body=${body}`;
    if (status) status.textContent = '✓ Opening your mail app…';
  });
}

function setupBlog() {
  const list = document.getElementById('post-list');
  if (!list) return;
  const items   = Array.from(list.querySelectorAll('.post-item'));
  const tabs    = document.querySelectorAll('.tab');
  const search  = document.getElementById('search-input');
  const count   = document.getElementById('search-count');
  const empty   = document.getElementById('empty-state');
  const chipBar = document.getElementById('tag-filter');

  let activeType = 'all', activeTag = null, query = '';
  const allTags = new Set();
  items.forEach(it => (it.dataset.tags || '').split(',').forEach(t => { const v = t.trim(); if (v) allTags.add(v); }));

  if (chipBar) {
    Array.from(allTags).sort().forEach(tag => {
      const chip = document.createElement('button');
      chip.className = 'tag-chip';
      chip.textContent = '#' + tag;
      chip.dataset.tag = tag;
      chip.addEventListener('click', () => {
        activeTag = (activeTag === tag) ? null : tag;
        chipBar.querySelectorAll('.tag-chip').forEach(c => c.classList.toggle('active', c.dataset.tag === activeTag));
        applyFilters();
      });
      chipBar.appendChild(chip);
    });
    const clear = document.createElement('button');
    clear.className = 'tag-chip tag-chip-clear';
    clear.textContent = '× clear';
    clear.addEventListener('click', () => {
      activeTag = null; activeType = 'all'; query = '';
      if (search) search.value = '';
      tabs.forEach(t => t.classList.toggle('active', t.dataset.type === 'all'));
      chipBar.querySelectorAll('.tag-chip').forEach(c => c.classList.remove('active'));
      applyFilters();
    });
    chipBar.appendChild(clear);
  }

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeType = tab.dataset.type || 'all';
      applyFilters();
    });
    const t = tab.dataset.type;
    const n = (t === 'all') ? items.length : items.filter(i => i.dataset.type === t).length;
    const countEl = tab.querySelector('.count');
    if (countEl) countEl.textContent = `(${n})`;
  });

  if (search) search.addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); applyFilters(); });

  function applyFilters() {
    let visible = 0;
    items.forEach(it => {
      const type = it.dataset.type;
      const tags = (it.dataset.tags || '').toLowerCase();
      const text = (it.dataset.search || it.textContent).toLowerCase();
      const show = (activeType === 'all' || type === activeType)
                && (!activeTag || tags.split(',').map(t => t.trim()).includes(activeTag))
                && (!query || text.includes(query));
      it.style.display = show ? '' : 'none';
      if (show) visible++;
    });
    if (count) count.textContent = `${visible} ${visible === 1 ? 'post' : 'posts'}`;
    if (empty) empty.style.display = visible === 0 ? 'block' : 'none';
  }
  applyFilters();
}

// ---------- Suggestion forms (POST to /api/suggestions) ----------
function setupSuggestionForms() {
  document.querySelectorAll('.suggestion-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const form = btn.nextElementSibling;
      if (!form) return;
      const open = form.classList.toggle('open');
      btn.textContent = open ? '× close' : '+ suggest a resource for this topic';
      if (open) { const f = form.querySelector('select, input, textarea'); if (f) f.focus(); }
    });
  });

  document.querySelectorAll('.suggestion-form').forEach(form => {
    const status = form.querySelector('.form-status');
    const submit = form.querySelector('button[type=submit]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submit) submit.disabled = true;
      if (status) status.textContent = 'Sending…';
      try {
        const res = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { 'Accept': 'application/json' }
        });
        if (!res.ok) throw new Error('Submission failed');
        if (status) status.textContent = '✓ Thanks! Your suggestion has been logged.';
        form.reset();
      } catch (err) {
        if (status) status.textContent = '⚠ Sorry, that didn\'t go through. Try again later.';
      } finally {
        setTimeout(() => { if (submit) submit.disabled = false; if (status) status.textContent = ''; }, 3500);
      }
    });
  });
}

// ---------- Downloads: consent modal + tracked download ----------
function setupDownloads() {
  const buttons = document.querySelectorAll('[data-download]');
  if (!buttons.length) return;
  const modal = document.getElementById('download-modal');
  if (!modal) return;
  const fileTarget = modal.querySelector('.file-target');
  const fileInput  = modal.querySelector('input[name="file"]');
  const consent    = modal.querySelector('input[name="consent"]');
  const submitBtn  = modal.querySelector('button[type=submit]');
  const form       = modal.querySelector('form');
  const status     = modal.querySelector('.form-status');
  let currentFile  = '';

  const openModal  = () => {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };
  const closeModal = () => {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (form) form.reset();
    if (status) status.textContent = '';
    if (submitBtn) submitBtn.disabled = true;
  };

  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      currentFile = btn.dataset.download;
      const name = btn.dataset.fileName || currentFile.split('/').pop();
      if (fileTarget) fileTarget.textContent = name;
      if (fileInput) fileInput.value = name;
      openModal();
    });
  });

  modal.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', closeModal));
  if (consent && submitBtn) consent.addEventListener('change', () => { submitBtn.disabled = !consent.checked; });

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submitBtn) submitBtn.disabled = true;
      if (status) status.textContent = 'Logging download…';
      try {
        const res = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { 'Accept': 'application/json' }
        });
        if (!res.ok) throw new Error('Log failed');
        if (status) status.textContent = '✓ Starting your download…';
        const link = document.createElement('a');
        link.href = currentFile;
        link.download = currentFile.split('/').pop();
        link.rel = 'noopener';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(closeModal, 1500);
      } catch (err) {
        if (status) status.textContent = '⚠ Couldn\'t log the download. Please try again.';
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('open')) closeModal(); });
}

function setupProgressBars() {
  const bars = document.querySelectorAll('.progress-bar-fill[data-progress]');
  if (!bars.length) return;
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const fill = entry.target;
        setTimeout(() => { fill.style.width = fill.dataset.progress + '%'; }, 80);
        obs.unobserve(fill);
      }
    });
  }, { threshold: 0.3 });
  bars.forEach(b => { b.style.width = '0%'; obs.observe(b); });
}

function setupPlacesWeb() {
  const nodes = document.querySelectorAll('.place-node');
  if (!nodes.length) return;
  nodes.forEach(node => {
    node.addEventListener('click', () => {
      const id = node.dataset.target;
      const target = document.getElementById(id);
      nodes.forEach(n => n.classList.remove('active'));
      node.classList.add('active');
      document.querySelectorAll('.place-detail').forEach(d => d.classList.remove('highlight'));
      if (target) {
        target.classList.add('highlight');
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => target.classList.remove('highlight'), 1800);
      }
    });
  });
}

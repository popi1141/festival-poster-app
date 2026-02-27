/* ===================================================================
   Festival Poster Generator — Frontend
   All state lives in window.posterState.
   Any change calls renderPoster() + scheduleAutoSave().
   =================================================================== */

'use strict';

// ===== CONSTANTS =====
const ASPECT_RATIOS = [
  { label: '3:4', value: '3/4' },
  { label: '4:5', value: '4/5' },
  { label: '1:1', value: '1/1' },
  { label: '5:4', value: '5/4' },
  { label: '4:3', value: '4/3' },
  { label: '16:9', value: '16/9' },
];

const FONTS = [
  'Bebas Neue', 'Anton', 'Oswald', 'Inter', 'Space Grotesk',
];

// ===== STATE =====
window.posterState = null;
let _sessionId = null;
let _slug = null;
let _hasSession = false;      // true once the session exists in the DB
let _autoSaveTimer = null;
let _panelOpen = window.innerWidth >= 900;
let _sectionOpen = {
  poster: true, header: true, background: true,
  typography: false, tiers: true, share: true,
};
let _focusPickers = [];        // track active picker cleanup functions

// ===== HELPERS =====
function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function uid() {
  return crypto.randomUUID();
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function getDefaultConfig() {
  return {
    name: 'My Festival Poster',
    aspect_ratio: '3/4',
    header: { dates: '', venue: '', logo_url: null },
    background: {
      type: 'solid',
      image_url: null,
      focus_x: 50,
      focus_y: 50,
      gradient_type: 'linear',
      gradient_angle: 135,
      gradient_stops: [
        { color: '#1a1a2e', position: 0 },
        { color: '#e94560', position: 100 },
      ],
      solid_color: '#1a1a2e',
      overlay_color: '#000000',
      overlay_opacity: 0.4,
    },
    typography: {
      font_family: 'Bebas Neue',
      header_text_color: '#ffffff',
      tier_label_color: '#ffffff',
      artist_name_text_color: '#ffffff',
      artist_name_visible: true,
    },
    tiers: [],
  };
}

// Apply safe defaults to a loaded config (forward-compat)
function withDefaults(cfg) {
  const def = getDefaultConfig();
  const out = Object.assign({}, def, cfg);
  out.header = Object.assign({}, def.header, cfg.header || {});
  out.background = Object.assign({}, def.background, cfg.background || {});
  out.typography = Object.assign({}, def.typography, cfg.typography || {});
  out.tiers = (cfg.tiers || []).map(tier => Object.assign({
    id: uid(), label: 'Tier', card_height: 200, rows: [],
  }, tier, {
    rows: (tier.rows || []).map(row => Object.assign({ id: uid(), artists: [] }, row, {
      artists: (row.artists || []).map(a => Object.assign({
        id: uid(), name: '', name_visible: true,
        image_url: null, focus_x: 50, focus_y: 50,
        logo_url: null, col_span: 1, row_span: 1,
      }, a)),
    })),
  }));
  return out;
}

// ===== UPLOAD =====
async function uploadFile(file) {
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch('/api/assets/upload', { method: 'POST', body: fd });
  if (!res.ok) throw new Error('Upload failed');
  const data = await res.json();
  return data.url;
}

// ===== SESSION MANAGEMENT =====
async function initSession() {
  const params = new URLSearchParams(window.location.search);
  const editSlug = params.get('edit');

  if (editSlug) {
    const res = await fetch(`/api/sessions/${editSlug}`);
    if (res.ok) {
      const session = await res.json();
      _sessionId = session.id;
      _slug = session.slug;
      _hasSession = true;
      window.posterState = withDefaults(session.config);
      return;
    }
  }

  // No existing session — use defaults, create session on first save
  window.posterState = getDefaultConfig();
}

async function saveSession() {
  if (!window.posterState) return;

  setSaveStatus('Saving…');

  try {
    if (!_hasSession) {
      // First save — create session
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const session = await res.json();
      _sessionId = session.id;
      _slug = session.slug;
      _hasSession = true;
      window.history.replaceState({}, '', `?edit=${_slug}`);
    }

    // Update config
    await fetch(`/api/sessions/${_sessionId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config: window.posterState }),
    });

    const ts = new Date().toLocaleTimeString();
    setSaveStatus(`Saved ${ts}`);
    refreshShareSection();
  } catch (e) {
    setSaveStatus('Save failed');
  }
}

function scheduleAutoSave() {
  if (!_hasSession) return;
  clearTimeout(_autoSaveTimer);
  _autoSaveTimer = setTimeout(saveSession, 2000);
}

function setSaveStatus(msg) {
  const el = document.getElementById('save-status');
  if (el) el.textContent = msg;
}

// ===== STATE MUTATION =====
function setState(updater) {
  updater(window.posterState);
  renderPoster();
  scheduleAutoSave();
}

// ===== POSTER RENDERING =====
function buildCSS_gradient(bg) {
  const stops = (bg.gradient_stops || [])
    .map(s => `${s.color} ${s.position}%`).join(', ');
  if (bg.gradient_type === 'radial') {
    return `radial-gradient(circle, ${stops})`;
  }
  return `linear-gradient(${bg.gradient_angle || 135}deg, ${stops})`;
}

function renderPoster() {
  const s = window.posterState;
  const canvas = document.getElementById('poster-canvas');
  if (!canvas || !s) return;

  // Set aspect ratio and font
  canvas.style.aspectRatio = s.aspect_ratio || '3/4';
  canvas.style.fontFamily = `'${s.typography.font_family}', sans-serif`;

  // Size canvas to fit preview pane
  const pane = document.getElementById('preview-pane');
  if (pane) {
    const pw = pane.clientWidth - 40;
    const ph = pane.clientHeight - 40;
    const [rw, rh] = (s.aspect_ratio || '3/4').split('/').map(Number);
    const ar = rw / rh;
    let cw = pw, ch = pw / ar;
    if (ch > ph) { ch = ph; cw = ph * ar; }
    canvas.style.width = cw + 'px';
    canvas.style.height = ch + 'px';
  }

  const bg = s.background;

  // Background layer
  let bgLayer = '';
  if (bg.type === 'image' && bg.image_url) {
    bgLayer = `<img class="poster-bg" src="${esc(bg.image_url)}"
      style="object-position:${bg.focus_x||50}% ${bg.focus_y||50}%"
      alt="">`;
  } else if (bg.type === 'gradient') {
    bgLayer = `<div class="poster-bg" style="background:${buildCSS_gradient(bg)}"></div>`;
  } else {
    bgLayer = `<div class="poster-bg" style="background:${bg.solid_color||'#000'}"></div>`;
  }

  // Overlay
  const overlay = `<div class="poster-overlay"
    style="background:${bg.overlay_color||'#000'};opacity:${bg.overlay_opacity??0.4}"></div>`;

  // Header
  const h = s.header;
  const t = s.typography;
  const logoEl = h.logo_url
    ? `<img src="${esc(h.logo_url)}" alt="Logo">`
    : '';
  const headerHTML = `
    <div class="poster-header">
      <div class="poster-dates" style="color:${t.header_text_color}">${esc(h.dates)}</div>
      <div class="poster-logo-center">${logoEl}</div>
      <div class="poster-venue" style="color:${t.header_text_color}">${esc(h.venue)}</div>
    </div>`;

  // Tiers
  const tiersHTML = (s.tiers || []).map(tier => {
    const cardsHTML = (tier.rows || []).map(row =>
      (row.artists || []).map(a => {
        const showName = a.name_visible !== false && a.name;
        const nameEl = showName
          ? `<div class="artist-name" style="color:${t.artist_name_text_color};font-size:clamp(8px,${Math.round((tier.card_height||200)*0.08)}px,18px)">${esc(a.name)}</div>`
          : '';
        const logoEl = a.logo_url
          ? `<img class="artist-logo-img" src="${esc(a.logo_url)}" alt="">`
          : '';
        const photoEl = a.image_url
          ? `<img class="artist-photo" src="${esc(a.image_url)}"
              style="object-position:${a.focus_x||50}% ${a.focus_y||50}%" alt="${esc(a.name)}">`
          : `<div class="artist-photo-placeholder"></div>`;
        return `<div class="artist-card"
          style="grid-column:span ${a.col_span||1};grid-row:span ${a.row_span||1}">
          ${photoEl}
          <div class="artist-overlay">${logoEl}${nameEl}</div>
        </div>`;
      }).join('')
    ).join('');

    const labelSize = `clamp(10px, ${Math.round((tier.card_height||200)*0.1)}px, 28px)`;
    return `<div class="poster-tier">
      <div class="tier-label"
        style="color:${t.tier_label_color};font-size:${labelSize}">${esc(tier.label)}</div>
      <div class="tier-grid" style="grid-auto-rows:${tier.card_height||200}px">${cardsHTML}</div>
    </div>`;
  }).join('');

  canvas.innerHTML = bgLayer + overlay + `
    <div class="poster-content">
      ${headerHTML}
      <div class="poster-tiers">${tiersHTML}</div>
    </div>`;
}

// ===== CONTROL PANEL BUILDING =====
function buildSection(id, title, bodyHTML) {
  const open = _sectionOpen[id] !== false;
  return `
    <div class="section" data-section-id="${id}">
      <button class="section-toggle" data-toggle="${id}" type="button">
        <span>${title}</span>
        <span class="section-chevron">${open ? '▲' : '▼'}</span>
      </button>
      <div class="section-content${open ? '' : ' collapsed'}" id="section-${id}">
        <div class="section-body">${bodyHTML}</div>
      </div>
    </div>`;
}

function buildPosterSettings() {
  const s = window.posterState;
  const ratioButtons = ASPECT_RATIOS.map(r =>
    `<button class="btn-opt${s.aspect_ratio === r.value ? ' active' : ''}"
      data-action="set-aspect" data-value="${r.value}">${r.label}</button>`
  ).join('');
  return `
    <label class="field">
      <span class="field-label">Poster Name</span>
      <input type="text" id="ctrl-name" value="${esc(s.name||'')}" placeholder="My Festival Poster"
        data-bind="name">
    </label>
    <label class="field">
      <span class="field-label">Aspect Ratio</span>
      <div class="btn-group">${ratioButtons}</div>
    </label>`;
}

function buildHeaderSection() {
  const h = window.posterState.header;
  const logoThumb = h.logo_url
    ? `<div class="logo-preview"><img src="${esc(h.logo_url)}" alt="Logo">
        <button class="btn btn-xs btn-danger" data-action="clear-header-logo">✕ Clear</button></div>`
    : '';
  return `
    <label class="field">
      <span class="field-label">Dates</span>
      <textarea data-bind="header.dates" placeholder="May 2 – 3, 2025">${esc(h.dates||'')}</textarea>
    </label>
    <label class="field">
      <span class="field-label">Venue</span>
      <textarea data-bind="header.venue" placeholder="Venue Name">${esc(h.venue||'')}</textarea>
    </label>
    <label class="field">
      <span class="field-label">Logo Image</span>
      <input type="file" accept="image/*" data-upload="header.logo_url">
    </label>
    ${logoThumb}`;
}

function buildBackgroundSection() {
  const bg = window.posterState.background;
  const type = bg.type || 'solid';

  const modeHTML = `
    <label class="field">
      <span class="field-label">Background Type</span>
      <div class="btn-group">
        <button class="btn-opt${type==='image'?' active':''}" data-action="set-bg-type" data-value="image">Image</button>
        <button class="btn-opt${type==='gradient'?' active':''}" data-action="set-bg-type" data-value="gradient">Gradient</button>
        <button class="btn-opt${type==='solid'?' active':''}" data-action="set-bg-type" data-value="solid">Solid</button>
      </div>
    </label>`;

  let modeControls = '';

  if (type === 'image') {
    const focusThumb = bg.image_url
      ? `<label class="field">
          <span class="field-label">Focus Point (drag the dot)</span>
          <div class="focus-picker-wrap" id="bg-focus-picker" data-picker="bg">
            <img src="${esc(bg.image_url)}" alt="">
            <div class="focus-dot" style="left:${bg.focus_x||50}%;top:${bg.focus_y||50}%"></div>
          </div>
        </label>`
      : '';
    modeControls = `
      <label class="field">
        <span class="field-label">Background Image</span>
        <input type="file" accept="image/*" data-upload="background.image_url">
      </label>
      ${focusThumb}`;
  } else if (type === 'gradient') {
    const stopsHTML = (bg.gradient_stops || []).map((stop, i) =>
      `<div class="gradient-stop">
        <input type="color" value="${stop.color}" data-action="set-gradient-stop-color" data-index="${i}">
        <input type="range" min="0" max="100" value="${stop.position}" data-action="set-gradient-stop-pos" data-index="${i}">
        <span class="text-muted" style="min-width:30px">${stop.position}%</span>
        ${(bg.gradient_stops||[]).length > 2
          ? `<button class="btn btn-xs btn-danger" data-action="remove-gradient-stop" data-index="${i}">✕</button>`
          : ''}
      </div>`
    ).join('');

    const gradientCSS = buildCSS_gradient(bg);
    modeControls = `
      <label class="field">
        <span class="field-label">Type</span>
        <div class="btn-group">
          <button class="btn-opt${bg.gradient_type!=='radial'?' active':''}" data-action="set-gradient-type" data-value="linear">Linear</button>
          <button class="btn-opt${bg.gradient_type==='radial'?' active':''}" data-action="set-gradient-type" data-value="radial">Radial</button>
        </div>
      </label>
      ${bg.gradient_type !== 'radial' ? `
      <label class="field">
        <span class="field-label">Angle: ${bg.gradient_angle||135}°</span>
        <input type="range" min="0" max="360" value="${bg.gradient_angle||135}" data-bind="background.gradient_angle">
      </label>` : ''}
      <label class="field">
        <span class="field-label">Color Stops</span>
        ${stopsHTML}
        <div class="gradient-preview" style="background:${gradientCSS}"></div>
      </label>
      ${(bg.gradient_stops||[]).length < 5 ? `
      <button class="btn btn-secondary btn-sm" data-action="add-gradient-stop">+ Add Stop</button>` : ''}`;
  } else {
    modeControls = `
      <label class="field">
        <span class="field-label">Color</span>
        <input type="color" value="${bg.solid_color||'#000000'}" data-bind="background.solid_color">
      </label>`;
  }

  return `
    ${modeHTML}
    ${modeControls}
    <label class="field">
      <span class="field-label">Overlay Color</span>
      <input type="color" value="${bg.overlay_color||'#000000'}" data-bind="background.overlay_color">
    </label>
    <label class="field">
      <span class="field-label">Overlay Opacity: ${Math.round((bg.overlay_opacity??0.4)*100)}%</span>
      <input type="range" min="0" max="1" step="0.01" value="${bg.overlay_opacity??0.4}"
        data-bind="background.overlay_opacity">
    </label>`;
}

function buildTypographySection() {
  const t = window.posterState.typography;
  const fontOpts = FONTS.map(f =>
    `<option value="${f}"${t.font_family===f?' selected':''}>${f}</option>`
  ).join('');
  return `
    <label class="field">
      <span class="field-label">Font Family</span>
      <select data-bind="typography.font_family">${fontOpts}</select>
    </label>
    <label class="field">
      <span class="field-label">Header Text Color</span>
      <input type="color" value="${t.header_text_color||'#fff'}" data-bind="typography.header_text_color">
    </label>
    <label class="field">
      <span class="field-label">Tier Label Color</span>
      <input type="color" value="${t.tier_label_color||'#fff'}" data-bind="typography.tier_label_color">
    </label>
    <label class="field">
      <span class="field-label">Artist Name Color</span>
      <input type="color" value="${t.artist_name_text_color||'#fff'}" data-bind="typography.artist_name_text_color">
    </label>`;
}

function buildArtistControl(artist, tierId, rowId) {
  const colBtns = [1,2,3].map(n =>
    `<button class="btn-opt${artist.col_span===n?' active':''}"
      data-action="set-artist-prop" data-tier="${tierId}" data-row="${rowId}"
      data-artist="${artist.id}" data-prop="col_span" data-value="${n}">${n}</button>`
  ).join('');
  const rowBtns = [1,2,3].map(n =>
    `<button class="btn-opt${(artist.row_span||1)===n?' active':''}"
      data-action="set-artist-prop" data-tier="${tierId}" data-row="${rowId}"
      data-artist="${artist.id}" data-prop="row_span" data-value="${n}">${n}</button>`
  ).join('');
  const logoThumb = artist.logo_url
    ? `<div class="logo-preview">
        <img src="${esc(artist.logo_url)}" alt="Logo">
        <button class="btn btn-xs btn-danger"
          data-action="set-artist-prop" data-tier="${tierId}" data-row="${rowId}"
          data-artist="${artist.id}" data-prop="logo_url" data-value="">✕</button>
      </div>`
    : '';

  const focusThumb = artist.image_url
    ? `<div class="focus-picker-wrap" id="picker-${artist.id}"
          data-picker="artist" data-tier="${tierId}" data-row="${rowId}" data-artist="${artist.id}">
        <img src="${esc(artist.image_url)}" alt="">
        <div class="focus-dot" style="left:${artist.focus_x||50}%;top:${artist.focus_y||50}%"></div>
      </div>`
    : '';

  return `
    <div class="artist-card-ctrl" data-artist-ctrl="${artist.id}">
      <div class="artist-card-ctrl-header">
        <input type="text" placeholder="Artist Name" value="${esc(artist.name||'')}"
          data-artist-name data-tier="${tierId}" data-row="${rowId}" data-artist="${artist.id}">
        <button class="btn btn-xs btn-danger"
          data-action="delete-artist" data-tier="${tierId}" data-row="${rowId}" data-artist="${artist.id}">✕</button>
      </div>
      <div class="toggle-row">
        <label for="vis-${artist.id}">Show name on poster</label>
        <input type="checkbox" id="vis-${artist.id}"
          ${artist.name_visible!==false?'checked':''}
          data-action="toggle-artist-name-visible"
          data-tier="${tierId}" data-row="${rowId}" data-artist="${artist.id}">
      </div>
      <label class="field">
        <span class="field-label">Photo</span>
        <input type="file" accept="image/*"
          data-upload="artist-photo" data-tier="${tierId}" data-row="${rowId}" data-artist="${artist.id}">
      </label>
      ${focusThumb}
      <label class="field">
        <span class="field-label">Artist Logo (optional)</span>
        <input type="file" accept="image/*"
          data-upload="artist-logo" data-tier="${tierId}" data-row="${rowId}" data-artist="${artist.id}">
      </label>
      ${logoThumb}
      <div class="span-row">
        <span class="span-label">Cols</span>
        <div class="btn-group">${colBtns}</div>
      </div>
      <div class="span-row">
        <span class="span-label">Rows</span>
        <div class="btn-group">${rowBtns}</div>
      </div>
    </div>`;
}

function buildTierControl(tier) {
  const rowsHTML = (tier.rows || []).map((row, ri) => {
    const artistsHTML = (row.artists || []).map(a =>
      buildArtistControl(a, tier.id, row.id)
    ).join('');
    return `
      <div class="row-divider">
        <div class="row-divider-line"></div>
        <span class="row-divider-label">Row ${ri+1}</span>
        <div class="row-divider-line"></div>
        ${tier.rows.length > 1
          ? `<button class="btn btn-xs btn-danger" data-action="delete-row" data-tier="${tier.id}" data-row="${row.id}">✕</button>`
          : ''}
      </div>
      ${artistsHTML}
      <button class="btn btn-secondary btn-sm btn-full"
        data-action="add-artist" data-tier="${tier.id}" data-row="${row.id}">+ Add Artist</button>`;
  }).join('');

  return `
    <div class="tier-card" data-tier-ctrl="${tier.id}">
      <div class="tier-card-header">
        <input type="text" value="${esc(tier.label||'')}" placeholder="Tier Name"
          data-tier-label data-tier="${tier.id}">
        <div class="tier-reorder">
          <button class="btn btn-xs btn-secondary" data-action="move-tier-up" data-tier="${tier.id}">↑</button>
          <button class="btn btn-xs btn-secondary" data-action="move-tier-down" data-tier="${tier.id}">↓</button>
        </div>
        <button class="btn btn-xs btn-danger" data-action="delete-tier" data-tier="${tier.id}">✕</button>
      </div>
      <label class="field">
        <span class="field-label">Card Height: ${tier.card_height||200}px</span>
        <input type="range" min="80" max="500" value="${tier.card_height||200}"
          data-tier-height data-tier="${tier.id}">
      </label>
      ${rowsHTML}
      <div class="tier-actions">
        <button class="btn btn-secondary btn-sm" data-action="add-row" data-tier="${tier.id}">+ New Row</button>
      </div>
    </div>`;
}

function buildTiersContent() {
  const tiers = window.posterState.tiers || [];
  const tiersHTML = tiers.map(t => buildTierControl(t)).join('');
  return `
    <div class="row-between mb-1">
      <span></span>
      <button class="btn btn-primary btn-sm" data-action="add-tier">+ Add Tier</button>
    </div>
    ${tiersHTML}`;
}

function buildShareSection() {
  const shareURL = _slug
    ? `${window.location.origin}/p/${_slug}`
    : '';
  if (!shareURL) {
    return `
      <button class="btn btn-primary btn-full" id="save-btn" data-action="save">Save & Get Share Link</button>
      <p class="text-muted">Save your poster to get a public share link.</p>`;
  }
  return `
    <button class="btn btn-secondary btn-full" data-action="save">Save</button>
    <label class="field">
      <span class="field-label">Share Link</span>
      <div class="share-url-box">
        <input type="text" id="share-url-input" value="${esc(shareURL)}" readonly>
        <button class="btn btn-primary copy-btn" data-action="copy-link">Copy</button>
      </div>
    </label>
    <button class="btn btn-secondary btn-full" data-action="export-png">Export PNG</button>
    <a href="${esc(shareURL)}" target="_blank" class="btn btn-secondary btn-full">Open Share View ↗</a>`;
}

function buildControlPanel() {
  const s = window.posterState;
  if (!s) return;

  const container = document.getElementById('panel-sections');
  container.innerHTML =
    buildSection('poster', 'Poster Settings', buildPosterSettings()) +
    buildSection('header', 'Header', buildHeaderSection()) +
    buildSection('background', 'Background', buildBackgroundSection()) +
    buildSection('typography', 'Typography', buildTypographySection()) +
    buildSection('tiers', 'Lineup', buildTiersContent()) +
    buildSection('share', 'Save & Share', buildShareSection());

  attachPanelEvents();
  initAllFocusPickers();
}

function refreshSection(id, buildFn) {
  const content = document.getElementById(`section-${id}`);
  if (!content) return;
  const body = content.querySelector('.section-body');
  if (!body) return;
  body.innerHTML = buildFn();
  // Re-init pickers in this section
  initAllFocusPickers();
  // Re-attach file inputs in this section
  attachFileInputs(body);
}

function refreshTiersSection() {
  refreshSection('tiers', buildTiersContent);
}

function refreshBackgroundSection() {
  refreshSection('background', buildBackgroundSection);
}

function refreshShareSection() {
  refreshSection('share', buildShareSection);
}

// ===== EVENT HANDLING =====
function attachPanelEvents() {
  const container = document.getElementById('panel-sections');
  if (!container) return;

  // Section toggles
  container.addEventListener('click', handlePanelClick);
  container.addEventListener('input', handlePanelInput);
  container.addEventListener('change', handlePanelChange);
  attachFileInputs(container);
}

function attachFileInputs(root) {
  root.querySelectorAll('input[type="file"][data-upload]').forEach(input => {
    // Remove old listener by cloning
    const clone = input.cloneNode(true);
    input.replaceWith(clone);
    clone.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const url = await uploadFile(file);
        const target = clone.dataset.upload;
        if (target === 'header.logo_url') {
          setState(s => { s.header.logo_url = url; });
          refreshSection('header', buildHeaderSection);
        } else if (target === 'background.image_url') {
          setState(s => { s.background.image_url = url; });
          refreshBackgroundSection();
        } else if (target === 'artist-photo') {
          const { tier, row, artist } = clone.dataset;
          mutateArtist(tier, row, artist, a => { a.image_url = url; a.focus_x = 50; a.focus_y = 50; });
          refreshTiersSection();
        } else if (target === 'artist-logo') {
          const { tier, row, artist } = clone.dataset;
          mutateArtist(tier, row, artist, a => { a.logo_url = url; });
          refreshTiersSection();
        }
      } catch (err) {
        alert('Upload failed. Please try again.');
      }
    });
  });
}

function handlePanelClick(e) {
  const btn = e.target.closest('[data-action],[data-toggle]');
  if (!btn) return;

  // Section toggle
  const toggleId = btn.dataset.toggle;
  if (toggleId) {
    _sectionOpen[toggleId] = !_sectionOpen[toggleId];
    const content = document.getElementById(`section-${toggleId}`);
    const chevron = btn.querySelector('.section-chevron');
    if (content) content.classList.toggle('collapsed', !_sectionOpen[toggleId]);
    if (chevron) chevron.textContent = _sectionOpen[toggleId] ? '▲' : '▼';
    return;
  }

  const action = btn.dataset.action;
  if (!action) return;
  e.preventDefault();

  switch (action) {
    case 'set-aspect':
      setState(s => { s.aspect_ratio = btn.dataset.value; });
      refreshSection('poster', buildPosterSettings);
      break;

    case 'set-bg-type':
      setState(s => { s.background.type = btn.dataset.value; });
      refreshBackgroundSection();
      break;

    case 'set-gradient-type':
      setState(s => { s.background.gradient_type = btn.dataset.value; });
      refreshBackgroundSection();
      break;

    case 'add-gradient-stop': {
      setState(s => {
        const stops = s.background.gradient_stops;
        stops.push({ color: '#ffffff', position: 50 });
        stops.sort((a, b) => a.position - b.position);
      });
      refreshBackgroundSection();
      break;
    }

    case 'remove-gradient-stop': {
      const idx = parseInt(btn.dataset.index);
      setState(s => { s.background.gradient_stops.splice(idx, 1); });
      refreshBackgroundSection();
      break;
    }

    case 'clear-header-logo':
      setState(s => { s.header.logo_url = null; });
      refreshSection('header', buildHeaderSection);
      break;

    case 'add-tier': {
      setState(s => {
        s.tiers.push({
          id: uid(), label: `Tier ${s.tiers.length + 1}`,
          card_height: 200,
          rows: [{ id: uid(), artists: [] }],
        });
      });
      refreshTiersSection();
      break;
    }

    case 'delete-tier': {
      const tierId = btn.dataset.tier;
      setState(s => { s.tiers = s.tiers.filter(t => t.id !== tierId); });
      refreshTiersSection();
      break;
    }

    case 'move-tier-up': {
      const tierId = btn.dataset.tier;
      setState(s => {
        const i = s.tiers.findIndex(t => t.id === tierId);
        if (i > 0) [s.tiers[i-1], s.tiers[i]] = [s.tiers[i], s.tiers[i-1]];
      });
      refreshTiersSection();
      break;
    }

    case 'move-tier-down': {
      const tierId = btn.dataset.tier;
      setState(s => {
        const i = s.tiers.findIndex(t => t.id === tierId);
        if (i < s.tiers.length - 1) [s.tiers[i], s.tiers[i+1]] = [s.tiers[i+1], s.tiers[i]];
      });
      refreshTiersSection();
      break;
    }

    case 'add-row': {
      const tierId = btn.dataset.tier;
      setState(s => {
        const tier = s.tiers.find(t => t.id === tierId);
        if (tier) tier.rows.push({ id: uid(), artists: [] });
      });
      refreshTiersSection();
      break;
    }

    case 'delete-row': {
      const { tier: tierId, row: rowId } = btn.dataset;
      setState(s => {
        const tier = s.tiers.find(t => t.id === tierId);
        if (tier) tier.rows = tier.rows.filter(r => r.id !== rowId);
      });
      refreshTiersSection();
      break;
    }

    case 'add-artist': {
      const { tier: tierId, row: rowId } = btn.dataset;
      setState(s => {
        const tier = s.tiers.find(t => t.id === tierId);
        if (!tier) return;
        const row = tier.rows.find(r => r.id === rowId);
        if (row) row.artists.push({
          id: uid(), name: '', name_visible: true,
          image_url: null, focus_x: 50, focus_y: 50,
          logo_url: null, col_span: 1, row_span: 1,
        });
      });
      refreshTiersSection();
      break;
    }

    case 'delete-artist': {
      const { tier: tierId, row: rowId, artist: artistId } = btn.dataset;
      setState(s => {
        const tier = s.tiers.find(t => t.id === tierId);
        if (!tier) return;
        const row = tier.rows.find(r => r.id === rowId);
        if (row) row.artists = row.artists.filter(a => a.id !== artistId);
      });
      refreshTiersSection();
      break;
    }

    case 'set-artist-prop': {
      const { tier: tierId, row: rowId, artist: artistId, prop, value } = btn.dataset;
      mutateArtist(tierId, rowId, artistId, a => {
        // Convert numeric props
        if (prop === 'col_span' || prop === 'row_span') {
          a[prop] = parseInt(value);
        } else if (value === '') {
          a[prop] = null;
        } else {
          a[prop] = value;
        }
      });
      refreshTiersSection();
      break;
    }

    case 'toggle-artist-name-visible': {
      // handled in change
      break;
    }

    case 'save':
      saveSession();
      break;

    case 'copy-link': {
      const inp = document.getElementById('share-url-input');
      if (inp) {
        navigator.clipboard.writeText(inp.value).then(() => {
          btn.textContent = 'Copied!';
          setTimeout(() => { btn.textContent = 'Copy'; }, 2000);
        });
      }
      break;
    }

    case 'export-png':
      exportPNG();
      break;
  }
}

function handlePanelInput(e) {
  const el = e.target;

  // data-bind: simple deep path update
  const bindPath = el.dataset.bind;
  if (bindPath) {
    const val = el.type === 'range' ? parseFloat(el.value) : el.value;
    setState(s => {
      const parts = bindPath.split('.');
      let obj = s;
      for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]];
      obj[parts[parts.length - 1]] = val;
    });
    // Update label if range
    if (el.type === 'range') {
      const label = el.closest('.field')?.querySelector('.field-label');
      if (label) {
        const text = label.textContent.replace(/:\s.*$/, '');
        if (bindPath === 'background.overlay_opacity') {
          label.textContent = `${text}: ${Math.round(val * 100)}%`;
        } else if (bindPath === 'background.gradient_angle') {
          label.textContent = `${text}: ${Math.round(val)}°`;
        } else {
          label.textContent = `${text}: ${val}`;
        }
      }
    }
    return;
  }

  // Gradient stop color
  const stopColorAction = el.dataset.action;
  if (stopColorAction === 'set-gradient-stop-color') {
    const idx = parseInt(el.dataset.index);
    setState(s => { s.background.gradient_stops[idx].color = el.value; });
    // Update preview
    const preview = el.closest('.section-body')?.querySelector('.gradient-preview');
    if (preview) preview.style.background = buildCSS_gradient(window.posterState.background);
    return;
  }
  if (stopColorAction === 'set-gradient-stop-pos') {
    const idx = parseInt(el.dataset.index);
    const val = parseInt(el.value);
    setState(s => { s.background.gradient_stops[idx].position = val; });
    const span = el.nextElementSibling;
    if (span) span.textContent = val + '%';
    const preview = el.closest('.section-body')?.querySelector('.gradient-preview');
    if (preview) preview.style.background = buildCSS_gradient(window.posterState.background);
    return;
  }

  // Tier label
  if (el.dataset.tierLabel !== undefined) {
    const tierId = el.dataset.tier;
    setState(s => {
      const tier = s.tiers.find(t => t.id === tierId);
      if (tier) tier.label = el.value;
    });
    // Update height label
    const card = el.closest('.tier-card');
    return;
  }

  // Tier height
  if (el.dataset.tierHeight !== undefined) {
    const tierId = el.dataset.tier;
    const val = parseInt(el.value);
    setState(s => {
      const tier = s.tiers.find(t => t.id === tierId);
      if (tier) tier.card_height = val;
    });
    const label = el.previousElementSibling;
    if (label) label.textContent = `Card Height: ${val}px`;
    return;
  }

  // Artist name
  if (el.dataset.artistName !== undefined) {
    const { tier: tierId, row: rowId, artist: artistId } = el.dataset;
    mutateArtist(tierId, rowId, artistId, a => { a.name = el.value; });
    return;
  }
}

function handlePanelChange(e) {
  const el = e.target;

  // data-bind for select/color/checkbox
  const bindPath = el.dataset.bind;
  if (bindPath && el.tagName !== 'INPUT') {
    setState(s => {
      const parts = bindPath.split('.');
      let obj = s;
      for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]];
      obj[parts[parts.length - 1]] = el.value;
    });
    return;
  }

  // color inputs with data-bind
  if (el.type === 'color' && bindPath) {
    setState(s => {
      const parts = bindPath.split('.');
      let obj = s;
      for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]];
      obj[parts[parts.length - 1]] = el.value;
    });
    return;
  }

  // Artist name visible toggle
  if (el.dataset.action === 'toggle-artist-name-visible') {
    const { tier: tierId, row: rowId, artist: artistId } = el.dataset;
    mutateArtist(tierId, rowId, artistId, a => { a.name_visible = el.checked; });
    return;
  }
}

// ===== ARTIST MUTATION HELPER =====
function mutateArtist(tierId, rowId, artistId, fn) {
  setState(s => {
    const tier = s.tiers.find(t => t.id === tierId);
    if (!tier) return;
    const row = tier.rows.find(r => r.id === rowId);
    if (!row) return;
    const artist = row.artists.find(a => a.id === artistId);
    if (artist) fn(artist);
  });
}

// ===== FOCUS POINT PICKERS =====
function initAllFocusPickers() {
  // Clean up old pickers
  _focusPickers.forEach(cleanup => cleanup());
  _focusPickers = [];

  document.querySelectorAll('.focus-picker-wrap').forEach(wrap => {
    const cleanup = initFocusPicker(wrap);
    _focusPickers.push(cleanup);
  });
}

function initFocusPicker(wrap) {
  const dot = wrap.querySelector('.focus-dot');
  if (!dot) return () => {};

  let dragging = false;

  function update(e) {
    const rect = wrap.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    const fx = clamp(((cx - rect.left) / rect.width) * 100, 0, 100);
    const fy = clamp(((cy - rect.top) / rect.height) * 100, 0, 100);

    dot.style.left = fx + '%';
    dot.style.top = fy + '%';

    // Write to state
    const pickerType = wrap.dataset.picker;
    if (pickerType === 'bg') {
      setState(s => { s.background.focus_x = fx; s.background.focus_y = fy; });
    } else if (pickerType === 'artist') {
      const { tier, row, artist } = wrap.dataset;
      mutateArtist(tier, row, artist, a => { a.focus_x = fx; a.focus_y = fy; });
    }
  }

  function onDown(e) { dragging = true; update(e); }
  function onMove(e) { if (dragging) update(e); }
  function onUp() { dragging = false; }

  wrap.addEventListener('mousedown', onDown);
  wrap.addEventListener('touchstart', onDown, { passive: true });
  document.addEventListener('mousemove', onMove);
  document.addEventListener('touchmove', onMove, { passive: true });
  document.addEventListener('mouseup', onUp);
  document.addEventListener('touchend', onUp);

  return () => {
    wrap.removeEventListener('mousedown', onDown);
    wrap.removeEventListener('touchstart', onDown);
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('touchmove', onMove);
    document.removeEventListener('mouseup', onUp);
    document.removeEventListener('touchend', onUp);
  };
}

// ===== PANEL TOGGLE =====
function initToggle() {
  const wrapper = document.getElementById('app');
  const btn = document.getElementById('panel-toggle');
  const icon = document.getElementById('toggle-icon');
  const label = document.getElementById('toggle-label');

  function applyPanel() {
    wrapper.classList.toggle('panel-open', _panelOpen);
    icon.textContent = _panelOpen ? '✕' : '☰';
    if (label) label.textContent = _panelOpen ? ' Close' : ' Edit';
  }

  applyPanel();

  btn.addEventListener('click', () => {
    _panelOpen = !_panelOpen;
    applyPanel();
  });

  // Close panel on mobile when clicking backdrop
  wrapper.addEventListener('click', (e) => {
    if (window.innerWidth < 900 && _panelOpen) {
      const panel = document.getElementById('control-panel');
      if (panel && !panel.contains(e.target) && e.target !== btn && !btn.contains(e.target)) {
        _panelOpen = false;
        applyPanel();
      }
    }
  });

  window.addEventListener('resize', () => {
    renderPoster(); // Recalculate canvas size
  });
}

// ===== EXPORT PNG =====
async function exportPNG() {
  if (typeof html2canvas === 'undefined') {
    alert('Export library not loaded. Please refresh the page and try again.');
    return;
  }
  const canvas = document.getElementById('poster-canvas');
  if (!canvas) return;

  const btn = document.querySelector('[data-action="export-png"]');
  const origText = btn ? btn.textContent : '';
  if (btn) btn.textContent = 'Exporting…';

  try {
    const cv = await html2canvas(canvas, {
      useCORS: true,
      allowTaint: true,
      scale: 2,
      backgroundColor: null,
    });
    const name = (window.posterState && window.posterState.name) || 'festival-poster';
    const link = document.createElement('a');
    link.download = `${name.toLowerCase().replace(/\s+/g, '-')}-poster.png`;
    link.href = cv.toDataURL('image/png');
    link.click();
  } catch (err) {
    alert('Export failed. Try right-clicking the poster and saving the image manually.');
  } finally {
    if (btn) btn.textContent = origText;
  }
}

// ===== VIEW PAGE =====
async function initViewPage() {
  const root = document.getElementById('view-root');
  if (!root) return;

  root.innerHTML = `<div class="center-screen"><p>Loading poster…</p></div>`;

  const pathParts = window.location.pathname.split('/');
  const slug = pathParts[pathParts.length - 1];

  let session;
  try {
    const res = await fetch(`/api/sessions/${slug}`);
    if (!res.ok) throw new Error('Not found');
    session = await res.json();
  } catch {
    root.innerHTML = `
      <div class="center-screen">
        <h1>404</h1>
        <p>Poster not found.</p>
        <a href="/" class="btn btn-primary" style="margin-top:16px">Create Your Own</a>
      </div>`;
    return;
  }

  const cfg = withDefaults(session.config);
  window.posterState = cfg;

  root.innerHTML = `
    <div class="view-page">
      <div class="view-topbar">
        <div class="view-title">${esc(cfg.name || 'Festival Poster')}</div>
        <div class="view-actions">
          <button class="btn btn-secondary" id="view-export-btn">Export PNG</button>
          <a href="/" class="btn btn-primary">Create Your Own</a>
        </div>
      </div>
      <div id="view-poster-wrap"></div>
      <div class="view-footer">
        Made with <a href="/">Festival Poster Generator</a>
      </div>
    </div>`;

  // Build poster canvas inside view
  const wrap = document.getElementById('view-poster-wrap');
  const canvas = document.createElement('div');
  canvas.id = 'poster-canvas';
  canvas.className = 'poster-canvas';
  wrap.appendChild(canvas);
  renderPoster();

  document.getElementById('view-export-btn').addEventListener('click', exportPNG);
}

// ===== EDITOR INIT =====
async function initEditor() {
  if (!document.getElementById('app')) return;

  await initSession();
  buildControlPanel();
  renderPoster();
  initToggle();
}

// ===== BOOT =====
document.addEventListener('DOMContentLoaded', () => {
  const isViewPage = !!document.getElementById('view-root');
  if (isViewPage) {
    initViewPage();
  } else {
    initEditor();
  }
});

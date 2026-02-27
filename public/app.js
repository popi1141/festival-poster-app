/* =============================================================
   FESTIVAL POSTER APP — app.js
   Shared between index.html (editor) and view.html (viewer).
   All state lives in window.posterState.
   Any config change → renderPoster() + debounced autoSave().
   ============================================================= */

'use strict';

// Detect which page we're on
const IS_EDITOR = !!document.getElementById('control-panel');
const IS_VIEWER = !!document.getElementById('view-container');

// ============================================================
// STATE
// ============================================================

window.posterState = {
  sessionId: null,
  slug: null,
  saveTimer: null,
  config: defaultConfig(),
};

function defaultConfig() {
  return {
    name: 'My Festival Poster',
    aspect_ratio: '3/4',
    header: { dates: '', venue: '', logo_url: '' },
    background: {
      type: 'solid',
      image_url: '',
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
      font_family: 'Inter',
      header_text_color: '#ffffff',
      tier_label_color: '#ffffff',
      artist_name_text_color: '#ffffff',
      artist_name_visible: true,
    },
    tiers: [],
  };
}

// Merge saved config with defaults so old sessions missing new fields still work
function mergeConfig(saved) {
  const d = defaultConfig();
  const c = Object.assign({}, d, saved);
  c.header = Object.assign({}, d.header, saved.header || {});
  c.background = Object.assign({}, d.background, saved.background || {});
  c.typography = Object.assign({}, d.typography, saved.typography || {});
  c.tiers = (saved.tiers || []).map(tier => ({
    id: tier.id || genId(),
    label: tier.label || '',
    card_height: tier.card_height || 200,
    rows: (tier.rows || []).map(row => ({
      id: row.id || genId(),
      artists: (row.artists || []).map(a => ({
        id: a.id || genId(),
        name: a.name || '',
        name_visible: a.name_visible !== false,
        image_url: a.image_url || '',
        focus_x: a.focus_x != null ? a.focus_x : 50,
        focus_y: a.focus_y != null ? a.focus_y : 50,
        logo_url: a.logo_url || null,
        col_span: a.col_span || 1,
        row_span: a.row_span || 1,
      })),
    })),
  }));
  return c;
}

// ============================================================
// UTILITIES
// ============================================================

function genId() {
  return Math.random().toString(36).slice(2, 11);
}

function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildGradientCSS(bg) {
  const stops = (bg.gradient_stops || [])
    .map(s => `${s.color} ${s.position}%`)
    .join(', ');
  if (bg.gradient_type === 'radial') {
    return `radial-gradient(circle, ${stops})`;
  }
  return `linear-gradient(${bg.gradient_angle || 135}deg, ${stops})`;
}

// ============================================================
// POSTER RENDERING — mutates DOM directly
// ============================================================

function renderPoster() {
  const canvas = document.getElementById('poster-canvas');
  if (!canvas) return;
  const { config } = window.posterState;

  // Apply font family as CSS variable
  canvas.style.fontFamily = `'${config.typography.font_family}', sans-serif`;
  canvas.style.setProperty('--header-color', config.typography.header_text_color);
  canvas.style.setProperty('--tier-label-color', config.typography.tier_label_color);
  canvas.style.setProperty('--artist-name-color', config.typography.artist_name_text_color);

  canvas.innerHTML = '';

  // — Background —
  const bgEl = document.createElement('div');
  bgEl.className = 'poster-bg';
  const bg = config.background;

  if (bg.type === 'image' && bg.image_url) {
    const img = document.createElement('img');
    img.src = bg.image_url;
    img.alt = '';
    img.style.objectPosition = `${bg.focus_x}% ${bg.focus_y}%`;
    img.setAttribute('crossorigin', 'anonymous');
    bgEl.appendChild(img);
  } else if (bg.type === 'gradient') {
    bgEl.style.background = buildGradientCSS(bg);
  } else {
    bgEl.style.background = bg.solid_color || '#000';
  }

  // Overlay div
  const overlayEl = document.createElement('div');
  overlayEl.className = 'poster-overlay';
  overlayEl.style.backgroundColor = bg.overlay_color || '#000';
  overlayEl.style.opacity = bg.overlay_opacity != null ? bg.overlay_opacity : 0.4;
  bgEl.appendChild(overlayEl);
  canvas.appendChild(bgEl);

  // — Content —
  const content = document.createElement('div');
  content.className = 'poster-content';

  // Header
  content.appendChild(buildHeaderEl(config));

  // Tiers
  const tiersWrap = document.createElement('div');
  tiersWrap.className = 'poster-tiers';
  config.tiers.forEach(tier => tiersWrap.appendChild(buildTierEl(tier, config.typography)));
  content.appendChild(tiersWrap);

  canvas.appendChild(content);

  fitCanvas();
}

function buildHeaderEl(config) {
  const h = config.header;
  const header = document.createElement('div');
  header.className = 'poster-header';

  const datesEl = document.createElement('div');
  datesEl.className = 'header-dates';
  datesEl.style.color = config.typography.header_text_color;
  datesEl.textContent = h.dates || '';

  const logoWrap = document.createElement('div');
  logoWrap.className = 'header-logo';
  if (h.logo_url) {
    const img = document.createElement('img');
    img.src = h.logo_url;
    img.alt = 'Logo';
    img.setAttribute('crossorigin', 'anonymous');
    logoWrap.appendChild(img);
  }

  const venueEl = document.createElement('div');
  venueEl.className = 'header-venue';
  venueEl.style.color = config.typography.header_text_color;
  venueEl.textContent = h.venue || '';

  header.appendChild(datesEl);
  header.appendChild(logoWrap);
  header.appendChild(venueEl);
  return header;
}

function buildTierEl(tier, typography) {
  const wrap = document.createElement('div');
  wrap.className = 'poster-tier';

  const label = document.createElement('div');
  label.className = 'tier-label';
  label.style.color = typography.tier_label_color;
  label.textContent = tier.label || '';
  wrap.appendChild(label);

  const grid = document.createElement('div');
  grid.className = 'tier-grid';
  grid.style.gridAutoRows = `${tier.card_height || 200}px`;

  tier.rows.forEach(row => {
    row.artists.forEach(artist => {
      grid.appendChild(buildArtistCard(artist, typography));
    });
  });

  wrap.appendChild(grid);
  return wrap;
}

function buildArtistCard(artist, typography) {
  const card = document.createElement('div');
  card.className = 'artist-card';
  card.style.gridColumn = `span ${artist.col_span || 1}`;
  card.style.gridRow = `span ${artist.row_span || 1}`;

  if (artist.image_url) {
    const img = document.createElement('img');
    img.className = 'artist-photo';
    img.src = artist.image_url;
    img.alt = artist.name || '';
    img.setAttribute('crossorigin', 'anonymous');
    img.style.objectPosition = `${artist.focus_x || 50}% ${artist.focus_y || 50}%`;
    card.appendChild(img);
  } else {
    card.style.background = '#222';
  }

  // Artist logo (above name)
  if (artist.logo_url) {
    const logoWrap = document.createElement('div');
    logoWrap.className = 'artist-logo-wrap';
    // Position bottom depends on whether name is shown
    const nameVisible = artist.name_visible !== false && artist.name;
    logoWrap.style.bottom = nameVisible ? '22%' : '6%';

    const logoImg = document.createElement('img');
    logoImg.src = artist.logo_url;
    logoImg.alt = '';
    logoImg.setAttribute('crossorigin', 'anonymous');
    logoWrap.appendChild(logoImg);
    card.appendChild(logoWrap);
  }

  // Artist name
  const nameVisible = artist.name_visible !== false && artist.name;
  if (nameVisible) {
    const nameBar = document.createElement('div');
    nameBar.className = 'artist-name-bar';
    nameBar.style.color = typography.artist_name_text_color;
    nameBar.textContent = artist.name;
    card.appendChild(nameBar);
  }

  return card;
}

// Scale canvas to fit preview pane
function fitCanvas() {
  const pane = document.getElementById('preview-pane') || document.querySelector('.view-poster-wrap');
  const canvas = document.getElementById('poster-canvas');
  if (!pane || !canvas) return;

  const [aw, ah] = (window.posterState.config.aspect_ratio || '3/4').split('/').map(Number);
  if (!aw || !ah) return;

  const pad = IS_VIEWER ? 0 : 24;
  const paneW = pane.clientWidth - pad * 2;
  const paneH = IS_VIEWER ? 9999 : pane.clientHeight - pad * 2;

  const canvasAR = aw / ah;
  const paneAR = paneW / paneH;

  let width;
  if (paneAR > canvasAR) {
    // Height-constrained
    const height = Math.min(paneH, 700);
    width = height * canvasAR;
  } else {
    // Width-constrained
    width = Math.min(paneW, 600);
  }

  canvas.style.width = width + 'px';
  canvas.style.height = (width / canvasAR) + 'px';
}

window.addEventListener('resize', () => {
  fitCanvas();
  if (IS_EDITOR) renderPoster();
});

// ============================================================
// API CALLS
// ============================================================

async function uploadFile(file) {
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch('/api/assets/upload', { method: 'POST', body: fd });
  if (!res.ok) throw new Error('Upload failed');
  return res.json();
}

async function apiCreateSession(config) {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ config }),
  });
  return res.json();
}

async function apiUpdateSession(id, config) {
  const res = await fetch(`/api/sessions/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ config }),
  });
  return res.json();
}

async function apiGetSession(slug) {
  const res = await fetch(`/api/sessions/${slug}`);
  if (!res.ok) throw new Error('Not found');
  return res.json();
}

// ============================================================
// SAVE / AUTO-SAVE
// ============================================================

async function saveSession() {
  const s = window.posterState;
  setSaveStatus('Saving…');

  try {
    if (!s.sessionId) {
      const data = await apiCreateSession(s.config);
      s.sessionId = data.id;
      s.slug = data.slug;
      // Store slug in URL so the editor can reload this session
      if (IS_EDITOR) {
        const url = new URL(window.location.href);
        url.searchParams.set('slug', s.slug);
        window.history.replaceState({}, '', url.toString());
      }
      updateShareUI();
    } else {
      await apiUpdateSession(s.sessionId, s.config);
    }
    setSaveStatus('Saved ✓', 'saved');
  } catch (e) {
    setSaveStatus('Save failed ✗');
  }
}

function autoSave() {
  if (!window.posterState.sessionId) return; // only auto-save after first explicit save
  clearTimeout(window.posterState.saveTimer);
  window.posterState.saveTimer = setTimeout(saveSession, 2000);
  setSaveStatus('Unsaved changes…');
}

function setSaveStatus(msg, cls) {
  const el = document.getElementById('save-status');
  if (!el) return;
  el.textContent = msg;
  el.className = 'save-status' + (cls ? ' ' + cls : '');
}

function updateShareUI() {
  const s = window.posterState;
  const shareInfo = document.getElementById('share-info');
  if (!shareInfo || !s.slug) return;
  const shareURL = `${window.location.origin}/p/${s.slug}`;
  document.getElementById('share-url').textContent = shareURL;
  const viewLink = document.getElementById('view-link');
  if (viewLink) viewLink.href = shareURL;
  shareInfo.classList.remove('hidden');
}

function onConfigChange() {
  renderPoster();
  autoSave();
}

// ============================================================
// FOCUS POINT PICKER
// ============================================================

function createFocusPicker(imageUrl, focusX, focusY, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'focus-picker';

  const inner = document.createElement('div');
  inner.className = 'focus-picker-inner';

  const img = document.createElement('img');
  img.src = imageUrl;
  img.alt = '';
  img.setAttribute('crossorigin', 'anonymous');

  const dot = document.createElement('div');
  dot.className = 'focus-dot';
  dot.style.left = focusX + '%';
  dot.style.top = focusY + '%';

  inner.appendChild(img);
  inner.appendChild(dot);
  wrap.appendChild(inner);

  let dragging = false;

  function moveDot(clientX, clientY) {
    const rect = inner.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    dot.style.left = x + '%';
    dot.style.top = y + '%';
    onChange(Math.round(x), Math.round(y));
  }

  inner.addEventListener('mousedown', e => { dragging = true; moveDot(e.clientX, e.clientY); e.preventDefault(); });
  document.addEventListener('mousemove', e => { if (dragging) moveDot(e.clientX, e.clientY); });
  document.addEventListener('mouseup', () => { dragging = false; });

  inner.addEventListener('touchstart', e => { dragging = true; moveDot(e.touches[0].clientX, e.touches[0].clientY); e.preventDefault(); }, { passive: false });
  document.addEventListener('touchmove', e => { if (dragging) moveDot(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  document.addEventListener('touchend', () => { dragging = false; });

  return wrap;
}

// ============================================================
// GRADIENT STOPS UI
// ============================================================

function renderGradientStops() {
  const container = document.getElementById('gradient-stops-list');
  if (!container) return;
  const stops = window.posterState.config.background.gradient_stops;
  container.innerHTML = '';

  stops.forEach((stop, idx) => {
    const row = document.createElement('div');
    row.className = 'gradient-stop-item';

    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.value = stop.color;
    colorInput.addEventListener('input', e => {
      stops[idx].color = e.target.value;
      updateGradientPreview();
      onConfigChange();
    });

    const posInput = document.createElement('input');
    posInput.type = 'range';
    posInput.min = 0;
    posInput.max = 100;
    posInput.value = stop.position;
    posInput.addEventListener('input', e => {
      stops[idx].position = parseInt(e.target.value);
      updateGradientPreview();
      onConfigChange();
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'btn-icon btn-danger';
    delBtn.textContent = '✕';
    delBtn.disabled = stops.length <= 2;
    delBtn.title = 'Remove stop';
    delBtn.addEventListener('click', () => {
      if (stops.length > 2) {
        stops.splice(idx, 1);
        renderGradientStops();
        updateGradientPreview();
        onConfigChange();
      }
    });

    row.appendChild(colorInput);
    row.appendChild(posInput);
    row.appendChild(delBtn);
    container.appendChild(row);
  });

  updateGradientPreview();
}

function updateGradientPreview() {
  const el = document.getElementById('gradient-preview');
  if (!el) return;
  el.style.background = buildGradientCSS(window.posterState.config.background);
}

// ============================================================
// BACKGROUND IMAGE FOCUS PICKER
// ============================================================

function renderBgImagePicker() {
  const wrap = document.getElementById('bg-image-preview');
  if (!wrap) return;
  const bg = window.posterState.config.background;

  wrap.innerHTML = '';
  if (!bg.image_url) {
    wrap.classList.add('hidden');
    return;
  }

  wrap.classList.remove('hidden');
  const picker = createFocusPicker(bg.image_url, bg.focus_x, bg.focus_y, (x, y) => {
    bg.focus_x = x;
    bg.focus_y = y;
    onConfigChange();
  });
  wrap.appendChild(picker);
}

// ============================================================
// TIERS UI (dynamic render)
// ============================================================

function renderTiersUI() {
  const container = document.getElementById('tiers-list');
  if (!container) return;
  container.innerHTML = '';
  const { tiers } = window.posterState.config;

  tiers.forEach((tier, tierIdx) => {
    const tierEl = buildTierItemEl(tier, tierIdx, tiers.length);
    container.appendChild(tierEl);
  });
}

function buildTierItemEl(tier, tierIdx, totalTiers) {
  const el = document.createElement('div');
  el.className = 'tier-item';
  el.dataset.tierId = tier.id;

  // — Header row —
  const headerRow = document.createElement('div');
  headerRow.className = 'tier-item-header';

  const labelInput = document.createElement('input');
  labelInput.type = 'text';
  labelInput.className = 'tier-label-input';
  labelInput.value = tier.label;
  labelInput.placeholder = 'Tier label';
  labelInput.addEventListener('input', e => {
    tier.label = e.target.value;
    renderPoster();
    autoSave();
  });

  const actions = document.createElement('div');
  actions.className = 'tier-item-actions';

  const upBtn = document.createElement('button');
  upBtn.className = 'btn-icon';
  upBtn.title = 'Move up';
  upBtn.textContent = '↑';
  upBtn.disabled = tierIdx === 0;
  upBtn.addEventListener('click', () => moveTier(tier.id, -1));

  const downBtn = document.createElement('button');
  downBtn.className = 'btn-icon';
  downBtn.title = 'Move down';
  downBtn.textContent = '↓';
  downBtn.disabled = tierIdx === totalTiers - 1;
  downBtn.addEventListener('click', () => moveTier(tier.id, 1));

  const delBtn = document.createElement('button');
  delBtn.className = 'btn-icon btn-danger';
  delBtn.title = 'Delete tier';
  delBtn.textContent = '✕';
  delBtn.addEventListener('click', () => deleteTier(tier.id));

  actions.appendChild(upBtn);
  actions.appendChild(downBtn);
  actions.appendChild(delBtn);
  headerRow.appendChild(labelInput);
  headerRow.appendChild(actions);

  // — Body —
  const body = document.createElement('div');
  body.className = 'tier-item-body';

  // Card height slider
  const heightRow = document.createElement('div');
  heightRow.className = 'range-row';
  const heightLabel = document.createElement('div');
  heightLabel.className = 'range-label';
  const heightSpan = document.createElement('span');
  heightSpan.textContent = 'Card Height';
  const heightVal = document.createElement('span');
  heightVal.textContent = `${tier.card_height}px`;
  heightLabel.appendChild(heightSpan);
  heightLabel.appendChild(heightVal);

  const heightSlider = document.createElement('input');
  heightSlider.type = 'range';
  heightSlider.min = 60;
  heightSlider.max = 600;
  heightSlider.value = tier.card_height;
  heightSlider.addEventListener('input', e => {
    tier.card_height = parseInt(e.target.value);
    heightVal.textContent = `${tier.card_height}px`;
    renderPoster();
    autoSave();
  });

  heightRow.appendChild(heightLabel);
  heightRow.appendChild(heightSlider);
  body.appendChild(heightRow);

  // Artists
  const artistsWrap = document.createElement('div');
  tier.rows.forEach((row, rowIdx) => {
    const rowEl = document.createElement('div');
    rowEl.className = 'artist-row';

    const rowLabel = document.createElement('span');
    rowLabel.className = 'row-label';
    rowLabel.textContent = `Row ${rowIdx + 1}`;
    rowEl.appendChild(rowLabel);

    row.artists.forEach(artist => {
      rowEl.appendChild(buildArtistItemEl(artist, tier, rowIdx));
    });

    artistsWrap.appendChild(rowEl);
  });
  body.appendChild(artistsWrap);

  // Row actions
  const rowActions = document.createElement('div');
  rowActions.className = 'tier-row-actions';

  const addArtistBtn = document.createElement('button');
  addArtistBtn.className = 'btn-secondary';
  addArtistBtn.textContent = '+ Artist';
  addArtistBtn.addEventListener('click', () => addArtist(tier.id));

  const addRowBtn = document.createElement('button');
  addRowBtn.className = 'btn-secondary';
  addRowBtn.textContent = '+ Row';
  addRowBtn.addEventListener('click', () => addRow(tier.id));

  rowActions.appendChild(addArtistBtn);
  rowActions.appendChild(addRowBtn);
  body.appendChild(rowActions);

  el.appendChild(headerRow);
  el.appendChild(body);
  return el;
}

function buildArtistItemEl(artist, tier, rowIdx) {
  const el = document.createElement('div');
  el.className = 'artist-ui-item';

  // Header
  const header = document.createElement('div');
  header.className = 'artist-ui-header';

  const nameDisplay = document.createElement('span');
  nameDisplay.className = 'artist-ui-name';
  nameDisplay.textContent = artist.name || 'Unnamed Artist';

  const delBtn = document.createElement('button');
  delBtn.className = 'btn-icon btn-danger';
  delBtn.textContent = '✕';
  delBtn.title = 'Delete artist';
  delBtn.addEventListener('click', () => deleteArtist(tier.id, rowIdx, artist.id));

  header.appendChild(nameDisplay);
  header.appendChild(delBtn);

  // Body
  const body = document.createElement('div');
  body.className = 'artist-ui-body';

  // Upload row: photo + logo
  const uploadRow = document.createElement('div');
  uploadRow.className = 'artist-upload-row';

  // Photo slot
  const photoSlot = document.createElement('div');
  photoSlot.className = 'artist-upload-slot';

  const photoLabel = document.createElement('div');
  photoLabel.style.cssText = 'font-size:11px;color:var(--text-muted);margin-bottom:3px';
  photoLabel.textContent = 'Photo';

  if (artist.image_url) {
    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'artist-thumb-wrap';

    const thumb = document.createElement('img');
    thumb.src = artist.image_url;
    thumb.alt = '';

    const clearBtn = document.createElement('button');
    clearBtn.className = 'btn-clear';
    clearBtn.textContent = '✕';
    clearBtn.addEventListener('click', () => {
      updateArtistField(tier.id, rowIdx, artist.id, { image_url: '', focus_x: 50, focus_y: 50 }, true);
    });

    thumbWrap.appendChild(thumb);
    thumbWrap.appendChild(clearBtn);
    photoSlot.appendChild(photoLabel);
    photoSlot.appendChild(thumbWrap);

    // Focus picker below thumb
    const pickerWrap = document.createElement('div');
    pickerWrap.style.marginTop = '4px';
    const picker = createFocusPicker(artist.image_url, artist.focus_x, artist.focus_y, (x, y) => {
      updateArtistField(tier.id, rowIdx, artist.id, { focus_x: x, focus_y: y }, false);
    });
    pickerWrap.appendChild(picker);
    photoSlot.appendChild(pickerWrap);
  } else {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.className = 'file-input';
    fileInput.id = `photo-input-${artist.id}`;

    const uploadLbl = document.createElement('label');
    uploadLbl.className = 'btn-upload';
    uploadLbl.htmlFor = fileInput.id;
    uploadLbl.textContent = '+ Photo';
    uploadLbl.style.display = 'block';
    uploadLbl.style.textAlign = 'center';
    uploadLbl.style.fontSize = '11px';

    fileInput.addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const { url } = await uploadFile(file);
        updateArtistField(tier.id, rowIdx, artist.id, { image_url: url, focus_x: 50, focus_y: 50 }, true);
      } catch { /* ignore */ }
    });

    photoSlot.appendChild(photoLabel);
    photoSlot.appendChild(fileInput);
    photoSlot.appendChild(uploadLbl);
  }

  // Logo slot
  const logoSlot = document.createElement('div');
  logoSlot.className = 'artist-upload-slot';

  const logoLabel = document.createElement('div');
  logoLabel.style.cssText = 'font-size:11px;color:var(--text-muted);margin-bottom:3px';
  logoLabel.textContent = 'Logo';

  if (artist.logo_url) {
    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'artist-thumb-wrap';

    const logoThumb = document.createElement('img');
    logoThumb.src = artist.logo_url;
    logoThumb.alt = '';
    logoThumb.style.objectFit = 'contain';
    logoThumb.style.background = '#333';

    const clearLogoBtn = document.createElement('button');
    clearLogoBtn.className = 'btn-clear';
    clearLogoBtn.textContent = '✕';
    clearLogoBtn.addEventListener('click', () => {
      updateArtistField(tier.id, rowIdx, artist.id, { logo_url: null }, true);
    });

    thumbWrap.appendChild(logoThumb);
    thumbWrap.appendChild(clearLogoBtn);
    logoSlot.appendChild(logoLabel);
    logoSlot.appendChild(thumbWrap);
  } else {
    const fileInput2 = document.createElement('input');
    fileInput2.type = 'file';
    fileInput2.accept = 'image/*';
    fileInput2.className = 'file-input';
    fileInput2.id = `logo-input-${artist.id}`;

    const uploadLbl2 = document.createElement('label');
    uploadLbl2.className = 'btn-upload';
    uploadLbl2.htmlFor = fileInput2.id;
    uploadLbl2.textContent = '+ Logo';
    uploadLbl2.style.display = 'block';
    uploadLbl2.style.textAlign = 'center';
    uploadLbl2.style.fontSize = '11px';

    fileInput2.addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const { url } = await uploadFile(file);
        updateArtistField(tier.id, rowIdx, artist.id, { logo_url: url }, true);
      } catch { /* ignore */ }
    });

    logoSlot.appendChild(logoLabel);
    logoSlot.appendChild(fileInput2);
    logoSlot.appendChild(uploadLbl2);
  }

  uploadRow.appendChild(photoSlot);
  uploadRow.appendChild(logoSlot);
  body.appendChild(uploadRow);

  // Name input
  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.value = artist.name || '';
  nameInput.placeholder = 'Artist name';
  nameInput.addEventListener('input', e => {
    artist.name = e.target.value;
    nameDisplay.textContent = e.target.value || 'Unnamed Artist';
    renderPoster();
    autoSave();
  });
  body.appendChild(nameInput);

  // Name visible toggle
  const toggleWrap = document.createElement('label');
  toggleWrap.className = 'toggle-label';

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = artist.name_visible !== false;
  checkbox.addEventListener('change', e => {
    updateArtistField(tier.id, rowIdx, artist.id, { name_visible: e.target.checked }, false);
  });

  toggleWrap.appendChild(checkbox);
  toggleWrap.appendChild(document.createTextNode('Show name'));
  body.appendChild(toggleWrap);

  // Span controls
  const spanWrap = document.createElement('div');
  spanWrap.className = 'span-controls';

  ['col', 'row'].forEach(spanType => {
    const row = document.createElement('div');
    row.className = 'span-row';

    const lbl = document.createElement('span');
    lbl.textContent = spanType === 'col' ? 'Col:' : 'Row:';
    row.appendChild(lbl);

    [1, 2, 3].forEach(n => {
      const btn = document.createElement('button');
      btn.className = 'btn-span' + ((spanType === 'col' ? artist.col_span : artist.row_span || 1) === n ? ' active' : '');
      btn.textContent = n;
      btn.addEventListener('click', () => {
        const field = spanType === 'col' ? 'col_span' : 'row_span';
        updateArtistField(tier.id, rowIdx, artist.id, { [field]: n }, true);
      });
      row.appendChild(btn);
    });

    spanWrap.appendChild(row);
  });

  body.appendChild(spanWrap);

  el.appendChild(header);
  el.appendChild(body);
  return el;
}

// ============================================================
// TIER / ARTIST ACTIONS
// ============================================================

function updateArtistField(tierId, rowIdx, artistId, fields, reRenderUI) {
  const tier = window.posterState.config.tiers.find(t => t.id === tierId);
  if (!tier) return;
  const row = tier.rows[rowIdx];
  if (!row) return;
  const artist = row.artists.find(a => a.id === artistId);
  if (!artist) return;

  Object.assign(artist, fields);
  renderPoster();
  if (reRenderUI) renderTiersUI();
  autoSave();
}

function addTier() {
  window.posterState.config.tiers.push({
    id: genId(),
    label: 'New Tier',
    card_height: 200,
    rows: [{ id: genId(), artists: [] }],
  });
  renderPoster();
  renderTiersUI();
  autoSave();
}

function deleteTier(tierId) {
  const tiers = window.posterState.config.tiers;
  const idx = tiers.findIndex(t => t.id === tierId);
  if (idx !== -1) tiers.splice(idx, 1);
  renderPoster();
  renderTiersUI();
  autoSave();
}

function moveTier(tierId, dir) {
  const tiers = window.posterState.config.tiers;
  const idx = tiers.findIndex(t => t.id === tierId);
  if (idx === -1) return;
  const newIdx = idx + dir;
  if (newIdx < 0 || newIdx >= tiers.length) return;
  const [removed] = tiers.splice(idx, 1);
  tiers.splice(newIdx, 0, removed);
  renderPoster();
  renderTiersUI();
  autoSave();
}

function addArtist(tierId) {
  const tier = window.posterState.config.tiers.find(t => t.id === tierId);
  if (!tier) return;
  const lastRow = tier.rows[tier.rows.length - 1];
  lastRow.artists.push({
    id: genId(),
    name: '',
    name_visible: true,
    image_url: '',
    focus_x: 50,
    focus_y: 50,
    logo_url: null,
    col_span: 1,
    row_span: 1,
  });
  renderPoster();
  renderTiersUI();
  autoSave();
}

function addRow(tierId) {
  const tier = window.posterState.config.tiers.find(t => t.id === tierId);
  if (!tier) return;
  tier.rows.push({ id: genId(), artists: [] });
  renderTiersUI();
  autoSave();
}

function deleteArtist(tierId, rowIdx, artistId) {
  const tier = window.posterState.config.tiers.find(t => t.id === tierId);
  if (!tier) return;
  const row = tier.rows[rowIdx];
  if (!row) return;
  const aIdx = row.artists.findIndex(a => a.id === artistId);
  if (aIdx !== -1) row.artists.splice(aIdx, 1);
  renderPoster();
  renderTiersUI();
  autoSave();
}

// ============================================================
// EXPORT PNG
// ============================================================

async function exportPNG() {
  const canvas = document.getElementById('poster-canvas');
  if (!canvas || typeof html2canvas === 'undefined') {
    alert('Export unavailable. Please try again in a moment.');
    return;
  }

  const btn = document.getElementById('export-btn');
  if (btn) { btn.textContent = 'Generating…'; btn.disabled = true; }

  try {
    const c = await html2canvas(canvas, {
      useCORS: true,
      allowTaint: false,
      scale: 2,
      backgroundColor: null,
    });
    const name = (window.posterState.config.name || 'festival-poster')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const link = document.createElement('a');
    link.download = `${name}-poster.png`;
    link.href = c.toDataURL('image/png');
    link.click();
  } catch (e) {
    alert('Export failed. Try right-clicking the poster and saving the image.');
  } finally {
    if (btn) { btn.textContent = 'Download as PNG'; btn.disabled = false; }
  }
}

// ============================================================
// EDITOR: bind static control panel inputs
// ============================================================

function bindEditorControls() {
  const s = window.posterState;
  const cfg = s.config;

  // Save button
  document.getElementById('save-btn').addEventListener('click', saveSession);

  // Copy link
  document.getElementById('copy-btn').addEventListener('click', () => {
    const url = document.getElementById('share-url').textContent;
    navigator.clipboard.writeText(url).then(() => {
      const btn = document.getElementById('copy-btn');
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = 'Copy Link'; }, 1500);
    });
  });

  // Export
  document.getElementById('export-btn').addEventListener('click', exportPNG);

  // Poster settings
  document.getElementById('input-name').value = cfg.name || '';
  document.getElementById('input-name').addEventListener('input', e => {
    cfg.name = e.target.value;
    autoSave();
  });

  const arSelect = document.getElementById('select-aspect-ratio');
  arSelect.value = cfg.aspect_ratio;
  arSelect.addEventListener('change', e => {
    cfg.aspect_ratio = e.target.value;
    onConfigChange();
  });

  // Header
  document.getElementById('input-dates').value = cfg.header.dates;
  document.getElementById('input-dates').addEventListener('input', e => {
    cfg.header.dates = e.target.value;
    onConfigChange();
  });

  document.getElementById('input-venue').value = cfg.header.venue;
  document.getElementById('input-venue').addEventListener('input', e => {
    cfg.header.venue = e.target.value;
    onConfigChange();
  });

  if (cfg.header.logo_url) showLogoPreview(cfg.header.logo_url);

  document.getElementById('input-logo').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    const { url } = await uploadFile(file);
    cfg.header.logo_url = url;
    showLogoPreview(url);
    onConfigChange();
  });

  document.getElementById('logo-clear').addEventListener('click', () => {
    cfg.header.logo_url = '';
    document.getElementById('logo-preview-wrap').classList.add('hidden');
    onConfigChange();
  });

  // Background mode
  const bgModeGroup = document.getElementById('bg-mode-group');
  bgModeGroup.querySelectorAll('.btn-mode').forEach(btn => {
    if (btn.dataset.mode === cfg.background.type) btn.classList.add('active');
    btn.addEventListener('click', () => {
      bgModeGroup.querySelectorAll('.btn-mode').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      cfg.background.type = btn.dataset.mode;
      updateBgModeVisibility();
      onConfigChange();
    });
  });

  document.getElementById('input-bg-image').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    const { url } = await uploadFile(file);
    cfg.background.image_url = url;
    cfg.background.focus_x = 50;
    cfg.background.focus_y = 50;
    renderBgImagePicker();
    onConfigChange();
  });

  // Gradient type
  const gradTypeGroup = document.getElementById('gradient-type-group');
  gradTypeGroup.querySelectorAll('.btn-mode').forEach(btn => {
    if (btn.dataset.gradtype === cfg.background.gradient_type) btn.classList.add('active');
    btn.addEventListener('click', () => {
      gradTypeGroup.querySelectorAll('.btn-mode').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      cfg.background.gradient_type = btn.dataset.gradtype;
      document.getElementById('gradient-angle-row').style.display =
        cfg.background.gradient_type === 'linear' ? '' : 'none';
      onConfigChange();
    });
  });

  const gradAngle = document.getElementById('input-gradient-angle');
  gradAngle.value = cfg.background.gradient_angle;
  document.getElementById('gradient-angle-val').textContent = cfg.background.gradient_angle + '°';
  gradAngle.addEventListener('input', e => {
    cfg.background.gradient_angle = parseInt(e.target.value);
    document.getElementById('gradient-angle-val').textContent = e.target.value + '°';
    updateGradientPreview();
    onConfigChange();
  });

  document.getElementById('add-gradient-stop').addEventListener('click', () => {
    if (cfg.background.gradient_stops.length < 5) {
      cfg.background.gradient_stops.push({ color: '#ffffff', position: 50 });
      renderGradientStops();
      onConfigChange();
    }
  });

  // Solid color
  const solidColor = document.getElementById('input-solid-color');
  solidColor.value = cfg.background.solid_color || '#1a1a2e';
  solidColor.addEventListener('input', e => {
    cfg.background.solid_color = e.target.value;
    onConfigChange();
  });

  // Overlay
  document.getElementById('input-overlay-color').value = cfg.background.overlay_color;
  document.getElementById('input-overlay-color').addEventListener('input', e => {
    cfg.background.overlay_color = e.target.value;
    onConfigChange();
  });

  const overlayOpacity = document.getElementById('input-overlay-opacity');
  overlayOpacity.value = Math.round((cfg.background.overlay_opacity || 0) * 100);
  document.getElementById('overlay-opacity-val').textContent = overlayOpacity.value + '%';
  overlayOpacity.addEventListener('input', e => {
    cfg.background.overlay_opacity = parseInt(e.target.value) / 100;
    document.getElementById('overlay-opacity-val').textContent = e.target.value + '%';
    onConfigChange();
  });

  // Typography
  document.getElementById('select-font').value = cfg.typography.font_family;
  document.getElementById('select-font').addEventListener('change', e => {
    cfg.typography.font_family = e.target.value;
    onConfigChange();
  });

  document.getElementById('input-header-color').value = cfg.typography.header_text_color;
  document.getElementById('input-header-color').addEventListener('input', e => {
    cfg.typography.header_text_color = e.target.value;
    onConfigChange();
  });

  document.getElementById('input-tier-label-color').value = cfg.typography.tier_label_color;
  document.getElementById('input-tier-label-color').addEventListener('input', e => {
    cfg.typography.tier_label_color = e.target.value;
    onConfigChange();
  });

  document.getElementById('input-artist-name-color').value = cfg.typography.artist_name_text_color;
  document.getElementById('input-artist-name-color').addEventListener('input', e => {
    cfg.typography.artist_name_text_color = e.target.value;
    onConfigChange();
  });

  // Tiers
  document.getElementById('add-tier-btn').addEventListener('click', addTier);

  // Panel toggle (mobile + desktop close button)
  document.getElementById('toggle-btn').addEventListener('click', togglePanel);

  // Section collapse
  document.querySelectorAll('.section-header[data-target]').forEach(hdr => {
    hdr.addEventListener('click', () => {
      const body = document.getElementById(hdr.dataset.target);
      if (!body) return;
      const collapsed = body.classList.toggle('collapsed');
      hdr.querySelector('.chevron').textContent = collapsed ? '▸' : '▾';
    });
  });

  // Apply initial visibility
  updateBgModeVisibility();
  renderGradientStops();
  renderBgImagePicker();
  renderTiersUI();
  updateShareUI();
}

function showLogoPreview(url) {
  const wrap = document.getElementById('logo-preview-wrap');
  const img = document.getElementById('logo-preview-img');
  img.src = url;
  wrap.classList.remove('hidden');
}

function updateBgModeVisibility() {
  const type = window.posterState.config.background.type;
  document.getElementById('bg-image-opts').style.display = type === 'image' ? '' : 'none';
  document.getElementById('bg-gradient-opts').classList.toggle('hidden', type !== 'gradient');
  document.getElementById('bg-solid-opts').classList.toggle('hidden', type !== 'solid');

  // Set gradient angle row visibility
  const angleRow = document.getElementById('gradient-angle-row');
  if (angleRow) {
    angleRow.style.display = window.posterState.config.background.gradient_type === 'linear' ? '' : 'none';
  }
}

// ============================================================
// PANEL TOGGLE
// ============================================================

function togglePanel() {
  const wrapper = document.getElementById('app-wrapper');
  const btn = document.getElementById('toggle-btn');
  const isOpen = wrapper.classList.toggle('panel-open');
  if (btn) btn.textContent = isOpen ? '✕ Close' : '☰ Edit';
}

// ============================================================
// EDITOR INIT
// ============================================================

async function initEditor() {
  const params = new URLSearchParams(window.location.search);
  // Support both ?slug=xxx (editor re-open) and ?slug=xxx from share redirect
  const slug = params.get('slug');

  if (slug) {
    try {
      const data = await apiGetSession(slug);
      window.posterState.sessionId = data.id;
      window.posterState.slug = data.slug;
      window.posterState.config = mergeConfig(data.config);
    } catch (e) {
      // Start fresh if session not found
      window.posterState.config = defaultConfig();
    }
  }

  bindEditorControls();
  renderPoster();
  fitCanvas();
}

// ============================================================
// VIEWER INIT
// ============================================================

async function initViewer() {
  const pathParts = window.location.pathname.split('/');
  const slug = pathParts[pathParts.length - 1];

  const loading = document.getElementById('view-loading');
  const error = document.getElementById('view-error');
  const content = document.getElementById('view-content');

  try {
    const data = await apiGetSession(slug);
    window.posterState.config = mergeConfig(data.config);

    document.title = (data.config.name || 'Festival Poster') + ' — Poster';

    // Set edit link (editors can re-open by slug which redirects to editor)
    const editLink = document.getElementById('edit-link');
    if (editLink) editLink.href = `/?slug=${slug}`;

    loading.classList.add('hidden');
    content.classList.remove('hidden');

    renderPoster();
    fitCanvas();
  } catch (e) {
    loading.classList.add('hidden');
    error.classList.remove('hidden');
  }

  const exportBtn = document.getElementById('export-btn');
  if (exportBtn) exportBtn.addEventListener('click', exportPNG);
}

// ============================================================
// BOOTSTRAP
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
  if (IS_EDITOR) initEditor();
  if (IS_VIEWER) initViewer();
});

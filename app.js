// ── Elements ──────────────────────────────────────────────────────────────────
const dropZone   = document.getElementById('drop-zone');
const fileInput  = document.getElementById('file-input');
const editor     = document.getElementById('editor');
const wrap       = document.getElementById('compare-wrap');
const imgOrig    = document.getElementById('img-original');
const enhClip    = document.getElementById('enhanced-clip');
const imgEnh     = document.getElementById('img-enhanced');
const divider    = document.getElementById('divider');
const handle     = document.getElementById('handle');
const btnApply   = document.getElementById('btn-apply');
const btnReset   = document.getElementById('btn-reset');
const btnDl      = document.getElementById('btn-download');
const btnChange  = document.getElementById('btn-change');
const status     = document.getElementById('status');

// ── State ─────────────────────────────────────────────────────────────────────
let pct = 50;
let dragging = false;
let objURL = null;
let enhDataURL = null;

const DEFAULTS = { brightness: 100, contrast: 113, saturate: 110, sepia: 7, sharp: 0 };

// ── Slider wiring ─────────────────────────────────────────────────────────────
const sliders = ['brightness', 'contrast', 'saturate', 'sepia', 'sharp'];

sliders.forEach(id => {
  const sl = document.getElementById('sl-' + id);
  const vl = document.getElementById('v-' + id);
  sl.addEventListener('input', () => {
    if (id === 'sepia' || id === 'sharp') {
      vl.textContent = sl.value + '%';
    } else {
      vl.textContent = (sl.value / 100).toFixed(2);
    }
  });
});

// ── File loading ──────────────────────────────────────────────────────────────
dropZone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => { if (fileInput.files[0]) loadFile(fileInput.files[0]); });
btnChange.addEventListener('click', () => fileInput.click());

dropZone.addEventListener('dragover', e => {
  e.preventDefault();
  dropZone.classList.add('dragover');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
});

function loadFile(file) {
  if (!file.type.startsWith('image/')) {
    alert('Please upload a JPG, PNG, or WEBP image.');
    return;
  }
  if (objURL) URL.revokeObjectURL(objURL);
  objURL = URL.createObjectURL(file);

  dropZone.classList.add('hidden');
  editor.classList.remove('hidden');
  btnDl.disabled = true;
  setStatus('Loading…');

  imgOrig.onload = () => applyAndRender();
  imgOrig.src = objURL;
}

// ── Apply & render ────────────────────────────────────────────────────────────
btnApply.addEventListener('click', () => { if (objURL) applyAndRender(); });

btnReset.addEventListener('click', () => {
  sliders.forEach(id => {
    const sl = document.getElementById('sl-' + id);
    const vl = document.getElementById('v-' + id);
    sl.value = DEFAULTS[id];
    if (id === 'sepia' || id === 'sharp') {
      vl.textContent = DEFAULTS[id] + '%';
    } else {
      vl.textContent = (DEFAULTS[id] / 100).toFixed(2);
    }
  });
  if (objURL) applyAndRender();
});

function getFilter() {
  const b  = document.getElementById('sl-brightness').value / 100;
  const c  = document.getElementById('sl-contrast').value / 100;
  const s  = document.getElementById('sl-saturate').value / 100;
  const w  = document.getElementById('sl-sepia').value / 100;
  return `brightness(${b}) contrast(${c}) saturate(${s}) sepia(${w}) hue-rotate(-4deg)`;
}

function applyAndRender() {
  setStatus('Processing…');
  btnDl.disabled = true;

  // Use setTimeout so the UI updates before the heavy canvas work
  setTimeout(() => {
    const canvas = document.createElement('canvas');
    canvas.width  = imgOrig.naturalWidth;
    canvas.height = imgOrig.naturalHeight;
    const ctx = canvas.getContext('2d');

    // Apply CSS filter via canvas
    ctx.filter = getFilter();
    ctx.drawImage(imgOrig, 0, 0);
    ctx.filter = 'none';

    // Sharpness: unsharp mask via overlay blend with blurred copy
    const sharpVal = parseInt(document.getElementById('sl-sharp').value);
    if (sharpVal > 0) {
      const blurCanvas = document.createElement('canvas');
      blurCanvas.width  = canvas.width;
      blurCanvas.height = canvas.height;
      const bCtx = blurCanvas.getContext('2d');
      bCtx.filter = `blur(${Math.max(1, Math.round(canvas.width / 400))}px)`;
      bCtx.drawImage(canvas, 0, 0);
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = (sharpVal / 100) * 0.25;
      ctx.drawImage(blurCanvas, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    enhDataURL = canvas.toDataURL('image/jpeg', 0.95);

    imgEnh.onload = () => {
      setSlider(pct);
      btnDl.disabled = false;
      setStatus('Done — drag to compare');
    };
    imgEnh.src = enhDataURL;
  }, 20);
}

// ── Download ──────────────────────────────────────────────────────────────────
btnDl.addEventListener('click', () => {
  if (!enhDataURL) return;
  const a = document.createElement('a');
  a.href = enhDataURL;
  a.download = 'enhanced-render.jpg';
  a.click();
});

// ── Comparison slider ─────────────────────────────────────────────────────────
function setSlider(v) {
  pct = Math.min(97, Math.max(3, v));
  const w = wrap.offsetWidth;
  enhClip.style.width = (pct / 100 * w) + 'px';
  imgEnh.style.width  = w + 'px';
  divider.style.left  = (pct / 100 * w) + 'px';
  handle.style.left   = (pct / 100 * w) + 'px';
}

wrap.addEventListener('mousedown',  e => { dragging = true; move(e); });
wrap.addEventListener('touchstart', e => { dragging = true; move(e.touches[0]); }, { passive: true });
window.addEventListener('mousemove',  e => { if (dragging) move(e); });
window.addEventListener('touchmove',  e => { if (dragging) move(e.touches[0]); }, { passive: true });
window.addEventListener('mouseup',   () => dragging = false);
window.addEventListener('touchend',  () => dragging = false);

function move(e) {
  const r = wrap.getBoundingClientRect();
  setSlider(((e.clientX - r.left) / r.width) * 100);
}

window.addEventListener('resize', () => { if (objURL) setSlider(pct); });

// ── Helpers ───────────────────────────────────────────────────────────────────
function setStatus(msg) { status.textContent = msg; }

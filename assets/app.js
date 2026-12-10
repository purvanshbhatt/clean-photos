{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kb = n => n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
let mode = document.body.dataset.preset === 'resize' ? 'resize' : 'keep';
const items = []; // { name, out: Uint8Array, url, ... }

function setMode(m) {
  mode = m;
  for (const b of document.querySelectorAll('.mode button')) b.setAttribute('aria-pressed', String(b.dataset.mode === m));
  $('.resize-opts').hidden = m !== 'resize';
  $('#mode-note').textContent = m === 'keep'
    ? 'Removes location, camera and date details without re-saving the picture, so quality is exactly the same. Upright photos stay upright.'
    : 'Re-saves each photo at a smaller size for faster uploads. Re-saving removes every hidden detail too.';
}

const decode = async blob => { try { return await createImageBitmap(blob); } catch { throw new Error('This browser cannot open this file type. On iPhone, share the photo as JPEG ("Most Compatible") and try again.'); } };
async function reencode(blob, isPng) {
  const bmp = await decode(blob), max = +$('#max').value || Infinity;
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  const g = cv.getContext('2d');
  if (!isPng) { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); } // JPEG has no transparency
  g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, cv.width, cv.height);
  const out = await new Promise(r => cv.toBlob(r, isPng ? 'image/png' : 'image/jpeg', +$('#q').value));
  return { bytes: new Uint8Array(await out.arrayBuffer()), ext: isPng ? 'png' : 'jpg', w: cv.width, h: cv.height };
}

async function processFile(file, label) {
  const li = document.createElement('li'); li.className = 'photo'; li.innerHTML = `<p class="note">Reading ${esc(file.name)}…</p>`;
  $('#list').prepend(li);
  try {
    if (file.size > 80 * 1048576) throw new Error('This file is over 80 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer()), kind = CP.kind(bytes);
    let before = null; try { before = CP.read(bytes); } catch { /* damaged header: still try to re-save it */ }
    const found = CP.findings(before);
    let out, ext;
    if (mode === 'keep' && kind) { out = CP.strip(bytes); ext = kind === 'png' ? 'png' : 'jpg'; }
    else { const r = await reencode(file, kind === 'png'); out = r.bytes; ext = r.ext; }
    const left = CP.findings(CP.read(out)).filter(f => f.level !== 'info' || f.label !== 'Hidden extra');
    const name = file.name.replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '-').slice(0, 60) + '-clean.' + ext;
    const url = URL.createObjectURL(new Blob([out], { type: ext === 'png' ? 'image/png' : 'image/jpeg' }));
    items.push({ name, out, url, li, leaked: found.some(f => f.level === 'bad') });
    const loc = before && before.location;
    li.innerHTML = `<img src="${url}" alt="" class="thumb">
      <div class="meta">
        <h3>${esc(label || file.name)}</h3>
        <p class="note">${kb(bytes.length)} before, ${kb(out.length)} after</p>
        ${found.length ? `<p class="gave">What it gave away:</p><ul class="leaks">${found.map(f => `<li class="lv-${f.level}"><b>${esc(f.label)}</b> ${esc(f.value)}</li>`).join('')}</ul>
          ${loc ? `<a class="maplink" href="https://www.openstreetmap.org/?mlat=${loc.lat.toFixed(5)}&amp;mlon=${loc.lon.toFixed(5)}#map=17/${loc.lat.toFixed(5)}/${loc.lon.toFixed(5)}" rel="noopener noreferrer">See where it was taken on a map</a>` : ''}`
          : '<p class="gave">No hidden location or camera details were found.</p>'}
        <p class="${left.length ? 'warn' : 'ok'} verdict">${left.length ? 'Some details could not be removed: ' + esc(left.map(f => f.label).join(', ')) : 'Cleaned and checked: nothing personal left in the file.'}</p>
        <a class="btn small" href="${url}" download="${esc(name)}">Download clean copy</a>
      </div>`;
  } catch (e) {
    li.innerHTML = `<div class="meta"><h3>${esc(file.name)}</h3><p class="warn">${esc(e.message)}</p></div>`;
  }
  summary();
}
function summary() {
  const n = items.length, leaks = items.filter(i => i.leaked).length;
  $('#summary').textContent = n ? `${n} photo${n > 1 ? 's' : ''} cleaned. ${leaks ? `${leaks} had an exact location or serial number in it.` : 'None had a location in it.'}` : 'Drop photos to see what they reveal and get clean copies.';
  $('#zip').disabled = !n;
}
async function handle(files) {
  clearSample();
  for (const f of [...files].slice(0, 100)) await processFile(f); // one at a time keeps memory low on phones
}
function clearSample() { const s = items.findIndex(i => i.sample); if (s >= 0) { const it = items.splice(s, 1)[0]; it.li.remove(); URL.revokeObjectURL(it.url); } }

$('#files').addEventListener('change', e => { handle(e.target.files); e.target.value = ''; });
const drop = $('#drop');
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); handle(e.dataTransfer.files); });
for (const b of document.querySelectorAll('.mode button')) b.addEventListener('click', () => setMode(b.dataset.mode));
$('#clear').addEventListener('click', () => { for (const i of items) URL.revokeObjectURL(i.url); items.length = 0; $('#list').innerHTML = ''; summary(); });
$('#zip').addEventListener('click', () => {
  const seen = {}, files = items.map(i => { const n = seen[i.name] = (seen[i.name] || 0) + 1; return { name: n > 1 ? i.name.replace(/(\.\w+)$/, `-${n}$1`) : i.name, bytes: i.out }; });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([CP.zip(files)], { type: 'application/zip' })); a.download = 'clean-photos.zip';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
});

setMode(mode);
summary();
// First visit: show a made-up sample so people see what a normal phone photo gives away.
if (window.CP_SAMPLE) {
  const bin = atob(window.CP_SAMPLE), bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  processFile(new File([bytes], 'sample-armchair-listing.jpg', { type: 'image/jpeg' }), 'Sample: armchair listing photo (made up)').then(() => { const it = items[items.length - 1]; if (it) it.sample = true; });
}
}

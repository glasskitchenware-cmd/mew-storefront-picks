/* แถบ Shopee / TikTok ปักตะกร้า — เพิ่มทับหน้าเดิมโดยไม่ลบของเดิม
   รายการ TikTok อ่านจาก tiktok_basket.json (เพิ่มคลิปใหม่ = แก้ไฟล์ JSON + อัปวิดีโอ) */
(() => {
  const K = { tiktok: 'ttb_removed_tiktok_v1', story: 'ttb_removed_story_v1' };
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const style = document.createElement('style');
  style.textContent = `
#ttb-bar{position:sticky;top:0;z-index:20;display:flex;gap:6px;padding:8px 10px;background:#fff;border-bottom:1px solid #ddd}
#ttb-bar button{flex:1;font:inherit;font-size:15px;font-weight:700;padding:11px 6px;border:0;border-radius:10px;background:#f1e4f5;color:#4a148c}
#ttb-bar button[aria-selected="true"]{background:#111;color:#fff}
body.ttb-on>*:not(#ttb-bar):not(#ttb-panel):not(script):not(style){display:none!important}
#ttb-panel{display:none;padding:12px 10px 60px;max-width:640px;margin:0 auto}
body.ttb-on #ttb-panel{display:grid;gap:10px}
#ttb-panel h2{margin:0;font-size:22px;color:#111}
.ttb-sub{font-size:14px;color:#555}
.ttb-card{scroll-margin-top:72px;background:#fff;border:1.5px solid #e1bee7;border-radius:12px;padding:10px;color:#222}
.ttb-title{font-weight:700;color:#4a148c}.ttb-title span{color:#c2185b}
.ttb-meta{font-size:13px;color:#666;margin-top:4px}
.ttb-card video,.ttb-card img{display:block;width:100%;max-width:300px;margin:8px auto;border-radius:10px;background:#000}
.ttb-card video{aspect-ratio:9/16}
.ttb-card img{background:#f6f6f6}
.ttb-wait{font-size:14px;font-weight:700;color:#a15c00;background:#fff8e1;border-radius:8px;padding:7px 10px;margin-top:6px}
.ttb-row{display:flex;gap:8px;margin-top:6px}
.ttb-btn{flex:1;font:inherit;font-size:15px;font-weight:700;padding:11px 6px;border:0;border-radius:10px;background:#9c27b0;color:#fff;text-align:center;text-decoration:none}
.ttb-btn.alt{background:#fff;color:#9c27b0;border:1.5px solid #9c27b0}
.ttb-btn.ok{background:#2e7d32;color:#fff}
.ttb-del{display:block;width:100%;margin-top:8px;font:inherit;font-size:14px;padding:9px;border:1.5px solid #e8c4c0;border-radius:10px;background:#fff;color:#b3261e}
.ttb-foot{text-align:center;font-size:14px;color:#666;padding:8px}
.ttb-foot button{font:inherit;font-size:14px;border:0;background:none;color:#9c27b0;text-decoration:underline}
.ttb-card.hold{background:#fdecea;border:2px dashed #b3261e}
.ttb-badge{display:inline-block;font-size:14px;font-weight:700;color:#fff;background:#b3261e;border-radius:8px;padding:5px 10px;margin-bottom:6px}
.ttb-why{font-size:14px;color:#5f1a15;margin-top:4px}`;
  document.head.appendChild(style);

  const bar = document.createElement('div');
  bar.id = 'ttb-bar';
  bar.setAttribute('role', 'tablist');
  bar.innerHTML = '<button type="button" role="tab" data-ttb-tab="shopee">Shopee Video</button><button type="button" role="tab" data-ttb-tab="tiktok">TikTok ปักตะกร้า <span id="ttb-count"></span></button><button type="button" role="tab" data-ttb-tab="story">TikTok เรื่องผี <span id="ttb-count-story"></span></button>';
  document.body.insertBefore(bar, document.body.firstChild);

  const panel = document.createElement('div');
  panel.id = 'ttb-panel';
  document.body.appendChild(panel);

  const data = { tiktok: [], story: [] };
  const failed = { tiktok: false, story: false };
  /* การ์ด HOLD (tiktok_story.json "holds") = ยังห้ามลง ไม่มีปุ่มใด ๆ และไม่นับเป็นรายการพร้อมลง */
  let holds = [];
  let tabNow = 'shopee';

  function show(tab) {
    tabNow = tab;
    document.body.classList.toggle('ttb-on', tab !== 'shopee');
    bar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.ttbTab === tab)));
    document.querySelectorAll('video').forEach((v) => v.pause());
    render();
  }

  /* ชุดที่ขึ้นเว็บใหม่สุดอยู่บนสุด (ฟิลด์ added = เวลาขึ้นเว็บจริง · ไม่ใส่ = ถือว่าใหม่สุด) ในชุดเดียวกันเรียง EP.1 ก่อน */
  function newestFirst(items) {
    const series = (i) => i.id.replace(/-ep\d+$/, '');
    const when = (i) => Date.parse(i.added) || Number.MAX_SAFE_INTEGER;
    const top = {};
    items.forEach((i) => { top[series(i)] = Math.max(top[series(i)] || 0, when(i)); });
    return items.slice().sort((a, b) => top[series(b)] - top[series(a)] || series(a).localeCompare(series(b)) || a.order - b.order);
  }

  /* ลิงก์ตรง: #story/<id> หรือ #tiktok/<id> */
  const route = () => { const [tab, id] = location.hash.slice(1).split('/'); return { tab: tab === 'tiktok' || tab === 'story' ? tab : 'shopee', id: id || '' }; };
  let wanted = route().id;
  function jump() {
    const card = wanted && document.getElementById('c-' + wanted);
    if (card) card.scrollIntoView({ block: 'start' });
  }

  /* รายการพร้อมลง = มีคลิปและแคปชันครบ และยังไม่ถูกลบในเครื่องนี้ */
  function ready(tab) {
    const gone = load(K[tab]);
    return newestFirst(data[tab].filter((i) => i.video && i.caption && !gone.includes(i.id)));
  }

  function render() {
    document.getElementById('ttb-count').textContent = '(' + ready('tiktok').length + ')';
    document.getElementById('ttb-count-story').textContent = '(' + ready('story').length + ')';
    if (tabNow === 'shopee') return;
    const tab = tabNow;
    const gone = load(K[tab]);
    const live = ready(tab);
    const cards = live.map((i) => `
<div class="ttb-card" id="c-${esc(i.id)}">
  <div class="ttb-title"><span>#${esc(i.order)}</span> ${esc(i.title)}</div>
  ${i.meta ? `<div class="ttb-meta">${esc(i.meta)}</div>` : ''}
  <video controls playsinline preload="metadata"${i.poster ? ` poster="${esc(i.poster)}"` : ''} src="${esc(i.video)}"></video>
  ${i.note ? `<div class="ttb-wait">${esc(i.note)}</div>` : ''}
  <div class="ttb-row">
    ${i.video ? `<a class="ttb-btn" href="${esc(i.video)}" download="${esc(i.id)}.mp4">⬇ โหลดคลิป</a>` : ''}
    ${i.video && i.caption ? `<button type="button" class="ttb-btn" data-ttb-copy="caption" data-id="${esc(i.id)}">คัดลอกแคปชัน</button>` : ''}
  </div>
  ${i.product ? `<div class="ttb-row"><button type="button" class="ttb-btn alt" data-ttb-copy="product" data-id="${esc(i.id)}">คัดลอกชื่อสินค้า</button></div>` : ''}
  ${i.cover ? `<div class="ttb-row"><a class="ttb-btn alt" href="${esc(i.cover)}" download="${esc(i.id)}-cover.jpg">⬇ โหลดปก</a></div>` : ''}
  <div class="ttb-foot"><a href="#${tab}/${esc(i.id)}">ลิงก์ตรงคลิปนี้</a></div>
  <button type="button" class="ttb-del" data-ttb-del="${esc(i.id)}">ลบ</button>
</div>`).join('');
    const empty = failed[tab]
      ? '<div class="ttb-foot">โหลดรายการไม่ได้ ลองรีเฟรชอีกครั้ง</div>'
      : '<div class="ttb-foot">ยังไม่มีคลิปรอลงในแถบนี้</div>';
    const head = tab === 'story'
      ? '<h2>TikTok เรื่องผี</h2><div class="ttb-sub">ทำตามลำดับ: โหลดคลิปและปก → คัดลอกแคปชัน → เปิดป้ายสร้างด้วย AI → ตั้ง "เฉพาะฉัน" → โพสต์</div>'
      : '<h2>TikTok ปักตะกร้า</h2><div class="ttb-sub">ทำตามลำดับ: โหลดคลิป → คัดลอกแคปชัน → ค้นชื่อสินค้าในแอปแล้วปักตะกร้า → โพสต์</div>';
    const held = tab !== 'story' ? '' : holds.slice().sort((a, b) => a.order - b.order).map((h) => `
<div class="ttb-card hold">
  <div class="ttb-badge">⛔ HOLD · ยังห้ามลง</div>
  <div class="ttb-title">${esc(h.title)}</div>
  <div class="ttb-why">${esc(h.reason)}</div>
</div>`).join('');
    panel.innerHTML = head
      + (cards || empty)
      + held
      + (gone.length ? `<div class="ttb-foot">ลบไปแล้ว ${gone.length} รายการ · <button type="button" data-ttb-restore="1">เอากลับมา</button></div>` : '');
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    const a = document.createElement('textarea');
    a.value = text; a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.appendChild(a); a.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    a.remove();
    return ok;
  }

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.ttbTab) {
      show(d.ttbTab);
      history.replaceState(null, '', d.ttbTab === 'shopee' ? location.pathname + location.search : '#' + d.ttbTab);
    } else if (d.ttbCopy) {
      const i = (data[tabNow] || []).find((x) => x.id === d.id);
      if (!i) return;
      const text = d.ttbCopy === 'caption' ? i.caption : (i.product || i.title);
      const label = b.textContent;
      const ok = await copy(text);
      b.textContent = ok ? 'คัดลอกแล้ว ✓' : 'คัดลอกไม่ได้';
      if (ok) b.classList.add('ok'); else prompt('กดค้างเพื่อคัดลอก', text);
      setTimeout(() => { b.textContent = label; b.classList.remove('ok'); }, 1600);
    } else if (d.ttbDel) {
      const i = (data[tabNow] || []).find((x) => x.id === d.ttbDel);
      if (i && confirm('ลบ "' + i.title + '" ออกจากรายการใช่ไหม?\n(ลงเสร็จแล้วค่อยลบ)')) { save(K[tabNow], [...load(K[tabNow]), i.id]); render(); }
    } else if (d.ttbRestore) {
      if (confirm('เอารายการที่ลบไปแล้วกลับมาทั้งหมดใช่ไหม?')) {
        save(K[tabNow], []); render();
      }
    }
  });

  show(route().tab);
  window.addEventListener('hashchange', () => { wanted = route().id; show(route().tab); jump(); });
  [['tiktok', 'tiktok_basket.json'], ['story', 'tiktok_story.json']].forEach(([tab, file]) => {
    fetch(file + '?v=' + Date.now())
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((d) => { data[tab] = d.items || []; if (tab === 'story') holds = d.holds || []; render(); if (tab === tabNow) jump(); })
      .catch(() => { failed[tab] = true; render(); });
  });
})();

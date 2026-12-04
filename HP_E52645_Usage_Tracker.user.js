// ==UserScript==
// @name         HP E52645 - Print & Copy Usage Tracker
// @namespace    hp-e52645-usage-tracker
// @version      3.2
// @description  Track HP E52645 print/copy counters, history, deltas and configurable printer IP.
// @match        http://169.254.44.226/hp/device/InternalPages/Index*
// @match        https://169.254.44.226/hp/device/InternalPages/Index*
// @include      /^https?:\/\/[^/]+\/hp\/device\/InternalPages\/Index\?id=UsagePage(?:&.*)?$/
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  const PRINTER_SERIAL = 'MXBC17FH7F';
  const PAGE_PATH = '/hp/device/InternalPages/Index?id=UsagePage';
  const STORAGE_KEY = `hpE52645_tracker_v3_${PRINTER_SERIAL}`;
  const LEGACY_KEYS = [`hpE52645_tracker_v3_${location.origin}`];
  const HOUR = 60 * 60 * 1000;
  const MAX_HISTORY = 10000;

  const IDS = {
    print: 'UsagePage.ImpressionsByMediaSizeTable.Print.TotalTotal',
    copy: 'UsagePage.ImpressionsByMediaSizeTable.Copy.TotalTotal'
  };

  const toNumber = (raw) => {
    if (raw == null) return null;
    const normalized = String(raw)
      .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/[٬،,]/g, '')
      .replace(/[^\d-]/g, '');
    if (!normalized || normalized === '-') return null;
    const n = Number(normalized);
    return Number.isFinite(n) ? n : null;
  };

  const readCounter = (id) => {
    const el = document.getElementById(id);
    if (!el) return null;
    return toNumber(('value' in el && el.value) ? el.value : el.textContent);
  };

  const readCounters = () => ({
    print: readCounter(IDS.print),
    copy: readCounter(IDS.copy)
  });

  const loadData = () => {
    try {
      let raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        for (const key of LEGACY_KEYS) {
          raw = localStorage.getItem(key);
          if (raw) break;
        }
      }
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        history: Array.isArray(parsed.history) ? parsed.history : [],
        lastAuto: Number(parsed.lastAuto) || Date.now(),
        printerIP: parsed.printerIP || location.hostname
      };
    } catch (_) {
      return { history: [], lastAuto: Date.now(), printerIP: location.hostname };
    }
  };

  let data = loadData();
  data.printerIP = location.hostname; // Current page host is the active IP for this printer.
  const saveData = () => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
    catch (e) { console.error('[HP Usage Tracker] Save failed:', e); }
  };
  saveData();

  const fmt = n => n == null ? '—' : Number(n).toLocaleString('fa-IR');
  const dateFmt = t => new Date(t).toLocaleString('fa-IR');

  const style = document.createElement('style');
  style.textContent = `
    #hpUsageTracker{position:fixed;z-index:999999;top:18px;right:18px;width:min(700px,calc(300vw - 50px));
      max-height:85vh;overflow:auto;background:#f7fbff;color:#152b45;border:2px solid #174a78;
      border-radius:12px;box-shadow:0 8px 28px #0004;font:25px Tahoma,Arial,sans-serif;direction:rtl}
    #hpUsageTracker *{box-sizing:border-box}
    #hpUsageTracker .head{background:#174a78;color:white;padding:10px 12px;font-weight:bold;display:flex;justify-content:space-between}
    #hpUsageTracker .body{padding:12px}
    #hpUsageTracker .cards{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    #hpUsageTracker .metric{background:white;border:1px solid #c9d9e8;border-radius:8px;padding:10px;text-align:center}
    #hpUsageTracker .metric b{display:block;font-size:22px;margin-top:5px;color:#174a78}
    #hpUsageTracker .summary{margin:10px 0;padding:9px;background:#e8f2fb;border-radius:7px;line-height:1.9}
    #hpUsageTracker button{border:0;border-radius:6px;padding:8px 10px;margin:3px;cursor:pointer;background:#174a78;color:white;font:inherit}
    #hpUsageTracker button.secondary{background:#55718b}
    #hpUsageTracker input{width:100%;padding:8px;border:1px solid #9bb2c8;border-radius:6px;direction:ltr;font:13px Arial}
    #hpUsageTracker .actions{display:flex;flex-wrap:wrap;margin:7px -3px}
    #hpUsageTracker table{width:100%;border-collapse:collapse;font-size:20px;background:white}
    #hpUsageTracker th,#hpUsageTracker td{padding:6px 4px;border-bottom:1px solid #dbe5ed;text-align:center;white-space:nowrap}
    #hpUsageTracker th{background:#e8f2fb}
    #hpUsageTracker .muted{color:#60758a;font-size:20px;line-height:1.8}
    #hpUsageTracker .history{max-height:220px;overflow:auto;margin-top:8px}
    #hpUsageTracker .close{background:transparent;color:white;font-size:18px;padding:0 5px}
  `;
  document.head.appendChild(style);

  const panel = document.createElement('section');
  panel.id = 'hpUsageTracker';
  panel.innerHTML = `
    <div class="head"><span>آمار پرینت و کپی HP E52645</span><button class="close" id="hpClose">×</button></div>
    <div class="body">
      <div class="cards">
        <div class="metric">مجموع پرینت<b id="hpPrint">—</b></div>
        <div class="metric">مجموع کپی<b id="hpCopy">—</b></div>
      </div>
      <div class="summary" id="hpSummary">در حال خواندن شمارنده‌ها...</div>
      <div><b>آدرس فعلی پرینتر</b><div class="muted" id="hpCurrentIP"></div></div>
      <div style="margin-top:8px"><label for="hpIP"><b>تغییر دستی IP پرینتر</b></label>
        <input id="hpIP" placeholder="مثلاً 169.254.44.226" autocomplete="off">
        <button id="hpGo">رفتن به آدرس جدید</button>
      </div>
      <div class="muted">با باز شدن همین صفحه از IP جدید، آدرس فعال خودکار ثبت می‌شود. مرورگر اجازه اسکن خودکار شبکه و پیدا کردن IP ناشناخته را نمی‌دهد.</div>
      <div class="actions">
        <button id="hpUpdate">به‌روزرسانی</button>
        <button id="hpRegister">ثبت نمونه</button>
        <button id="hpRefresh" class="secondary">بارگذاری مجدد صفحه</button>
        <button id="hpCSV" class="secondary">خروجی CSV</button>
      </div>
      <b>تاریخچه ثبت‌ها</b>
      <div class="history"><table>
        <thead><tr><th>زمان</th><th>نوع</th><th>پرینت کل</th><th>اختلاف پرینت</th><th>کپی کل</th><th>اختلاف کپی</th></tr></thead>
        <tbody id="hpRows"></tbody>
      </table></div>
      <div class="muted">ثبت خودکار هر ساعت فقط زمانی انجام می‌شود که صفحه Usage باز باشد. «به‌روزرسانی» تاریخچه را ثبت نمی‌کند.</div>
    </div>`;
  document.body.appendChild(panel);

  const $ = id => panel.querySelector(`#${id}`);
  $('hpCurrentIP').textContent = location.hostname;
  $('hpIP').value = location.hostname;

  function render() {
    const now = readCounters();
    $('hpPrint').textContent = fmt(now.print);
    $('hpCopy').textContent = fmt(now.copy);
    const last = data.history[data.history.length - 1];
    $('hpSummary').textContent = last
      ? `اختلاف از آخرین ثبت: پرینت ${fmt(now.print != null && last.print != null ? now.print-last.print : null)} | کپی ${fmt(now.copy != null && last.copy != null ? now.copy-last.copy : null)}`
      : 'هنوز نمونه‌ای در تاریخچه ثبت نشده است.';
    const rows = data.history.slice().reverse().map((r, revIndex, arr) => {
      const originalIndex = data.history.length - 1 - revIndex;
      const prev = originalIndex > 0 ? data.history[originalIndex - 1] : null;
      const dp = prev && r.print != null && prev.print != null ? r.print - prev.print : null;
      const dc = prev && r.copy != null && prev.copy != null ? r.copy - prev.copy : null;
      return `<tr><td>${dateFmt(r.time)}</td><td>${r.type === 'auto' ? 'خودکار' : 'دستی'}</td><td>${fmt(r.print)}</td><td>${prev ? fmt(dp) : 'اولین ثبت'}</td><td>${fmt(r.copy)}</td><td>${prev ? fmt(dc) : 'اولین ثبت'}</td></tr>`;
    }).join('');
    $('hpRows').innerHTML = rows || '<tr><td colspan="6">تاریخچه خالی است</td></tr>';
  }

  function takeSnapshot(type) {
    const counters = readCounters();
    if (counters.print == null || counters.copy == null) {
      alert('شمارنده چاپ یا کپی پیدا نشد. مطمئن شو صفحه Usage کامل بارگذاری شده است.');
      return false;
    }
    data.history.push({ time: Date.now(), print: counters.print, copy: counters.copy, type });
    if (data.history.length > MAX_HISTORY) data.history = data.history.slice(-MAX_HISTORY);
    saveData();
    render();
    return true;
  }

  $('hpUpdate').addEventListener('click', render);
  $('hpRegister').addEventListener('click', () => {
    if (takeSnapshot('manual')) alert('نمونه در تاریخچه ثبت شد.');
  });
  $('hpRefresh').addEventListener('click', () => location.reload());
  $('hpClose').addEventListener('click', () => panel.remove());
  $('hpGo').addEventListener('click', () => {
    let ip = $('hpIP').value.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
    if (!/^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/.test(ip)) {
      alert('لطفاً یک آدرس IPv4 معتبر وارد کن.');
      return;
    }
    location.href = `${location.protocol}//${ip}${PAGE_PATH}`;
  });
  $('hpCSV').addEventListener('click', () => {
    const lines = [['Date','Type','Print Total','Print Difference','Copy Total','Copy Difference','Printer IP']];
    data.history.forEach((r, i) => {
      const p = data.history[i - 1];
      lines.push([
        new Date(r.time).toISOString(), r.type,
        r.print ?? '', p && r.print != null && p.print != null ? r.print-p.print : '',
        r.copy ?? '', p && r.copy != null && p.copy != null ? r.copy-p.copy : '',
        data.printerIP
      ]);
    });
    const csv = '\uFEFF' + lines.map(row => row.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'HP_E52645_Usage_History.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  render();

  // Automatic hourly sample while the Usage page remains open.
  setInterval(() => {
    if (Date.now() - data.lastAuto >= HOUR) {
      const counters = readCounters();
      if (counters.print != null && counters.copy != null) {
        data.history.push({ time: Date.now(), print: counters.print, copy: counters.copy, type: 'auto' });
        if (data.history.length > MAX_HISTORY) data.history = data.history.slice(-MAX_HISTORY);
        data.lastAuto = Date.now();
        saveData();
        render();
      }
    }
  }, 30000);
})();

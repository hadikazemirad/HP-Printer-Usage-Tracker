// ==UserScript==
// @name         HP E52645 - Print & Copy Usage Tracker
// @namespace    https://github.com/hadikazemirad/HP-Printer-Usage-Tracker
// @version      3.3.0
// @description  Track print/copy counters and history for HP LaserJet Flow MFP E52645.
// @author       hadikazemirad
// @homepageURL  https://github.com/hadikazemirad/HP-Printer-Usage-Tracker
// @supportURL   https://github.com/hadikazemirad/HP-Printer-Usage-Tracker/issues
// @match        http://*/hp/device/InternalPages/Index*
// @match        https://*/hp/device/InternalPages/Index*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @run-at       document-idle
// ==/UserScript==

(async () => {
  'use strict';

  // Only run on HP's UsagePage, regardless of the printer's current IP address.
  const url = new URL(location.href);
  if (url.pathname !== '/hp/device/InternalPages/Index' ||
      url.searchParams.get('id') !== 'UsagePage') return;

  const DEVICE_ID = 'MXBC17FH7F'; // HP E52645 serial number supplied for this installation.
  const STORAGE_KEY = `hpE52645_tracker_${DEVICE_ID}_v3`;
  const LEGACY_STORAGE_KEY = `hpE52645_tracker_v3_${location.origin}`;
  const PAGE_PATH = '/hp/device/InternalPages/Index?id=UsagePage';
  const HOUR = 60 * 60 * 1000;
  const MAX_HISTORY = 10000;

  const COUNTER_IDS = {
    print: 'UsagePage.ImpressionsByMediaSizeTable.Print.TotalTotal',
    copy: 'UsagePage.ImpressionsByMediaSizeTable.Copy.TotalTotal'
  };

  const getStored = async (key, fallback) => {
    try {
      const value = await Promise.resolve(GM_getValue(key, fallback));
      return value == null ? fallback : value;
    } catch (error) {
      console.error('[HP Usage Tracker] GM_getValue failed:', error);
      return fallback;
    }
  };

  const setStored = async (key, value) => {
    try {
      await Promise.resolve(GM_setValue(key, value));
      return true;
    } catch (error) {
      console.error('[HP Usage Tracker] GM_setValue failed:', error);
      return false;
    }
  };

  const normalizeDigits = value => String(value)
    .replace(/[۰-۹]/g, digit => '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))
    .replace(/[٠-٩]/g, digit => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit));

  const parseCounter = value => {
    if (value == null) return null;
    const normalized = normalizeDigits(value)
      .replace(/[٬،,]/g, '')
      .replace(/[^\d-]/g, '');
    if (!normalized || normalized === '-') return null;
    const number = Number(normalized);
    return Number.isSafeInteger(number) && number >= 0 ? number : null;
  };

  const readCounter = id => {
    const element = document.getElementById(id);
    if (!element) return null;
    const raw = ('value' in element && element.value !== '')
      ? element.value
      : element.textContent;
    return parseCounter(raw);
  };

  const readCounters = () => ({
    print: readCounter(COUNTER_IDS.print),
    copy: readCounter(COUNTER_IDS.copy)
  });

  const defaultData = () => ({
    history: [],
    lastAuto: Date.now(),
    printerIP: location.hostname
  });

  let data = await getStored(STORAGE_KEY, null);

  // One-time migration from the v3.0/v3.1/v3.2 origin-specific localStorage key.
  // GM storage is shared across the script's matched printer IPs, unlike localStorage.
  if (!data) {
    try {
      const oldRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (oldRaw) {
        const oldData = JSON.parse(oldRaw);
        if (oldData && Array.isArray(oldData.history)) {
          data = {
            history: oldData.history,
            lastAuto: Number(oldData.lastAuto) || Date.now(),
            printerIP: location.hostname
          };
        }
      }
    } catch (error) {
      console.warn('[HP Usage Tracker] Legacy history migration failed:', error);
    }
  }

  if (!data || !Array.isArray(data.history)) data = defaultData();
  data.history = data.history
    .filter(row => row && Number.isFinite(Number(row.time)))
    .slice(-MAX_HISTORY);
  data.lastAuto = Number(data.lastAuto) || Date.now();
  data.printerIP = location.hostname;

  const persist = () => setStored(STORAGE_KEY, data);

  const fmt = value => value == null ? '—' : Number(value).toLocaleString('fa-IR');
  const formatDate = timestamp => new Date(timestamp).toLocaleString('fa-IR');

  const style = document.createElement('style');
  style.textContent = `
    #hpUsageTracker{position:fixed;z-index:999999;top:18px;right:18px;width:min(460px,calc(100vw - 36px));
      max-height:88vh;overflow:auto;background:#f7fbff;color:#152b45;border:2px solid #174a78;
      border-radius:12px;box-shadow:0 8px 28px #0004;font:13px Tahoma,Arial,sans-serif;direction:rtl}
    #hpUsageTracker *{box-sizing:border-box}
    #hpUsageTracker .head{background:#174a78;color:white;padding:10px 12px;font-weight:bold;display:flex;justify-content:space-between;align-items:center}
    #hpUsageTracker .body{padding:12px}
    #hpUsageTracker .cards{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    #hpUsageTracker .metric{background:white;border:1px solid #c9d9e8;border-radius:8px;padding:10px;text-align:center}
    #hpUsageTracker .metric b{display:block;font-size:21px;margin-top:5px;color:#174a78}
    #hpUsageTracker .summary{margin:10px 0;padding:9px;background:#e8f2fb;border-radius:7px;line-height:1.9}
    #hpUsageTracker button{border:0;border-radius:6px;padding:8px 10px;margin:3px;cursor:pointer;background:#174a78;color:white;font:inherit}
    #hpUsageTracker button.secondary{background:#55718b}
    #hpUsageTracker input{width:100%;padding:8px;border:1px solid #9bb2c8;border-radius:6px;direction:ltr;font:13px Arial}
    #hpUsageTracker .actions{display:flex;flex-wrap:wrap;margin:7px -3px}
    #hpUsageTracker table{width:100%;border-collapse:collapse;font-size:11px;background:white}
    #hpUsageTracker th,#hpUsageTracker td{padding:6px 4px;border-bottom:1px solid #dbe5ed;text-align:center;white-space:nowrap}
    #hpUsageTracker th{background:#e8f2fb}
    #hpUsageTracker .muted{color:#60758a;font-size:11px;line-height:1.8}
    #hpUsageTracker .history{max-height:240px;overflow:auto;margin-top:8px}
    #hpUsageTracker .close{background:transparent;color:white;font-size:18px;padding:0 5px}
  `;
  document.head.appendChild(style);

  const panel = document.createElement('section');
  panel.id = 'hpUsageTracker';
  panel.innerHTML = `
    <div class="head"><span>آمار چاپ و کپی HP E52645</span><button class="close" id="hpClose" title="بستن">×</button></div>
    <div class="body">
      <div class="cards">
        <div class="metric">مجموع چاپ<b id="hpPrint">—</b></div>
        <div class="metric">مجموع کپی<b id="hpCopy">—</b></div>
      </div>
      <div class="summary" id="hpSummary">در حال خواندن شمارنده‌ها...</div>
      <div><b>IP صفحه فعلی:</b> <span id="hpCurrentIP"></span></div>
      <div style="margin-top:8px">
        <label for="hpIP"><b>تغییر دستی IP پرینتر</b></label>
        <input id="hpIP" placeholder="مثلاً 169.254.44.226" autocomplete="off">
        <button id="hpGo">باز کردن صفحه Usage در IP جدید</button>
      </div>
      <div class="muted">با باز شدن صفحه Usage از IP جدید، IP فعلی خودکار ثبت می‌شود. مرورگر اجازه اسکن آزاد شبکه و یافتن IP ناشناخته را به این اسکریپت نمی‌دهد.</div>
      <div class="actions">
        <button id="hpUpdate">به‌روزرسانی شمارنده‌ها</button>
        <button id="hpRegister">ثبت نمونه</button>
        <button id="hpRefresh" class="secondary">بارگذاری مجدد</button>
        <button id="hpCSV" class="secondary">خروجی CSV</button>
      </div>
      <b>تاریخچه ثبت‌ها</b>
      <div class="history"><table>
        <thead><tr><th>زمان</th><th>نوع</th><th>چاپ کل</th><th>اختلاف چاپ</th><th>کپی کل</th><th>اختلاف کپی</th></tr></thead>
        <tbody id="hpRows"></tbody>
      </table></div>
      <div class="muted">ثبت خودکار هر ساعت انجام می‌شود، به شرط باز بودن این صفحه و در دسترس بودن شمارنده‌ها. «به‌روزرسانی» فقط اعداد را دوباره می‌خواند و تاریخچه ثبت نمی‌کند.</div>
    </div>`;
  document.body.appendChild(panel);

  const byId = id => panel.querySelector(`#${id}`);
  byId('hpCurrentIP').textContent = location.hostname;
  byId('hpIP').value = location.hostname;

  const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  function render() {
    const current = readCounters();
    byId('hpPrint').textContent = fmt(current.print);
    byId('hpCopy').textContent = fmt(current.copy);

    const last = data.history[data.history.length - 1];
    const deltaPrint = last && current.print != null && last.print != null
      ? current.print - last.print : null;
    const deltaCopy = last && current.copy != null && last.copy != null
      ? current.copy - last.copy : null;

    byId('hpSummary').textContent = last
      ? `اختلاف از آخرین ثبت: چاپ ${fmt(deltaPrint)} | کپی ${fmt(deltaCopy)}`
      : 'هنوز نمونه‌ای در تاریخچه ثبت نشده است.';

    const rows = data.history.map((row, index) => {
      const previous = index > 0 ? data.history[index - 1] : null;
      const printDelta = previous && row.print != null && previous.print != null
        ? row.print - previous.print : null;
      const copyDelta = previous && row.copy != null && previous.copy != null
        ? row.copy - previous.copy : null;
      return `<tr>
        <td>${escapeHTML(formatDate(row.time))}</td>
        <td>${row.type === 'auto' ? 'خودکار' : 'دستی'}</td>
        <td>${fmt(row.print)}</td>
        <td>${previous ? fmt(printDelta) : 'اولین ثبت'}</td>
        <td>${fmt(row.copy)}</td>
        <td>${previous ? fmt(copyDelta) : 'اولین ثبت'}</td>
      </tr>`;
    }).reverse().join('');

    byId('hpRows').innerHTML = rows || '<tr><td colspan="6">تاریخچه خالی است</td></tr>';
  }

  async function takeSnapshot(type, showAlert = false) {
    const counters = readCounters();
    if (counters.print == null || counters.copy == null) {
      if (showAlert) alert('شمارنده چاپ یا کپی پیدا نشد. صفحه Usage را کامل بارگذاری کن.');
      return false;
    }

    data.history.push({
      time: Date.now(),
      print: counters.print,
      copy: counters.copy,
      type,
      ip: location.hostname
    });
    if (data.history.length > MAX_HISTORY) data.history = data.history.slice(-MAX_HISTORY);

    const saved = await persist();
    render();
    if (showAlert) {
      alert(saved ? 'نمونه در تاریخچه ثبت شد.' : 'ذخیره‌سازی ناموفق بود؛ تنظیمات اسکریپت را بررسی کن.');
    }
    return saved;
  }

  byId('hpUpdate').addEventListener('click', render);
  byId('hpRegister').addEventListener('click', () => takeSnapshot('manual', true));
  byId('hpRefresh').addEventListener('click', () => location.reload());
  byId('hpClose').addEventListener('click', () => panel.remove());

  byId('hpGo').addEventListener('click', () => {
    const ip = byId('hpIP').value.trim();
    const validIPv4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/.test(ip);
    if (!validIPv4) {
      alert('لطفاً یک آدرس IPv4 معتبر وارد کن.');
      return;
    }
    location.href = `${location.protocol}//${ip}${PAGE_PATH}`;
  });

  byId('hpCSV').addEventListener('click', () => {
    const rows = [[
      'Date', 'Type', 'Print Total', 'Print Difference',
      'Copy Total', 'Copy Difference', 'IP'
    ]];

    data.history.forEach((row, index) => {
      const previous = index > 0 ? data.history[index - 1] : null;
      rows.push([
        new Date(row.time).toISOString(),
        row.type,
        row.print ?? '',
        previous && row.print != null && previous.print != null ? row.print - previous.print : '',
        row.copy ?? '',
        previous && row.copy != null && previous.copy != null ? row.copy - previous.copy : '',
        row.ip || data.printerIP
      ]);
    });

    const csv = '\uFEFF' + rows.map(row =>
      row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')
    ).join('\r\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const objectURL = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectURL;
    anchor.download = 'HP_E52645_Usage_History.csv';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(objectURL), 1000);
  });

  // Add a menu command for reopening the panel if it is closed.
  try {
    GM_registerMenuCommand('نمایش پنل آمار HP E52645', () => {
      if (!document.getElementById('hpUsageTracker')) document.body.appendChild(panel);
    });
  } catch (_) {
    // Optional API; the panel remains available if menu registration is unsupported.
  }

  await persist();
  render();

  // Auto snapshot once per hour while this Usage page is open.
  setInterval(async () => {
    if (Date.now() - data.lastAuto < HOUR) return;
    const counters = readCounters();
    if (counters.print == null || counters.copy == null) return;

    data.history.push({
      time: Date.now(),
      print: counters.print,
      copy: counters.copy,
      type: 'auto',
      ip: location.hostname
    });
    if (data.history.length > MAX_HISTORY) data.history = data.history.slice(-MAX_HISTORY);
    data.lastAuto = Date.now();
    await persist();
    render();
  }, 30000);
})();

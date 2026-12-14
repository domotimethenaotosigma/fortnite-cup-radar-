const menuToggle = document.getElementById('menuToggle');
const nav = document.getElementById('mainNav');
menuToggle?.addEventListener('click', () => nav.classList.toggle('open'));
nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => nav.classList.remove('open')));

const addLink = (rel, href, type) => {
  const link = document.createElement('link');
  link.rel = rel;
  link.href = href;
  if (type) link.type = type;
  document.head.appendChild(link);
};
addLink('manifest', '/manifest.webmanifest');
addLink('icon', '/icon.svg', 'image/svg+xml');

const cupsSection = document.querySelector('#cups');
const emptyState = cupsSection?.querySelector('.empty-state');
const dataNote = cupsSection?.querySelector('.data-note');
const cupFilter = document.getElementById('cupFilter');

const feedStatus = document.createElement('div');
feedStatus.className = 'cup-feed-status';
feedStatus.innerHTML = '<span id="cupFeedMessage">Checking Epic’s official schedule…</span><span id="cupUpdatedAt"></span>';
const cupGrid = document.createElement('div');
cupGrid.className = 'cup-grid';
cupGrid.id = 'cupGrid';
emptyState?.insertAdjacentElement('afterend', feedStatus);
feedStatus.insertAdjacentElement('afterend', cupGrid);

if (cupFilter) {
  cupFilter.innerHTML = '<option value="all">All verified cups</option><option value="upcoming">Upcoming cups</option>';
}

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));

function formatDate(dateString) {
  const date = new Date(`${dateString}T12:00:00`);
  if (Number.isNaN(date.getTime())) return dateString;
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

let cupEvents = [];

function renderCups() {
  const filtered = cupFilter?.value === 'upcoming' ? cupEvents : cupEvents;
  cupGrid.innerHTML = filtered.map(event => {
    const safeUrl = /^https:\/\/www\.fortnite\.com\/competitive\/events\//.test(event.sourceUrl || event.url) ? (event.sourceUrl || event.url) : 'https://www.fortnite.com/competitive';
    const safeImage = /^https:\/\/cdn2\.unrealengine\.com\//.test(event.image || '') ? event.image : '';
    return `
      <article class="cup-card">
        ${safeImage ? `<img src="${safeImage}" alt="" loading="lazy">` : '<div class="cup-image-fallback">FR</div>'}
        <div>
          <div class="cup-verified">✓ OFFICIALLY VERIFIED</div>
          <h3>${escapeHtml(event.title)}</h3>
          <p>${escapeHtml(formatDate(event.date))}</p>
          <p>${escapeHtml(event.time || 'Open Epic for session times')} · Epic schedule time</p>
          <p class="cup-region">Region: ${escapeHtml(event.region || 'See official event')}</p>
          <a class="cup-link" href="${safeUrl}" target="_blank" rel="noopener">Official event details ↗</a>
        </div>
      </article>`;
  }).join('');

  if (emptyState) emptyState.hidden = cupEvents.length > 0;
  const message = document.getElementById('cupFeedMessage');
  if (message) {
    message.textContent = cupEvents.length
      ? `${cupEvents.length} verified cup listing${cupEvents.length === 1 ? '' : 's'} found.`
      : 'No upcoming cosmetic cups are currently verified.';
  }
}

async function loadCupFeed() {
  const message = document.getElementById('cupFeedMessage');
  try {
    const response = await fetch('/cups.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`Feed request failed (${response.status})`);
    const feed = await response.json();
    cupEvents = Array.isArray(feed.events) ? feed.events : [];
    const updated = document.getElementById('cupUpdatedAt');
    if (updated && feed.updatedAt) {
      updated.textContent = `Last checked: ${new Date(feed.updatedAt).toLocaleString()}`;
    }
    if (dataNote) {
      dataNote.innerHTML = '<span>ⓘ</span> Verified only when an event appears on Epic’s official schedule and its official details mention cosmetic rewards. Dates and rules can change; check Epic’s event page.';
    }
    renderCups();
  } catch (error) {
    if (message) message.textContent = 'Could not load the cup feed. Try refreshing the page.';
    console.error(error);
  }
}

cupFilter?.addEventListener('change', renderCups);
loadCupFeed();

// OneSignal web push is optional until the site's OneSignal App ID and GitHub secrets are configured.
const notifyButton = document.getElementById('notifyButton');
const notifyStatus = document.getElementById('notifyStatus');
const finePrint = document.querySelector('.fine-print');
let oneSignal = null;

if (finePrint) {
  finePrint.textContent = 'Push alerts will be sent when a new officially verified cosmetic cup is detected. On iPhone/iPad, add this website to your Home Screen and open it from the new icon before enabling notifications.';
}

async function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

async function setupPush() {
  try {
    await loadScript('/config.js');
  } catch {
    if (notifyStatus) notifyStatus.textContent = 'Push setup file is missing.';
    if (notifyButton) notifyButton.disabled = true;
    return;
  }

  const appId = window.FCR_ONESIGNAL_APP_ID;
  if (!appId) {
    if (notifyStatus) notifyStatus.textContent = 'Push setup is waiting for the OneSignal App ID.';
    if (notifyButton) {
      notifyButton.disabled = true;
      notifyButton.textContent = 'Push setup pending';
    }
    return;
  }

  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.OneSignalDeferred.push(async function (OneSignal) {
    await OneSignal.init({
      appId,
      serviceWorkerPath: '/OneSignalSDKWorker.js',
      serviceWorkerParam: { scope: '/' }
    });
    oneSignal = OneSignal;
    if (notifyStatus) notifyStatus.textContent = 'Push is ready. Enable alerts on this device.';
    if (notifyButton) {
      notifyButton.disabled = false;
      notifyButton.textContent = 'Enable notifications';
    }
  });

  await loadScript('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js');
}

notifyButton?.addEventListener('click', async () => {
  if (!oneSignal) return;
  notifyButton.disabled = true;
  try {
    await oneSignal.Notifications.requestPermission();
    const permission = oneSignal.Notifications.permissionNative;
    if (notifyStatus) {
      notifyStatus.textContent = permission === 'granted'
        ? 'Notifications are enabled on this device.'
        : permission === 'denied'
          ? 'Notifications are blocked in this browser’s settings.'
          : 'No notification permission was granted.';
    }
    notifyButton.textContent = permission === 'granted' ? 'Notifications enabled' : 'Enable notifications';
    notifyButton.disabled = permission === 'granted' || permission === 'denied';
  } catch (error) {
    if (notifyStatus) notifyStatus.textContent = 'Could not enable notifications. Check browser permissions and try again.';
    notifyButton.disabled = false;
    console.error(error);
  }
});

setupPush();

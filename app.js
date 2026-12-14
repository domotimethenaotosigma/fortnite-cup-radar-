const menuToggle = document.getElementById('menuToggle');
const nav = document.getElementById('mainNav');
menuToggle.addEventListener('click', () => nav.classList.toggle('open'));
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => nav.classList.remove('open')));

const notifyButton = document.getElementById('notifyButton');
const notifyStatus = document.getElementById('notifyStatus');
function refreshNotificationUI() {
  if (!('Notification' in window)) {
    notifyStatus.textContent = 'This browser does not support notifications.';
    notifyButton.disabled = true;
    notifyButton.textContent = 'Not supported';
    return;
  }
  const enabled = localStorage.getItem('fcr-notifications') === 'on' && Notification.permission === 'granted';
  notifyStatus.textContent = enabled ? 'Notifications are enabled on this device.' : Notification.permission === 'denied' ? 'Notifications are blocked in browser settings.' : 'Notifications are currently off.';
  notifyButton.textContent = enabled ? 'Notifications enabled' : 'Enable notifications';
  notifyButton.disabled = enabled || Notification.permission === 'denied';
}
notifyButton.addEventListener('click', async () => {
  if (!('Notification' in window)) return;
  const permission = await Notification.requestPermission();
  if (permission === 'granted') {
    localStorage.setItem('fcr-notifications', 'on');
    new Notification('Fortnite Cup Radar', { body: 'Notifications are enabled on this device. We’ll use this for cup reminders when verified event data is connected.' });
  } else {
    localStorage.removeItem('fcr-notifications');
  }
  refreshNotificationUI();
});
refreshNotificationUI();

// Event data is intentionally empty until dates and rules can be verified from official sources.
// Future event objects should include: id, skin, startUtc, region, eligibility, scoring, rules, rewards, sourceUrl.

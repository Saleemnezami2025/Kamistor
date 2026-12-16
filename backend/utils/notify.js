// Notifications for tailors, sellers and admins: saved in the database (the bell in each portal)
// and pushed to every phone/computer the person has turned notifications on for.
// Push uses the free Web Push standard with VAPID keys from backend/.env.
const webpush = require('web-push');
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');

const pushReady = Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
if (pushReady) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:support@kamistor.com',
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
}

async function pushTo(userId, payload) {
  if (!pushReady) return;
  const [subs] = await pool.query('SELECT * FROM push_subscriptions WHERE user_id = ?', [userId]);
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload),
        { TTL: 60 * 60 * 24 }
      );
    } catch (error) {
      // The browser unsubscribed or the app was removed: forget this device
      if (error.statusCode === 404 || error.statusCode === 410) {
        await pool.query('DELETE FROM push_subscriptions WHERE id = ?', [s.id]);
      } else {
        console.error('[push] send failed', error.statusCode || error.message);
      }
    }
  }));
}

// notify(userId or [userIds], { title, body, url })
async function notify(userIds, { title, body, url }) {
  const ids = [...new Set([].concat(userIds).filter(Boolean))];
  for (const userId of ids) {
    try {
      const id = uuidv4();
      await pool.query(
        'INSERT INTO notifications (id, user_id, title, body, url) VALUES (?, ?, ?, ?, ?)',
        [id, userId, String(title).slice(0, 255), body || null, url || null]
      );
      await pushTo(userId, { id, title, body, url });
    } catch (error) {
      // A notification problem must never break the action that triggered it
      console.error('[notify] failed', error.message);
    }
  }
}

async function notifyAdmins(message) {
  try {
    const [admins] = await pool.query("SELECT id FROM users WHERE role = 'admin' AND is_active = TRUE");
    await notify(admins.map(a => a.id), { url: '/Admin', ...message });
  } catch (error) {
    console.error('[notify] admins failed', error.message);
  }
}

module.exports = { notify, notifyAdmins, pushReady };

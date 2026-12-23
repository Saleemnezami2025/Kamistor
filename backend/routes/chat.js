// Live chat on the website.
// Shoppers: start a chat, talk to the sales assistant (utils/salesAgent.js — rules, no AI), ask for a person.
// Their browser holds a private key for the chat; we store only its hash.
// Team: answers from Admin -> Live chat. Both sides check for new messages every few seconds.
const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const admin = require('../middleware/admin');
const { parseJson } = require('../utils/json');
const { notifyAdmins } = require('../utils/notify');
const agent = require('../utils/salesAgent');

const MAX_LEN = 1000;
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const cleanLang = (l) => (agent.LANGS.includes(l) ? l : 'en');
const text = (v, max) => String(v ?? '').replace(/\s+\n/g, '\n').trim().slice(0, max);

const viewer = (req) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return null;
  try { return jwt.verify(token, process.env.JWT_SECRET); } catch { return null; }
};

const asMessage = (m) => ({
  id: Number(m.id),
  sender: m.sender,
  body: m.body,
  cards: parseJson(m.cards, null),
  actions: parseJson(m.actions, null),
  created_date: m.created_date
});

async function addMessage(conversationId, sender, { body, cards, actions } = {}) {
  const [rows] = await pool.query(
    `INSERT INTO chat_messages (conversation_id, sender, body, cards, actions) VALUES (?, ?, ?, ?, ?) RETURNING *`,
    [conversationId, sender, body || null, cards ? JSON.stringify(cards) : null, actions ? JSON.stringify(actions) : null]
  );
  const unread = sender === 'customer' ? 'unread_admin = unread_admin + 1' : sender === 'admin' ? 'unread_customer = unread_customer + 1' : null;
  await pool.query(`UPDATE chat_conversations SET last_message_at = NOW(), updated_date = NOW()${unread ? `, ${unread}` : ''} WHERE id = ?`, [conversationId]);
  return asMessage(rows.rows ? rows.rows[0] : rows[0]);
}

// The shopper's own chat, checked against the private key
async function ownChat(req, res) {
  const key = req.header('X-Chat-Key') || '';
  const [rows] = await pool.query('SELECT * FROM chat_conversations WHERE id = ?', [req.params.id]);
  const chat = rows[0];
  if (!chat || !key || sha(key) !== chat.key_hash) {
    res.status(404).json({ error: 'Chat not found' });
    return null;
  }
  return chat;
}

const paymentsOn = () => { try { return require('./payments').paymentsEnabled(); } catch { return false; } };

// ---------- shoppers ----------

// Start a chat: returns its id, the private key (kept by the browser) and the assistant's greeting
router.post('/start', async (req, res) => {
  try {
    const lang = cleanLang(req.body?.language);
    const user = viewer(req);
    const id = uuidv4();
    const key = crypto.randomBytes(24).toString('base64url');
    await pool.query(
      'INSERT INTO chat_conversations (id, key_hash, user_id, name, email, language, page) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, sha(key), user?.id || null, text(req.body?.name, 120) || null, user?.email || null, lang, text(req.body?.page, 255) || null]
    );
    const hello = await addMessage(id, 'bot', agent.greeting(lang));
    res.json({ id, key, status: 'bot', language: lang, messages: [hello] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// New messages since the last one the shopper has (and whether a person has joined)
router.get('/:id/messages', async (req, res) => {
  try {
    const chat = await ownChat(req, res);
    if (!chat) return;
    const after = Number(req.query.after) || 0;
    const [rows] = await pool.query('SELECT * FROM chat_messages WHERE conversation_id = ? AND id > ? ORDER BY id LIMIT 200', [chat.id, after]);
    if (chat.unread_customer) await pool.query('UPDATE chat_conversations SET unread_customer = 0 WHERE id = ?', [chat.id]);
    res.json({ status: chat.status, language: chat.language, messages: rows.map(asMessage) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// The shopper writes; while no person has joined, the sales assistant answers
router.post('/:id/messages', async (req, res) => {
  try {
    const chat = await ownChat(req, res);
    if (!chat) return;
    if (chat.status === 'closed') return res.status(409).json({ error: 'This chat has ended. Start a new one any time.' });
    const body = text(req.body?.body, MAX_LEN);
    if (!body) return res.status(400).json({ error: 'Write a message' });
    const lang = req.body?.language ? cleanLang(req.body.language) : chat.language;
    if (lang !== chat.language) await pool.query('UPDATE chat_conversations SET language = ? WHERE id = ?', [lang, chat.id]);

    const out = [await addMessage(chat.id, 'customer', { body })];
    if (chat.status === 'bot') {
      out.push(await addMessage(chat.id, 'bot', await agent.reply({ text: body, lang, paymentsEnabled: paymentsOn() })));
    } else {
      // A person is (or will be) answering: let the team know
      notifyAdmins({ title: `Live chat: ${chat.name || 'Customer'}`, body: body.slice(0, 140), url: '/Admin?tab=livechat' });
    }
    res.json({ status: chat.status, messages: out });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Ask for a person: the team gets a notification and answers here
router.post('/:id/human', async (req, res) => {
  try {
    const chat = await ownChat(req, res);
    if (!chat) return;
    const name = text(req.body?.name, 120) || chat.name;
    if (!name) return res.status(400).json({ error: 'Please tell us your name' });
    const email = text(req.body?.email, 255);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please check the email address' });
    await pool.query("UPDATE chat_conversations SET status = 'waiting', name = ?, email = COALESCE(?, email), updated_date = NOW() WHERE id = ?", [name, email || null, chat.id]);
    const waiting = {
      en: `Thanks, ${name}. Our team has been told and will reply here shortly.${email ? " If you leave, we'll also answer by email." : ''}`,
      fa: `ممنون، ${name}. به تیم ما خبر داده شد و به‌زودی همین‌جا جواب می‌دهند.${email ? ' اگر رفتید، با ایمیل هم جواب می‌دهیم.' : ''}`,
      ps: `مننه، ${name}. زموږ ټیم ته خبر ورکړل شو او ژر به دلته ځواب درکړي.${email ? ' که لاړئ، په برېښنالیک به هم ځواب درکړو.' : ''}`,
      ur: `شکریہ، ${name}۔ ہماری ٹیم کو اطلاع دے دی گئی ہے، جلد یہیں جواب ملے گا۔${email ? ' اگر آپ چلے گئے تو ای میل پر بھی جواب دیں گے۔' : ''}`
    }[chat.language] || '';
    const msg = await addMessage(chat.id, 'system', { body: waiting });
    notifyAdmins({ title: `Live chat: ${name} wants to talk`, body: 'A customer asked for a person in the website chat.', url: '/Admin?tab=livechat' });
    res.json({ status: 'waiting', messages: [msg] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ---------- team (admin) ----------

router.get('/admin/conversations', admin, async (req, res) => {
  try {
    const status = ['bot', 'waiting', 'open', 'closed'].includes(req.query.status) ? req.query.status : null;
    const [rows] = await pool.query(
      `SELECT c.id, c.name, c.email, c.language, c.status, c.page, c.created_date, c.last_message_at, c.unread_admin,
              (SELECT body FROM chat_messages m WHERE m.conversation_id = c.id AND m.body IS NOT NULL ORDER BY m.id DESC LIMIT 1) AS last_body,
              (SELECT COUNT(*) FROM chat_messages m WHERE m.conversation_id = c.id AND m.sender = 'customer')::int AS customer_messages
         FROM chat_conversations c
        WHERE ${status ? 'c.status = ?' : "c.status <> 'closed'"}
          AND EXISTS (SELECT 1 FROM chat_messages m WHERE m.conversation_id = c.id AND m.sender = 'customer')
        ORDER BY CASE c.status WHEN 'waiting' THEN 0 WHEN 'open' THEN 1 ELSE 2 END, c.last_message_at DESC
        LIMIT 200`,
      status ? [status] : []
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/admin/:id', admin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, name, email, language, status, page, created_date FROM chat_conversations WHERE id = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Chat not found' });
    const after = Number(req.query.after) || 0;
    const [msgs] = await pool.query('SELECT * FROM chat_messages WHERE conversation_id = ? AND id > ? ORDER BY id LIMIT 500', [req.params.id, after]);
    await pool.query('UPDATE chat_conversations SET unread_admin = 0 WHERE id = ?', [req.params.id]);
    res.json({ ...rows[0], messages: msgs.map(asMessage) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// The team replies (the assistant stops answering this chat)
router.post('/admin/:id/messages', admin, async (req, res) => {
  try {
    const body = text(req.body?.body, 2000);
    if (!body) return res.status(400).json({ error: 'Write a message' });
    const [rows] = await pool.query('SELECT id, status FROM chat_conversations WHERE id = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Chat not found' });
    if (rows[0].status !== 'open') await pool.query("UPDATE chat_conversations SET status = 'open' WHERE id = ?", [req.params.id]);
    const msg = await addMessage(req.params.id, 'admin', { body });
    res.json({ status: 'open', message: msg });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// End the chat, or hand it back to the assistant
router.put('/admin/:id', admin, async (req, res) => {
  try {
    const status = ['closed', 'bot'].includes(req.body?.status) ? req.body.status : null;
    if (!status) return res.status(400).json({ error: 'Choose closed or bot' });
    const [rows] = await pool.query('SELECT id, language FROM chat_conversations WHERE id = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Chat not found' });
    await pool.query('UPDATE chat_conversations SET status = ?, unread_admin = 0, updated_date = NOW() WHERE id = ?', [status, req.params.id]);
    const note = status === 'closed'
      ? { en: 'This chat has ended. Thank you for talking with Kamistor!', fa: 'این گفتگو پایان یافت. از گفتگو با کامیستور ممنونیم!', ps: 'دا خبرې پای ته ورسېدې. له کامیستور سره د خبرو مننه!', ur: 'یہ چیٹ ختم ہو گئی۔ کامیسٹور سے بات کرنے کا شکریہ!' }
      : { en: 'Our shopping assistant is back to help you.', fa: 'دستیار خرید دوباره در خدمت شماست.', ps: 'د پېرودلو مرستیال بیا ستاسو مرستې ته چمتو دی.', ur: 'شاپنگ اسسٹنٹ دوبارہ آپ کی مدد کے لیے حاضر ہے۔' };
    await addMessage(req.params.id, 'system', { body: note[rows[0].language] || note.en });
    res.json({ status });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

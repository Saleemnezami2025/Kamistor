// Customer email. Sent through Gmail (SMTP_USER + SMTP_PASS — a Google "app password") when those are set,
// otherwise through Resend (RESEND_API_KEY). Without either, the message is written to the server log so
// every flow still works in development. All mail comes from, and replies go to, the shop's address.
const SHOP_EMAIL = process.env.SHOP_EMAIL || 'kamistor@gmail.com';
const WHATSAPP = (process.env.WHATSAPP_NUMBER || '+447386031797').replace(/[^\d]/g, '');
const FROM = process.env.EMAIL_FROM || `Kamistor <${process.env.SMTP_USER || SHOP_EMAIL}>`;

let smtp = null;
const smtpTransport = () => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  if (!smtp) {
    smtp = require('nodemailer').createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT) || 465,
      secure: (Number(process.env.SMTP_PORT) || 465) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
  }
  return smtp;
};
const emailReady = () => Boolean(smtpTransport() || process.env.RESEND_API_KEY);

const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const layout = (title, bodyHtml) => `<!doctype html><html><body style="margin:0;background:#FFF0F5;font-family:Arial,sans-serif;color:#2B1420">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #F8BBD0;border-radius:8px">
<tr><td style="padding:24px 28px;border-bottom:1px solid #FCE4EC;font-family:Georgia,serif;font-size:26px;color:#C2185B">Kamistor</td></tr>
<tr><td style="padding:28px"><h1 style="margin:0 0 12px;font-family:Georgia,serif;font-weight:normal;font-size:24px">${escapeHtml(title)}</h1>${bodyHtml}</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #FCE4EC;font-size:12px;color:#8C7482">Kamistor · Sacramento, California · <a href="mailto:${SHOP_EMAIL}" style="color:#8C7482">${SHOP_EMAIL}</a> · <a href="https://wa.me/${WHATSAPP}" style="color:#8C7482">WhatsApp</a></td></tr>
</table></td></tr></table></body></html>`;

async function sendEmail({ to, subject, title, html, headers }) {
  if (!to) return;
  const body = layout(title || subject, html);
  const transport = smtpTransport();
  if (!transport && !process.env.RESEND_API_KEY) {
    console.log(`[email:dev] to=${to} subject="${subject}"`);
    return;
  }
  try {
    if (transport) {
      await transport.sendMail({ from: FROM, replyTo: SHOP_EMAIL, to, subject, html: body, headers });
      return;
    }
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, reply_to: SHOP_EMAIL, to: [to], subject, html: body, headers })
    });
    if (!res.ok) console.error('[email] send failed', res.status, await res.text());
  } catch (error) {
    // Email problems must never break an order
    console.error('[email] send failed', error.message);
  }
}

const money = (n) => `$${Number(n || 0).toFixed(2)}`;
const site = () => process.env.FRONTEND_URL || 'http://localhost:5173';

const orderItemsTable = (items) => `<table width="100%" cellpadding="6" cellspacing="0" style="font-size:14px;border-collapse:collapse">
${items.map(i => `<tr style="border-bottom:1px solid #FCE4EC"><td>${escapeHtml(i.product_name)}${i.size ? ` · ${escapeHtml(i.size)}` : ''}${i.color ? ` · ${escapeHtml(i.color)}` : ''} × ${i.quantity}</td><td align="right">${money(i.price * i.quantity)}</td></tr>`).join('')}
</table>`;

// The invoice: every item with its photo, size, colour, quantity and price, the totals and the address
function invoiceHtml(order, { paid }) {
  const addr = order.shipping_address || {};
  const addressLines = addr.pickup
    ? ['Local pickup in Sacramento']
    : [order.customer_name, addr.street, addr.apartment, [addr.city, addr.state, addr.zip || addr.zipCode].filter(Boolean).join(', '), addr.country].filter(Boolean);
  const date = new Date(order.created_date || Date.now()).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const rows = (order.items || []).map(i => `<tr style="border-bottom:1px solid #FCE4EC">
<td width="64" style="padding:8px 8px 8px 0">${i.product_image && /^https?:/.test(i.product_image) ? `<img src="${escapeHtml(i.product_image)}" width="56" height="70" alt="" style="display:block;object-fit:cover;border-radius:4px">` : ''}</td>
<td style="padding:8px 0;font-size:14px"><strong>${escapeHtml(i.product_name)}</strong><br><span style="color:#8C7482;font-size:12px">${[i.size && `Size ${escapeHtml(i.size)}`, i.color && escapeHtml(i.color), `Qty ${i.quantity}`, `${money(i.price)} each`].filter(Boolean).join(' · ')}</span></td>
<td align="right" style="padding:8px 0;font-size:14px;white-space:nowrap">${money(Number(i.price) * Number(i.quantity))}</td></tr>`).join('');
  const line = (label, value, bold) => `<tr><td style="padding:3px 0;font-size:14px${bold ? ';font-weight:bold' : ''}">${label}</td><td align="right" style="padding:3px 0;font-size:14px${bold ? ';font-weight:bold' : ''}">${value}</td></tr>`;
  return `<table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;color:#5C4452;margin-bottom:14px"><tr>
<td valign="top"><strong style="color:#2B1420">Invoice / order</strong><br>${escapeHtml(order.order_number)}<br>${date}</td>
<td valign="top" align="right"><strong style="color:#2B1420">${addr.pickup ? 'Collection' : 'Deliver to'}</strong><br>${addressLines.map(escapeHtml).join('<br>')}</td></tr></table>
<p style="display:inline-block;margin:0 0 12px;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:bold;${paid ? 'background:#E8F5E9;color:#2E7D32">PAID' : 'background:#FFF3E0;color:#E65100">AWAITING PAYMENT'}</p>
<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${rows}</table>
<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px">
${line('Subtotal', money(order.subtotal))}
${Number(order.discount_amount) > 0 ? line(`Discount${order.referral_code_used ? ` (${escapeHtml(order.referral_code_used)})` : ''}`, `−${money(order.discount_amount)}`) : ''}
${line('Shipping', Number(order.shipping_cost) > 0 ? money(order.shipping_cost) : 'Free')}
${Number(order.tax_amount) > 0 ? line('Sales tax', money(order.tax_amount)) : ''}
${line('Total', money(order.total_amount), true)}
</table>`;
}

function orderReceived(order, { awaitingPayment, paid = false }) {
  const first = String(order.customer_name || '').split(' ')[0] || 'there';
  return sendEmail({
    to: order.customer_email,
    subject: paid ? `Payment received — invoice for order ${order.order_number}` : `Order ${order.order_number} received — your invoice`,
    title: paid ? `Thank you, ${first} — you're all paid` : `Thank you, ${first}`,
    html: `<p>${paid ? `We've received your payment for order <strong>${escapeHtml(order.order_number)}</strong> and we're preparing it now. Here is your invoice.` : `We've received your order <strong>${escapeHtml(order.order_number)}</strong>. Here is your invoice.`}</p>
${awaitingPayment && !paid ? '<p>We\'ll contact you shortly to arrange payment before your order ships.</p>' : ''}
${invoiceHtml(order, { paid })}
<p style="margin-top:18px">Track it any time: <a href="${site()}/TrackOrder?tracking=${encodeURIComponent(order.order_number)}" style="color:#C2185B">${escapeHtml(order.order_number)}</a></p>
<p style="font-size:13px;color:#8C7482">Questions? Reply to this email or message us on <a href="https://wa.me/${WHATSAPP}" style="color:#C2185B">WhatsApp</a>.</p>`
  });
}

// Every step after that: being prepared, out for delivery, delivered, cancelled
const ORDER_STEPS = {
  processing: { subject: 'is being prepared', title: "We're preparing your order", text: "Good news — we're packing your order now. We'll email you again when it's on its way." },
  out_for_delivery: { subject: 'is out for delivery', title: 'Out for delivery', text: 'Your order is out for delivery and should reach you soon.' },
  delivered: { subject: 'has been delivered', title: 'Delivered', text: 'Your order has been delivered. We hope you love it! If anything isn\'t right, you can return unworn items within 30 days.' },
  picked_up: { subject: 'has been picked up', title: 'Picked up — thank you!', text: 'Thank you for collecting your order. We hope you love it!' },
  cancelled: { subject: 'has been cancelled', title: 'Your order was cancelled', text: 'Your order has been cancelled. If you already paid, your refund is on its way and usually appears within 5–7 business days.' }
};
function orderStatusUpdate(order, step, note) {
  const s = ORDER_STEPS[step];
  if (!s) return;
  return sendEmail({
    to: order.customer_email,
    subject: `Your order ${order.order_number} ${s.subject}`,
    title: s.title,
    html: `<p>Hi ${escapeHtml(String(order.customer_name || '').split(' ')[0] || 'there')}, ${s.text}</p>
${note ? `<p style="background:#FFF0F5;padding:10px 14px;border-radius:8px">${escapeHtml(note)}</p>` : ''}
${orderItemsTable(order.items || [])}
<p><a href="${site()}/TrackOrder?tracking=${encodeURIComponent(order.order_number)}" style="color:#C2185B">Track your order</a></p>`
  });
}

// A new customer account
function accountWelcome(user) {
  return sendEmail({
    to: user.email,
    subject: 'Welcome to Kamistor — your account is ready',
    title: `Welcome, ${escapeHtml(String(user.full_name || '').split(' ')[0] || 'friend')}`,
    html: `<p>Your Kamistor account is ready. You can save favourites, check out faster and follow your orders.</p>
<p><a href="${site()}/shop" style="display:inline-block;background:#C2185B;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">Start shopping</a></p>
<p style="font-size:13px;color:#8C7482">Need help? Chat with us on the website, reply to this email, or message us on <a href="https://wa.me/${WHATSAPP}" style="color:#C2185B">WhatsApp</a>.</p>`
  });
}

function paymentReceived(order) {
  return sendEmail({
    to: order.customer_email,
    subject: `Payment received for ${order.order_number}`,
    title: 'Payment received',
    html: `<p>Thank you — we've received your payment of <strong>${money(order.total_amount)}</strong> for order ${escapeHtml(order.order_number)}. We're preparing it now.</p>
<p><a href="${site()}/TrackOrder?tracking=${encodeURIComponent(order.tracking_number)}" style="color:#C2185B">Track your order</a></p>`
  });
}

const STAGE_MESSAGES = {
  pending: 'We have received your made-to-measure order and will check your measurements.',
  confirmed: 'Your measurements and price are confirmed.',
  assigned: 'Your garment is now with your tailor.',
  quality_check: 'Your garment is finished and in quality check.',
  shipped: 'Your garment is on its way!',
  delivered: 'Your garment has been delivered. We hope you love it.',
  cancelled: 'Your made-to-measure order has been cancelled. Contact us if you have questions.'
};

function customOrderUpdate(order) {
  const message = STAGE_MESSAGES[order.status];
  if (!message) return; // workroom stages (cutting, stitching...) are shown on the tracker, not emailed
  return sendEmail({
    to: order.customer_email,
    subject: `${order.garment_name || 'Your garment'} — ${order.order_number}`,
    title: message,
    html: `<p>Order <strong>${escapeHtml(order.order_number)}</strong> · ${escapeHtml(order.garment_name || '')}</p>
${order.status === 'shipped' && order.tracking_number ? `<p>Carrier: ${escapeHtml(order.carrier || '')} · Tracking: <strong>${escapeHtml(order.tracking_number)}</strong></p>` : ''}
<p><a href="${site()}/TrackOrder?tracking=${encodeURIComponent(order.order_number)}" style="color:#C2185B">Follow every stage of your garment</a></p>`
  });
}


const PORTAL = { tailor: { name: "Atelier", path: "/Atelier" }, seller: { name: "Seller Centre", path: "/Seller" } };

function partnerApplicationReceived(app) {
  return sendEmail({
    to: app.email,
    subject: app.type === "seller" ? "We received your seller application" : "We received your tailor application",
    title: `Thank you, ${escapeHtml(String(app.full_name).split(" ")[0])}`,
    html: `<p>We have your application and documents. We check every application by hand and usually reply within 3 working days.</p>
<p>Your documents are stored privately and are only seen by the Kamistor team for verification.</p>`
  });
}

function partnerApplicationDecision(app) {
  const portal = PORTAL[app.type] || PORTAL.tailor;
  if (!app.approved) {
    return sendEmail({
      to: app.email,
      subject: "About your Kamistor application",
      title: "Thank you for applying",
      html: `<p>We are not able to approve your application right now.</p>${app.note ? `<p>${escapeHtml(app.note)}</p>` : ""}<p>You are welcome to apply again later.</p>`
    });
  }
  return sendEmail({
    to: app.email,
    subject: app.type === "seller" ? "Your Kamistor seller account is ready" : "Your Kamistor tailor account is ready",
    title: "You are approved",
    html: `<p>Welcome to Kamistor! Sign in to the <strong>${portal.name}</strong> with your email${app.username ? ` or username <strong>${escapeHtml(app.username)}</strong>` : ""} and the password you chose when you applied.</p>
${app.type === "seller" ? `<p>Kamistor keeps a ${Number(app.commission)}% commission on each sale; the rest is paid to you at the end of each month.</p>` : "<p>Orders assigned to you will appear in your Atelier and on your phone.</p>"}
<p><a href="${site()}${portal.path}" style="color:#C2185B">Open the ${portal.name}</a> — on your phone, choose “Add to Home Screen” to install it as an app.</p>`
  });
}

function sellerShipped(order, shipment, vendor, items) {
  return sendEmail({
    to: order.customer_email,
    subject: `Part of your order ${order.order_number} has shipped`,
    title: "On its way",
    html: `<p>${escapeHtml(vendor.store_name)} has shipped these items from order <strong>${escapeHtml(order.order_number)}</strong>:</p>
${orderItemsTable(items)}
<p>Carrier: ${escapeHtml(shipment.carrier || "")} · Tracking: <strong>${escapeHtml(shipment.tracking_number || "")}</strong></p>
<p><a href="${site()}/TrackOrder?tracking=${encodeURIComponent(order.order_number)}" style="color:#C2185B">Track your order</a></p>`
  });
}

// Kamistor's own items leave the shop (sellers' parcels use sellerShipped)
function orderShipped(order, { carrier, tracking, items }) {
  return sendEmail({
    to: order.customer_email,
    subject: `Your order ${order.order_number} has shipped`,
    title: "On its way",
    html: `<p>Hi ${escapeHtml(String(order.customer_name || "").split(" ")[0] || "there")}, your order <strong>${escapeHtml(order.order_number)}</strong> is on its way.</p>
${orderItemsTable(items)}
<p>Carrier: ${escapeHtml(carrier)} · Tracking: <strong>${escapeHtml(tracking)}</strong></p>
<p><a href="${site()}/TrackOrder?tracking=${encodeURIComponent(order.order_number)}" style="color:#C2185B">Track your order</a></p>`
  });
}

// Local pickup: the owner writes where and when to collect
function readyForPickup(order, details) {
  return sendEmail({
    to: order.customer_email,
    subject: `Your order ${order.order_number} is ready to pick up`,
    title: "Ready to pick up",
    html: `<p>Hi ${escapeHtml(String(order.customer_name || "").split(" ")[0] || "there")}, your order <strong>${escapeHtml(order.order_number)}</strong> is ready.</p>
<p style="white-space:pre-line;background:#FFF0F5;padding:12px 16px;border-radius:8px">${escapeHtml(details)}</p>
<p>Please bring your order number. Reply to this email if you need a different time.</p>`
  });
}

function passwordReset(user, token) {
  // Without an email service (development) the link is written to the server log so it can be tested
  if (!emailReady()) console.log(`[email:dev] reset link for ${user.email}: ${site()}/ResetPassword?token=${token}`);
  return sendEmail({
    to: user.email,
    subject: "Reset your Kamistor password",
    title: "Reset your password",
    html: `<p>Hi ${escapeHtml(String(user.full_name || "").split(" ")[0] || "there")}, we received a request to reset your password.</p>
<p><a href="${site()}/ResetPassword?token=${encodeURIComponent(token)}" style="display:inline-block;background:#C2185B;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">Choose a new password</a></p>
<p>The link works for 1 hour. If you didn't ask for this, you can ignore this email — your password stays the same.</p>`
  });
}

// ---------- Marketing & automatic emails (all carry a one-click unsubscribe link) ----------

const unsubscribeLink = (email) => {
  const sig = require("crypto").createHmac("sha256", process.env.JWT_SECRET || "").update(String(email).toLowerCase()).digest("hex").slice(0, 32);
  return `${site()}/api/messages/unsubscribe?email=${encodeURIComponent(email)}&sig=${sig}`;
};
const footer = (email) => `<p style="font-size:12px;color:#8C7482;margin-top:24px">Don't want these emails? <a href="${unsubscribeLink(email)}" style="color:#8C7482">Unsubscribe</a>.</p>`;
const productLink = (p) => `${site()}/products/${encodeURIComponent(p.slug || p.id)}`;

function welcome(email) {
  return sendEmail({
    to: email,
    subject: "Welcome to Kamistor",
    title: "Welcome to Kamistor",
    html: `<p>Thank you for joining. You'll hear about new collections, Eid and Nowruz edits, and made-to-measure news — no more than twice a month.</p>
<p><a href="${site()}/shop" style="color:#C2185B">Browse the shop</a> · <a href="${site()}/guides" style="color:#C2185B">Read our guides</a></p>${footer(email)}`
  });
}

function backInStock(email, product, size) {
  return sendEmail({
    to: email,
    subject: `Back in stock: ${product.name}${size ? ` (size ${size})` : ""}`,
    title: "It's back",
    html: `<p><strong>${escapeHtml(product.name)}</strong>${size ? ` in size <strong>${escapeHtml(size)}</strong>` : ""} is back in stock. Popular sizes sell quickly.</p>
<p><a href="${productLink(product)}" style="display:inline-block;background:#C2185B;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">Shop it now</a></p>${footer(email)}`
  });
}

function cartReminder(user, items) {
  return sendEmail({
    to: user.email,
    subject: "You left something in your bag",
    title: `Still thinking it over, ${escapeHtml(String(user.full_name || "").split(" ")[0] || "friend")}?`,
    html: `<p>Your bag is saved. Items sell out — especially before Eid.</p>
<ul>${items.map(i => `<li><a href="${productLink(i)}" style="color:#C2185B">${escapeHtml(i.name)}</a>${i.size ? ` · ${escapeHtml(i.size)}` : ""} — ${money(i.price)}</li>`).join("")}</ul>
<p><a href="${site()}/Cart" style="display:inline-block;background:#C2185B;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">Go to my bag</a></p>${footer(user.email)}`
  });
}

function reviewRequest(order, products) {
  return sendEmail({
    to: order.customer_email,
    subject: "How did your order fit?",
    title: "Tell other shoppers how it fits",
    html: `<p>Your order ${escapeHtml(order.order_number)} was delivered. A short review — with a photo if you can — helps other families choose the right size.</p>
<ul>${products.map(p => `<li><a href="${productLink(p)}#reviews" style="color:#C2185B">Review ${escapeHtml(p.name)}</a></li>`).join("")}</ul>${footer(order.customer_email)}`
  });
}

// Subscribers: what's new and what's reduced (sent at most twice a month by utils/jobs.js)
function newsletterDigest(email, { arrivals, reduced }) {
  const card = (p) => `<td width="50%" valign="top" style="padding:6px">
<a href="${productLink(p)}" style="text-decoration:none;color:#2B1420">${p.image ? `<img src="${escapeHtml(p.image)}" width="240" alt="" style="display:block;width:100%;max-width:240px;border-radius:6px">` : ''}
<span style="display:block;margin-top:6px;font-size:14px">${escapeHtml(p.name)}</span>
<span style="display:block;font-size:14px;color:#C2185B"><strong>${money(p.price)}</strong>${p.was ? ` <s style="color:#8C7482">${money(p.was)}</s>` : ''}</span></a></td>`;
  const grid = (list) => {
    let out = '';
    for (let i = 0; i < list.length; i += 2) out += `<tr>${card(list[i])}${list[i + 1] ? card(list[i + 1]) : '<td></td>'}</tr>`;
    return `<table width="100%" cellpadding="0" cellspacing="0">${out}</table>`;
  };
  return sendEmail({
    to: email,
    subject: reduced.length ? `Price drops and new arrivals at Kamistor` : `New arrivals at Kamistor`,
    title: reduced.length ? 'New prices and new pieces' : 'Just arrived',
    headers: { 'List-Unsubscribe': `<${unsubscribeLink(email)}>` },
    html: `${reduced.length ? `<h2 style="font-family:Georgia,serif;font-weight:normal;font-size:20px;margin:6px 0">Now reduced</h2>${grid(reduced)}` : ''}
${arrivals.length ? `<h2 style="font-family:Georgia,serif;font-weight:normal;font-size:20px;margin:18px 0 6px">New arrivals</h2>${grid(arrivals)}` : ''}
<p style="margin-top:18px"><a href="${site()}/shop" style="display:inline-block;background:#C2185B;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">See the shop</a></p>${footer(email)}`
  });
}

// Mail Order Rule: tell the customer when an order will be late, and that they may cancel for a full refund
function delayNotice({ email, name, orderNumber, what, trackPath }) {
  return sendEmail({
    to: email,
    subject: `Update on your order ${orderNumber}`,
    title: "Your order is taking a little longer",
    html: `<p>Hi ${escapeHtml(String(name || "").split(" ")[0] || "there")}, we're sorry — ${escapeHtml(what)} is taking longer than we promised. We're working on it and will email you as soon as it ships.</p>
<p>If you'd rather not wait, reply to this email and we will cancel the order and give you a full refund.</p>
<p><a href="${site()}${trackPath}" style="color:#C2185B">Track your order</a></p>`
  });
}

module.exports = { emailReady, SHOP_EMAIL, orderStatusUpdate, accountWelcome, newsletterDigest, welcome, backInStock, cartReminder, reviewRequest, delayNotice, unsubscribeLink, passwordReset, sendEmail, orderReceived, paymentReceived, customOrderUpdate, partnerApplicationReceived, partnerApplicationDecision, sellerShipped, orderShipped, readyForPickup };

// Marketplace hooks for orders that include items from other sellers
const pool = require('../config/db');
const { parseJson } = require('./json');
const { notify } = require('./notify');

// When an order is paid, tell each seller in it to ship their items
async function onOrderPaid(orderId) {
  try {
    const [orders] = await pool.query('SELECT id, order_number, items FROM orders WHERE id = ?', [orderId]);
    const order = orders[0];
    if (!order) return;
    const [shipments] = await pool.query(
      `SELECT s.vendor_id, v.user_id FROM vendor_shipments s JOIN vendors v ON v.id = s.vendor_id
       WHERE s.order_id = ? AND s.status = 'pending'`,
      [orderId]
    );
    const items = parseJson(order.items, []);
    for (const s of shipments) {
      const mine = items.filter(i => i.vendor_id === s.vendor_id);
      const count = mine.reduce((n, i) => n + i.quantity, 0);
      notify(s.user_id, {
        title: 'New sale — please ship',
        body: `${order.order_number}: ${count} item${count === 1 ? '' : 's'} (${mine.map(i => i.product_name).join(', ').slice(0, 120)})`,
        url: '/Seller?tab=orders'
      });
    }
  } catch (error) {
    console.error('[marketplace] paid hook failed', error.message);
  }
}

async function cancelShipments(orderId) {
  await pool.query("UPDATE vendor_shipments SET status = 'cancelled' WHERE order_id = ? AND status = 'pending'", [orderId]);
}

async function shipmentsForOrder(orderId) {
  const [rows] = await pool.query(
    `SELECT s.vendor_id, s.status, s.carrier, s.tracking_number, s.shipped_date, s.delivered_date, v.store_name
     FROM vendor_shipments s JOIN vendors v ON v.id = s.vendor_id WHERE s.order_id = ?`,
    [orderId]
  );
  return rows;
}

module.exports = { onOrderPaid, cancelShipments, shipmentsForOrder };

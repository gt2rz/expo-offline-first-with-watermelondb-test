const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
require('dotenv').config();

const app = express();
app.use(cors());
const port = process.env.PORT || 8082;

app.use(express.json());

// Log all requests
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});


const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'orders_db',
  password: process.env.DB_PASSWORD || 'password',
  port: process.env.DB_PORT || 5432,
});

// Helper to convert JS timestamp (ms) to PostgreSQL timestamp string
const toPgTimestamp = (ms) => {
  const parsedMs = parseInt(ms);
  if (isNaN(parsedMs)) return new Date(0).toISOString();
  return new Date(parsedMs).toISOString();
};

// Endpoint to get all orders (active only)
app.get('/api/orders', async (req, res) => {
  try {
    console.log('Fetching active orders...');
    const result = await pool.query(`
      SELECT o.id, o.date_delivery, o.status_id, s.name as status_name
      FROM orders o
      JOIN order_statuses s ON o.status_id = s.id
      WHERE o.deleted_at IS NULL
      ORDER BY o.updated_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('API Orders Error:', err.message);
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// Endpoint to change order status
app.patch('/api/orders/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status_id } = req.body;

  if (!status_id || ![1, 2, 3].includes(Number(status_id))) {
    return res.status(400).json({ error: 'Invalid status_id' });
  }

  try {
    const result = await pool.query(
      'UPDATE orders SET status_id = $1 WHERE id = $2 AND deleted_at IS NULL RETURNING *',
      [status_id, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('PATCH Status Error:', err.message);
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

/**
 * WatermelonDB Sync: Pull Changes
 * Returns changes since lastPulledAt
 */
app.get('/api/sync/pull', async (req, res) => {
  const { lastPulledAt } = req.query;
  const lastPulledAtValue = lastPulledAt && lastPulledAt !== 'null' ? lastPulledAt : 0;
  const lastPulledAtDate = toPgTimestamp(lastPulledAtValue);
  const serverTime = Date.now();

  console.log(`Sync Pull Request: lastPulledAt=${lastPulledAt} -> using date=${lastPulledAtDate}`);

  try {

    // Get created/updated orders
    const changesResult = await pool.query(
      `SELECT * FROM orders WHERE updated_at > $1 AND deleted_at IS NULL`,
      [lastPulledAtDate]
    );

    // Get deleted order IDs
    const deletedResult = await pool.query(
      `SELECT id FROM orders WHERE deleted_at > $1`,
      [lastPulledAtDate]
    );

    const created = [];
    const updated = [];

    changesResult.rows.forEach(row => {
      // If created_at > lastPulledAt, it's a new record for the client
      if (new Date(row.created_at).getTime() > parseInt(lastPulledAt || 0)) {
        created.push(row);
      } else {
        updated.push(row);
      }
    });

    res.json({
      changes: {
        orders: {
          created,
          updated,
          deleted: deletedResult.rows.map(r => r.id),
        }
      },
      timestamp: serverTime,
    });
  } catch (err) {
    console.error('Sync Pull Error detail:', err);
    res.status(500).json({ error: 'Sync pull error', details: err.message });
  }
});


/**
 * WatermelonDB Sync: Push Changes
 * Receives local changes and applies them to the server
 */
app.post('/api/sync/push', async (req, res) => {
  const { changes } = req.body;

  if (!changes || !changes.orders) {
    return res.status(400).json({ error: 'Invalid changes object' });
  }

  const { created, updated, deleted } = changes.orders;

  try {
    await pool.query('BEGIN');

    // Handle Created
    for (const record of created) {
      const deliveryDate = toPgTimestamp(record.date_delivery);
      await pool.query(
        `INSERT INTO orders (id, date_delivery, status_id, created_at, updated_at) 
         VALUES ($1, $2, $3, NOW(), NOW())
         ON CONFLICT (id) DO UPDATE SET 
           date_delivery = EXCLUDED.date_delivery, 
           status_id = EXCLUDED.status_id,
           updated_at = NOW(),
           deleted_at = NULL`,
        [record.id, deliveryDate, record.status_id || 1]
      );
    }

    // Handle Updated
    for (const record of updated) {
      const deliveryDate = toPgTimestamp(record.date_delivery);
      await pool.query(
        `UPDATE orders SET 
           date_delivery = $1, 
           status_id = $2, 
           updated_at = NOW() 
         WHERE id = $3`,
        [deliveryDate, record.status_id, record.id]
      );
    }

    // Handle Deleted
    if (deleted && deleted.length > 0) {
      await pool.query(
        `UPDATE orders SET deleted_at = NOW(), updated_at = NOW() WHERE id = ANY($1)`,
        [deleted]
      );
    }

    await pool.query('COMMIT');
    res.status(200).json({ status: 'ok' });
  } catch (err) {
    await pool.query('ROLLBACK');
    console.error('Sync Push Error detail:', err);
    res.status(500).json({ error: 'Sync push error', details: err.message });
  }
});


// Catch-all for 404 errors
app.use((req, res) => {
  console.log(`404 - Not Found: ${req.method} ${req.url}`);
  res.status(404).json({ error: `Path ${req.url} not found on this server` });
});


app.listen(port, () => {

  console.log(`Backend listening at http://localhost:${port}`);
});

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { db, pool } from './db.js';
import { sql, eq, desc, asc, and, ilike, gte, lte, count } from 'drizzle-orm';
import * as schema from './schema.js';

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 4000;
const ADMIN_KEY = process.env.ADMIN_API_KEY || 'expo-admin-2026';

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Auth middleware
function requireAdminKey(req: express.Request, res: express.Response, next: express.NextFunction) {
  const key = req.headers['x-admin-key'] as string;
  if (!key || key !== ADMIN_KEY) {
    res.status(401).json({ error: 'Unauthorized. Provide X-Admin-Key header.' });
    return;
  }
  next();
}

app.use('/api', requireAdminKey);

// Health
app.get('/health', async (_req, res) => {
  try {
    await db.execute(sql`SELECT 1`);
    res.json({ status: 'ok', db: 'connected', timestamp: new Date().toISOString() });
  } catch (e: any) {
    res.status(500).json({ status: 'error', db: 'disconnected', error: e.message });
  }
});

// ─── Generic helpers ───

function parseQuery(query: any) {
  const limit = Math.min(parseInt(query.limit) || 50, 500);
  const offset = parseInt(query.offset) || 0;
  const sortDir = query.sort === 'asc' ? asc : desc;
  return { limit, offset, sortDir };
}

// ─── Table registry for dynamic CRUD ───

const tables: Record<string, { table: any; idCol: string; sortCol?: string }> = {
  districts: { table: schema.districts, idCol: 'id', sortCol: 'id' },
  advocates: { table: schema.directCnrAdvocates, idCol: 'id', sortCol: 'createdAt' },
  cases: { table: schema.directCnrCases, idCol: 'id', sortCol: 'createdAt' },
  orders: { table: schema.directCnrOrders, idCol: 'id', sortCol: 'createdAt' },
  'pdf-texts': { table: schema.directCnrPdfTexts, idCol: 'id' },
  judges: { table: schema.directCnrJudges, idCol: 'id', sortCol: 'createdAt' },
  'leave-records': { table: schema.directCnrLeaveRecords, idCol: 'id', sortCol: 'scrapedAt' },
  'vc-links': { table: schema.directCnrVcLinks, idCol: 'id', sortCol: 'scrapedAt' },
  'cause-list': { table: schema.directCnrCauseListItems, idCol: 'id', sortCol: 'fetchedAt' },
  freelancers: { table: schema.freelancerRegistrations, idCol: 'id', sortCol: 'createdAt' },
  quotes: { table: schema.dailyQuotes, idCol: 'id', sortCol: 'createdAt' },
  'storage-usage': { table: schema.advocateStorageUsage, idCol: 'id' },
  files: { table: schema.advocateFiles, idCol: 'id', sortCol: 'uploadedAt' },
  'push-tokens': { table: schema.advocatePushTokens, idCol: 'id', sortCol: 'createdAt' },
  notifications: { table: schema.advocateNotifications, idCol: 'id', sortCol: 'createdAt' },
  'judge-mappings': { table: schema.adminJudgeMappings, idCol: 'id', sortCol: 'createdAt' },
  'pending-order-checks': { table: schema.pendingOrderChecks, idCol: 'id', sortCol: 'createdAt' },
  'chatbot-jobs': { table: schema.chatbotJobs, idCol: 'id', sortCol: 'createdAt' },
  'chatbot-job-files': { table: schema.chatbotJobFiles, idCol: 'id', sortCol: 'createdAt' },
  'chatbot-messages': { table: schema.chatbotMessages, idCol: 'id', sortCol: 'createdAt' },
  'leave-subscriptions': { table: schema.judgeLeaveSubs, idCol: 'id', sortCol: 'createdAt' },
  'notification-log': { table: schema.advocateNotificationLog, idCol: 'id', sortCol: 'sentAt' },
  waitlist: { table: schema.waitlistEntries, idCol: 'id', sortCol: 'createdAt' },
};

// ─── Overview / Dashboard ───

app.get('/api/overview', async (_req, res) => {
  try {
    const stats: Record<string, number> = {};
    for (const [name, { table }] of Object.entries(tables)) {
      const result = await db.select({ count: count() }).from(table);
      stats[name] = result[0].count;
    }
    res.json({ stats, tables: Object.keys(tables) });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ─── Raw SQL endpoint ───

app.post('/api/sql', async (req, res) => {
  const { query } = req.body;
  if (!query || typeof query !== 'string') {
    res.status(400).json({ error: 'Provide a "query" string in body' });
    return;
  }
  try {
    const result = await pool.query(query);
    res.json({ rows: result.rows, rowCount: result.rowCount, fields: result.fields?.map(f => f.name) });
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});

// ─── Dynamic CRUD for all tables ───

// LIST
app.get('/api/:table', async (req, res) => {
  const entry = tables[req.params.table];
  if (!entry) {
    res.status(404).json({ error: `Unknown table: ${req.params.table}. Available: ${Object.keys(tables).join(', ')}` });
    return;
  }
  try {
    const { limit, offset, sortDir } = parseQuery(req.query);
    const tbl = entry.table;
    const sortColumn = entry.sortCol ? (tbl as any)[entry.sortCol] : tbl.id;

    const totalResult = await db.select({ count: count() }).from(tbl);
    const total = totalResult[0].count;

    const rows = await db.select().from(tbl)
      .orderBy(sortDir(sortColumn))
      .limit(limit)
      .offset(offset);

    res.json({ data: rows, total, limit, offset });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// GET by ID
app.get('/api/:table/:id', async (req, res) => {
  const entry = tables[req.params.table];
  if (!entry) {
    res.status(404).json({ error: `Unknown table: ${req.params.table}` });
    return;
  }
  try {
    const id = parseInt(req.params.id);
    const rows = await db.select().from(entry.table).where(eq(entry.table.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.json({ data: rows[0] });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// CREATE
app.post('/api/:table', async (req, res) => {
  const entry = tables[req.params.table];
  if (!entry) {
    res.status(404).json({ error: `Unknown table: ${req.params.table}` });
    return;
  }
  try {
    const result = await db.insert(entry.table).values(req.body).returning();
    res.status(201).json({ data: result[0] });
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});

// UPDATE by ID
app.put('/api/:table/:id', async (req, res) => {
  const entry = tables[req.params.table];
  if (!entry) {
    res.status(404).json({ error: `Unknown table: ${req.params.table}` });
    return;
  }
  try {
    const id = parseInt(req.params.id);
    const result = await db.update(entry.table).set(req.body).where(eq(entry.table.id, id)).returning();
    if (result.length === 0) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.json({ data: result[0] });
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});

// PATCH by ID
app.patch('/api/:table/:id', async (req, res) => {
  const entry = tables[req.params.table];
  if (!entry) {
    res.status(404).json({ error: `Unknown table: ${req.params.table}` });
    return;
  }
  try {
    const id = parseInt(req.params.id);
    const result = await db.update(entry.table).set(req.body).where(eq(entry.table.id, id)).returning();
    if (result.length === 0) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.json({ data: result[0] });
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});

// DELETE by ID
app.delete('/api/:table/:id', async (req, res) => {
  const entry = tables[req.params.table];
  if (!entry) {
    res.status(404).json({ error: `Unknown table: ${req.params.table}` });
    return;
  }
  try {
    const id = parseInt(req.params.id);
    const result = await db.delete(entry.table).where(eq(entry.table.id, id)).returning();
    if (result.length === 0) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.json({ data: result[0], deleted: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ─── Special: Search advocates ───

app.get('/api/search/advocates', async (req, res) => {
  try {
    const q = (req.query.q as string) || '';
    const { limit, offset, sortDir } = parseQuery(req.query);
    const rows = await db.select().from(schema.directCnrAdvocates)
      .where(ilike(schema.directCnrAdvocates.name, `%${q}%`))
      .orderBy(sortDir(schema.directCnrAdvocates.createdAt))
      .limit(limit).offset(offset);
    res.json({ data: rows });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ─── Special: Search cases ───

app.get('/api/search/cases', async (req, res) => {
  try {
    const q = (req.query.q as string) || '';
    const { limit, offset } = parseQuery(req.query);
    const rows = await db.select().from(schema.directCnrCases)
      .where(ilike(schema.directCnrCases.cnr, `%${q}%`))
      .orderBy(desc(schema.directCnrCases.createdAt))
      .limit(limit).offset(offset);
    res.json({ data: rows });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ─── Special: Cases by advocate ───

app.get('/api/advocates/:advocateId/cases', async (req, res) => {
  try {
    const advocateId = parseInt(req.params.advocateId);
    const { limit, offset } = parseQuery(req.query);
    const rows = await db.select().from(schema.directCnrCases)
      .where(eq(schema.directCnrCases.advocateId, advocateId))
      .orderBy(desc(schema.directCnrCases.createdAt))
      .limit(limit).offset(offset);
    res.json({ data: rows });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ─── Special: Orders by case ───

app.get('/api/cases/:caseId/orders', async (req, res) => {
  try {
    const caseId = parseInt(req.params.caseId);
    const rows = await db.select().from(schema.directCnrOrders)
      .where(eq(schema.directCnrOrders.caseId, caseId))
      .orderBy(asc(schema.directCnrOrders.orderNo));
    res.json({ data: rows });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ─── Special: Leaves by district ───

app.get('/api/leaves/district/:districtCode', async (req, res) => {
  try {
    const rows = await db.select().from(schema.directCnrLeaveRecords)
      .where(eq(schema.directCnrLeaveRecords.districtCode, req.params.districtCode))
      .orderBy(desc(schema.directCnrLeaveRecords.leaveFrom));
    res.json({ data: rows });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ─── Special: Judges by district ───

app.get('/api/judges/district/:districtCode', async (req, res) => {
  try {
    const rows = await db.select().from(schema.directCnrJudges)
      .where(eq(schema.directCnrJudges.districtCode, req.params.districtCode))
      .orderBy(asc(schema.directCnrJudges.judgeName));
    res.json({ data: rows });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ─── Special: Bulk operations ───

app.post('/api/bulk/:table', async (req, res) => {
  const entry = tables[req.params.table];
  if (!entry) {
    res.status(404).json({ error: `Unknown table: ${req.params.table}` });
    return;
  }
  const { items } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Provide "items" array in body' });
    return;
  }
  try {
    const result = await db.insert(entry.table).values(items).returning();
    res.status(201).json({ data: result, inserted: result.length });
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});

// ─── Special: Bulk delete ───

app.post('/api/bulk-delete/:table', async (req, res) => {
  const entry = tables[req.params.table];
  if (!entry) {
    res.status(404).json({ error: `Unknown table: ${req.params.table}` });
    return;
  }
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ error: 'Provide "ids" array in body' });
    return;
  }
  try {
    let deleted = 0;
    for (const id of ids) {
      const result = await db.delete(entry.table).where(eq(entry.table.id, id)).returning();
      deleted += result.length;
    }
    res.json({ deleted });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Admin API] Running on port ${PORT}`);
  console.log(`[Admin API] Tables: ${Object.keys(tables).join(', ')}`);
});

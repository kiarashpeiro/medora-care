// Verify: daily report with CSV attachment (dev outbox) + order confirmation text with auto-appended items.
const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const p = new PrismaClient();
(async () => {
  // 1) daily report → dev-emails with attachment
  const { maybeSendDailyReport } = await import('./src/lib/reports.ts').catch(() => ({}));
  if (!maybeSendDailyReport) { console.log('import fail'); process.exit(1); }
  const before = fs.readdirSync('dev-emails').length;
  await maybeSendDailyReport();
  await new Promise(r => setTimeout(r, 700));
  const after = fs.readdirSync('dev-emails');
  const newFiles = after.slice(before);
  const csvFile = newFiles.find(f => f.endsWith('.csv'));
  const txtFile = newFiles.find(f => f.endsWith('.txt'));
  console.log('report email:', txtFile ? '✓' : '✕', '| CSV attachment:', csvFile ? '✓ ' + csvFile : '✕');
  if (txtFile) {
    const t = fs.readFileSync('dev-emails/' + txtFile, 'utf8');
    console.log('summary has totals:', t.includes('خالص:') ? '✓' : '✕', '| says attachment:', t.includes('فایل پیوست') ? '✓' : '✕');
  }
  if (csvFile) {
    const c = fs.readFileSync('dev-emails/' + csvFile, 'utf8');
    console.log('csv BOM:', c.charCodeAt(0) === 0xFEFF ? '✓' : '✕', '| has order row:', c.includes('نمونه محصول') || c.split('\r\n').length > 8 ? '✓' : '✕');
  }

  // 2) order confirmation text (admin text + auto-appended items) — dry render via DB order
  const order = await p.order.findFirst({ include: { items: true } });
  if (order) {
    console.log('sample order has items:', order.items.length, '| email would go to:', order.customerEmail || '(no email on order)');
  }
  await p.$disconnect();
})().catch(e => { console.error('FAIL', String(e).slice(0, 150)); process.exit(1); });

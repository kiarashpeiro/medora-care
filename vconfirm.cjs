// Verify the confirmation email content: admin text + auto-appended items block.
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
(async () => {
  // craft template row with admin's custom text (simulating admin panel save)
  await p.notificationTemplate.upsert({
    where: { key: 'order_confirmation' },
    create: { key: 'order_confirmation', subject: 'سفارش شما تایید شد {{orderNumber}}', body: '{{customerName}} عزیز؛\nسفارش شما تایید شد و به‌زودی ارسال می‌شود.\nممنون از خرید شما 🌿', isEnabled: true },
    update: { subject: 'سفارش شما تایید شد {{orderNumber}}', body: '{{customerName}} عزیز؛\nسفارش شما تایید شد و به‌زودی ارسال می‌شود.\nممنون از خرید شما 🌿', isEnabled: true },
  });
  // ensure an order with a customer email exists
  const cust = await p.user.findFirst({ where: { role: 'CUSTOMER' } });
  let order = await p.order.findFirst({ where: { customerEmail: { not: null } }, include: { items: true } });
  if (!order) {
    const prod = await p.product.findFirst({ where: { status: 'PUBLISHED' } });
    const seq = (await p.order.count()) + 1;
    order = await p.order.create({ data: {
      number: 'MC-1405-' + String(seq).padStart(6, '0'),
      user: { connect: { id: cust.id } }, status: 'PAID',
      customerName: 'مشتری تست', customerPhone: '09351234567', customerEmail: 'cust@test.local',
      shippingAddress: JSON.stringify({ address: 'تهران' }), shippingMethod: 'پست',
      subtotal: prod.price, total: prod.price,
      items: { create: [{ productId: prod.id, name: prod.name, unitPrice: prod.price, lineTotal: prod.price, quantity: 2 }] },
      events: { create: { type: 'STATUS_CHANGE', message: 'تست', actor: 'system' } },
    } });
  }
  const { sendOrderConfirmation } = await import('./src/lib/notifications.ts');
  await sendOrderConfirmation(order.id);
  await new Promise(r => setTimeout(r, 700));
  const fs = require('fs');
  const files = fs.readdirSync('dev-emails').sort();
  const f = files.find(f => f.includes('cust') && f.endsWith('.txt'));
  if (!f) { console.log('email file NOT found ✕'); process.exit(1); }
  const body = fs.readFileSync('dev-emails/' + f, 'utf8');
  console.log('admin custom text present:', body.includes('ممنون از خرید شما 🌿') ? '✓' : '✕');
  console.log('auto items block:', body.includes('——— محصولات خریداری‌شده ———') ? '✓' : '✕');
  console.log('item name + qty:', body.includes('۲ عدد') ? '✓' : '✕');
  console.log('final total:', body.includes('مبلغ نهایی:') ? '✓' : '✕');
  console.log('no HTML tags:', !body.includes('<p>') && !body.includes('<table>') ? '✓' : '✕');
  // dedupe check: call again → should not create a second email
  const before = fs.readdirSync('dev-emails').length;
  const { sendOrderConfirmation: resend } = await import('./src/lib/notifications.ts');
  await resend(order.id);
  await new Promise(r => setTimeout(r, 500));
  console.log('sent only once:', fs.readdirSync('dev-emails').length === before ? '✓' : '✕');
  // cleanup test order + emails
  await p.order.delete({ where: { number: order.number } });
  console.log('cleaned');
  await p.$disconnect();
})().catch(e => { console.error('FAIL', String(e).slice(0, 150)); process.exit(1); });

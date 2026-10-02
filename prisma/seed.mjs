/**
 * Seed: creates the single administrator, system pages, menus, shipping method,
 * email templates, sample attributes and clearly-labeled SAMPLE products
 * (easy to delete from Admin → Products → "حذف محصولات نمونه").
 * Run: npm run db:seed
 */
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const prisma = new PrismaClient();

async function main() {
  // ── Administrator (single admin, aggressive protection) ──
  const email = process.env.ADMIN_EMAIL || "admin@medora.local";
  const phone = process.env.ADMIN_PHONE || "09120000000";
  const password = process.env.ADMIN_PASSWORD || "Medora#Admin1";
  const existing = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  if (!existing) {
    await prisma.user.create({
      data: { role: "ADMIN", email, phone, passwordHash: await hash(password), isPhoneVerified: true, firstName: "مدیر" },
    });
    console.log(`✔ Admin created: ${email} (change the password from Admin → حساب مدیر immediately)`);
  } else {
    console.log("✔ Admin already exists — skipped");
  }

  // ── Settings defaults (key rows so admins can see/edit them) ──
  console.log("✔ Settings use defaults until edited in the admin panel");

  // ── Menus ──
  for (const [key, name, items] of [
    ["main", "منوی اصلی", [
      ["فروشگاه", "/shop"], ["فیزیوتراپی و توانبخشی", "/category/physiotherapy"], ["آرایشی بهداشتی", "/category/cosmetics"],
      ["مجله", "/blog"], ["تماس با ما", "/p/contact"],
    ]],
    ["footer", "فوتر", [["درباره ما", "/p/about"], ["قوانین", "/p/terms"], ["حریم خصوصی", "/p/privacy-policy"], ["سیاست کوکی", "/p/cookie-policy"], ["ارسال", "/p/shipping"], ["بازگشت کالا", "/p/returns"]]],
  ]) {
    const menu = await prisma.menu.upsert({ where: { key }, update: {}, create: { key, name } });
    if (menu && (await prisma.menuItem.count({ where: { menuId: menu.id } })) === 0) {
      for (let i = 0; i < items.length; i++) {
        await prisma.menuItem.create({ data: { menuId: menu.id, label: items[i][0], href: items[i][1], sortOrder: i } });
      }
    }
  }
  console.log("✔ Menus ready");

  // ── System pages ──
  const homeBlocks = JSON.stringify([
    { id: "b_hero", type: "hero", props: { title: "سلامتی شما، تخصص ما", subtitle: "فروشگاه تخصصی محصولات پزشکی، فیزیوتراپی و آرایشی بهداشتی", ctaLabel: "مشاهده محصولات", ctaHref: "/shop", align: "center" } },
    { id: "b_feat", type: "iconText", props: { columns: 4, items: [
      { icon: "✓", title: "اصالت کالا", text: "کالاهای اورجینال با ضمانت" },
      { icon: "🚚", title: "ارسال سراسری", text: "پست پیشتاز به تمام ایران" },
      { icon: "🩺", title: "مشاوره تخصصی", text: "پاسخ‌گویی کارشناسان" },
      { icon: "💳", title: "پرداخت امن", text: "درگاه بانکی معتبر" },
    ] } },
    { id: "b_cats", type: "categoryGrid", props: { title: "دسته‌بندی‌ها", limit: 8 } },
    { id: "b_grid", type: "productGrid", props: { title: "محصولات ویژه", source: "featured", limit: 8 } },
    { id: "b_new", type: "productCarousel", props: { title: "جدیدترین محصولات", source: "newest", limit: 8 } },
    { id: "b_blog", type: "blogList", props: { title: "از مجله سلامت", limit: 3 } },
    { id: "b_news", type: "newsletter", props: { title: "خبرنامه مدورا", text: "از تازه‌ها و تخفیف‌ها باخبر شوید" } },
  ]);
  const systemPages = [
    { slug: "home", title: "صفحه اصلی", draftBlocks: homeBlocks, publishedBlocks: homeBlocks, status: "PUBLISHED", isSystem: true },
    { slug: "about", title: "درباره ما", status: "PUBLISHED", isSystem: true, draftBlocks: JSON.stringify([
      { id: "b1", type: "text", props: { html: "<p>این متن نمونه است. از پنل مدیریت → صفحات قابل ویرایش است.</p>" } },
    ]) },
    { slug: "contact", title: "تماس با ما", status: "PUBLISHED", isSystem: true, draftBlocks: JSON.stringify([
      { id: "b1", type: "contactSection", props: { title: "تماس با ما", showForm: true } },
    ]) },
    { slug: "terms", title: "قوانین و مقررات", status: "PUBLISHED", isSystem: true, draftBlocks: JSON.stringify([{ id: "b1", type: "text", props: { html: "<p>قوانین فروشگاه اینترنتی — متن نمونه، از پنل مدیریت ویرایش شود.</p>" } }]) },
    { slug: "privacy-policy", title: "حریم خصوصی", status: "PUBLISHED", isSystem: true, draftBlocks: JSON.stringify([{ id: "b1", type: "text", props: { html: "<p>سیاست حریم خصوصی — متن نمونه، از پنل مدیریت ویرایش شود.</p>" } }]) },
    { slug: "cookie-policy", title: "سیاست کوکی", status: "PUBLISHED", isSystem: true, draftBlocks: JSON.stringify([{ id: "b1", type: "text", props: { html: "<p>ما تنها از کوکی‌های ضروری برای عملکرد فروشگاه استفاده می‌کنیم. متن نمونه، از پنل مدیریت ویرایش شود.</p>" } }]) },
    { slug: "shipping", title: "اطلاعات ارسال", status: "PUBLISHED", isSystem: true, draftBlocks: JSON.stringify([{ id: "b1", type: "text", props: { html: "<p>سفارش‌ها با پست پیشتاز ارسال می‌شوند. متن نمونه، از پنل مدیریت ویرایش شود.</p>" } }]) },
    { slug: "returns", title: "بازگشت کالا", status: "PUBLISHED", isSystem: true, draftBlocks: JSON.stringify([{ id: "b1", type: "text", props: { html: "<p>شرایط بازگشت کالا — متن نمونه، از پنل مدیریت ویرایش شود.</p>" } }]) },
  ];
  for (const p of systemPages) {
    await prisma.cmsPage.upsert({ where: { slug: p.slug }, update: {}, create: p });
  }
  console.log("✔ System pages ready");

  // ── Shipping ──
  const methodCount = await prisma.shippingMethod.count();
  if (methodCount === 0) {
    const method = await prisma.shippingMethod.create({ data: { name: "پست پیشتاز", provider: "rate_table", isActive: true } });
    const rates = [
      { province: "تهران", minWeightG: 0, maxWeightG: 1000, cost: 450000 },
      { province: "تهران", minWeightG: 1000, maxWeightG: null, cost: 650000 },
      { province: null, minWeightG: 0, maxWeightG: 1000, cost: 600000 },
      { province: null, minWeightG: 1000, maxWeightG: null, cost: 900000 },
    ];
    for (const [i, r] of rates.entries()) {
      await prisma.shippingRate.create({ data: { ...r, methodId: method.id, freeOver: 50000000, sortOrder: i } });
    }
  }
  console.log("✔ Shipping method ready");

  // ── Notification templates (admin-editable; fallbacks exist in code) ──
  await prisma.notificationTemplate.upsert({
    where: { key: "order_confirmation" },
    update: {},
    create: { key: "order_confirmation", subject: "تایید سفارش {{orderNumber}}", body: "سفارش شما تایید شد؛ جزئیات خرید در ادامه آمده است.", isEnabled: true },
  });
  await prisma.notificationTemplate.upsert({
    where: { key: "daily_sales_report" },
    update: {},
    create: { key: "daily_sales_report", subject: "گزارش فروش روزانه", body: "", isEnabled: true },
  });

  // ── Attributes (generic system, not hard-coded) ──
  const attrs = [
    ["رنگ", "color", "select", ["قرمز", "آبی", "مشکی", "سفید"], true],
    ["سایز", "size", "select", ["S", "M", "L", "XL"], true],
    ["گنجایش", "capacity", "select", ["۵۰۰ میلی‌لیتر", "۱ لیتر"], false],
    ["کشور سازنده", "origin", "text", [], false],
  ];
  for (const [name, slug, type, choices, filterable] of attrs) {
    await prisma.productAttribute.upsert({
      where: { slug },
      update: {},
      create: { name, slug, fieldType: type, choices: JSON.stringify(choices), isFilterable: filterable },
    });
  }

  // ── SAMPLE catalog (clearly labeled, one-click deletable) ──
  if ((await prisma.product.count()) === 0) {
    const catPhysio = await prisma.category.upsert({ where: { slug: "physiotherapy" }, update: {}, create: { slug: "physiotherapy", name: "فیزیوتراپی و توانبخشی" } });
    const catCosm = await prisma.category.upsert({ where: { slug: "cosmetics" }, update: {}, create: { slug: "cosmetics", name: "آرایشی بهداشتی" } });
    const catDevices = await prisma.category.upsert({ where: { slug: "medical-devices" }, update: {}, create: { slug: "medical-devices", name: "تجهیزات پزشکی", parentId: catPhysio.id } });
    const brand = await prisma.brand.upsert({ where: { slug: "sample-brand" }, update: {}, create: { slug: "sample-brand", name: "برند نمونه" } });

    const samples = [
      { slug: "sample-physiotherapy-product", name: "نمونه محصول فیزیوتراپی (نمونه)", categoryId: catPhysio.id, price: 120000000, salePrice: 98000000, stock: 24, isFeatured: true, shortDescription: "این یک محصول نمونه برای توسعه است.", description: "<p>توضیح کامل محصول نمونه. پس از راه‌اندازی واقعی حذف/ویرایش شود.</p>", usage: "طبق دستور پزشک استفاده شود." },
      { slug: "sample-tens-device", name: "دستگاه TENS نمونه (نمونه)", categoryId: catDevices.id, price: 850000000, stock: 7, isFeatured: true, shortDescription: "دستگاه تحریک الکتریکی عصب — نمونه.", description: "<p>توضیح دستگاه نمونه.</p>", manufacturer: "سازنده نمونه", warranty: "۱۸ ماه گارانتی نمونه", precautions: "برای خانم‌های باردار بدون مشورت پزشک مناسب نیست." },
      { slug: "sample-cosmetic-product", name: "نمونه محصول آرایشی بهداشتی (نمونه)", categoryId: catCosm.id, price: 45000000, salePrice: 39000000, stock: 0, isFeatured: true, shortDescription: "کرم مرطوب‌کننده نمونه.", description: "<p>توضیح محصول آرایشی نمونه.</p>", ingredients: "آب، گلیسیرین (نمونه)" },
    ];
    for (const s of samples) {
      const product = await prisma.product.create({
        data: {
          ...s, stock: undefined, isSample: true, status: "PUBLISHED", brandId: brand.id,
          inventory: { create: { variantId: "", quantity: s.stock } },
          images: { create: { url: "/placeholder.svg", alt: s.name, sortOrder: 0 } },
        },
      });
      await prisma.inventoryItem.update({ where: { productId_variantId: { productId: product.id, variantId: "" } }, data: { quantity: s.stock } });
    }
    console.log("✔ Sample products created (deletable from admin)");
  }

  console.log("Seed complete.");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());

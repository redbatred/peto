/**
 * Push + email for the storefront ORDER lifecycle (mirrors notify.ts / mailNotify.ts
 * for bookings). Every export is fire-and-forget and never throws: a push/mail
 * hiccup must not break placing or advancing an order. The customer gets a push on
 * each status change, an order-confirmation email when they order, and a receipt
 * email once it's delivered/picked up.
 */
import { prisma } from '@/prisma/client';
import { notifyUser } from './notify';
import { sendMail, renderInfoEmail, appLink, type EmailDetailRow } from './mailer';
import { normalizeLocale, type SupportedLocale } from './locale';

type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'out_for_delivery' | 'fulfilled' | 'canceled';
type PushKey = 'confirmed' | 'preparing' | 'ready' | 'out_for_delivery' | 'delivered' | 'pickedUp' | 'canceled';

interface OrderStrings {
  pushTitle: Record<PushKey, string>;
  confirmHeading: string;
  confirmIntro: string;   // contains {store}
  receiptHeading: string;
  receiptIntro: string;   // contains {store}
  subtotal: string;
  deliveryFee: string;
  total: string;
  viewOrder: string;
}

const STRINGS: Record<SupportedLocale, OrderStrings> = {
  en: { pushTitle: { confirmed: 'Order confirmed ✅', preparing: 'Preparing your order 👩‍🍳', ready: 'Ready for pickup 🛍️', out_for_delivery: 'Out for delivery 🛵', delivered: 'Delivered 🎉', pickedUp: 'Order complete 🎉', canceled: 'Order canceled' }, confirmHeading: 'Order confirmed', confirmIntro: 'Thanks for your order from {store}. We will let you know as it moves along.', receiptHeading: 'Your receipt', receiptIntro: 'Thanks for shopping with {store}. Here is your receipt.', subtotal: 'Subtotal', deliveryFee: 'Delivery fee', total: 'Total', viewOrder: 'View order' },
  es: { pushTitle: { confirmed: 'Pedido confirmado ✅', preparing: 'Preparando tu pedido 👩‍🍳', ready: 'Listo para recoger 🛍️', out_for_delivery: 'En camino 🛵', delivered: 'Entregado 🎉', pickedUp: 'Pedido completado 🎉', canceled: 'Pedido cancelado' }, confirmHeading: 'Pedido confirmado', confirmIntro: 'Gracias por tu pedido en {store}. Te avisaremos a medida que avance.', receiptHeading: 'Tu recibo', receiptIntro: 'Gracias por comprar en {store}. Aquí está tu recibo.', subtotal: 'Subtotal', deliveryFee: 'Costo de envío', total: 'Total', viewOrder: 'Ver pedido' },
  fr: { pushTitle: { confirmed: 'Commande confirmée ✅', preparing: 'Préparation de votre commande 👩‍🍳', ready: 'Prête à récupérer 🛍️', out_for_delivery: 'En cours de livraison 🛵', delivered: 'Livrée 🎉', pickedUp: 'Commande terminée 🎉', canceled: 'Commande annulée' }, confirmHeading: 'Commande confirmée', confirmIntro: 'Merci pour votre commande chez {store}. Nous vous tiendrons informé.', receiptHeading: 'Votre reçu', receiptIntro: "Merci d'avoir commandé chez {store}. Voici votre reçu.", subtotal: 'Sous-total', deliveryFee: 'Frais de livraison', total: 'Total', viewOrder: 'Voir la commande' },
  de: { pushTitle: { confirmed: 'Bestellung bestätigt ✅', preparing: 'Bestellung wird vorbereitet 👩‍🍳', ready: 'Abholbereit 🛍️', out_for_delivery: 'Unterwegs 🛵', delivered: 'Geliefert 🎉', pickedUp: 'Bestellung abgeschlossen 🎉', canceled: 'Bestellung storniert' }, confirmHeading: 'Bestellung bestätigt', confirmIntro: 'Danke für deine Bestellung bei {store}. Wir halten dich auf dem Laufenden.', receiptHeading: 'Dein Beleg', receiptIntro: 'Danke für deinen Einkauf bei {store}. Hier ist dein Beleg.', subtotal: 'Zwischensumme', deliveryFee: 'Liefergebühr', total: 'Gesamt', viewOrder: 'Bestellung ansehen' },
  sq: { pushTitle: { confirmed: 'Porosia u konfirmua ✅', preparing: 'Po përgatitet porosia 👩‍🍳', ready: 'Gati për marrje 🛍️', out_for_delivery: 'Në dorëzim 🛵', delivered: 'U dorëzua 🎉', pickedUp: 'Porosia u përfundua 🎉', canceled: 'Porosia u anulua' }, confirmHeading: 'Porosia u konfirmua', confirmIntro: 'Faleminderit për porosinë te {store}. Do të të njoftojmë gjatë rrugës.', receiptHeading: 'Fatura jote', receiptIntro: 'Faleminderit që bleve te {store}. Kjo është fatura jote.', subtotal: 'Nëntotali', deliveryFee: 'Tarifa e dorëzimit', total: 'Totali', viewOrder: 'Shiko porosinë' },
  it: { pushTitle: { confirmed: 'Ordine confermato ✅', preparing: "Preparazione dell'ordine 👩‍🍳", ready: 'Pronto per il ritiro 🛍️', out_for_delivery: 'In consegna 🛵', delivered: 'Consegnato 🎉', pickedUp: 'Ordine completato 🎉', canceled: 'Ordine annullato' }, confirmHeading: 'Ordine confermato', confirmIntro: 'Grazie per il tuo ordine da {store}. Ti aggiorneremo lungo il percorso.', receiptHeading: 'La tua ricevuta', receiptIntro: 'Grazie per aver acquistato da {store}. Ecco la tua ricevuta.', subtotal: 'Subtotale', deliveryFee: 'Spese di consegna', total: 'Totale', viewOrder: 'Vedi ordine' },
  tr: { pushTitle: { confirmed: 'Sipariş onaylandı ✅', preparing: 'Siparişin hazırlanıyor 👩‍🍳', ready: 'Teslim almaya hazır 🛍️', out_for_delivery: 'Yolda 🛵', delivered: 'Teslim edildi 🎉', pickedUp: 'Sipariş tamamlandı 🎉', canceled: 'Sipariş iptal edildi' }, confirmHeading: 'Sipariş onaylandı', confirmIntro: '{store} siparişin için teşekkürler. Süreç boyunca seni bilgilendireceğiz.', receiptHeading: 'Makbuzun', receiptIntro: '{store} mağazasından alışveriş yaptığın için teşekkürler. İşte makbuzun.', subtotal: 'Ara toplam', deliveryFee: 'Teslimat ücreti', total: 'Toplam', viewOrder: 'Siparişi gör' },
  pl: { pushTitle: { confirmed: 'Zamówienie potwierdzone ✅', preparing: 'Przygotowujemy zamówienie 👩‍🍳', ready: 'Gotowe do odbioru 🛍️', out_for_delivery: 'W drodze 🛵', delivered: 'Dostarczono 🎉', pickedUp: 'Zamówienie zrealizowane 🎉', canceled: 'Zamówienie anulowane' }, confirmHeading: 'Zamówienie potwierdzone', confirmIntro: 'Dziękujemy za zamówienie w {store}. Będziemy informować o postępach.', receiptHeading: 'Twój paragon', receiptIntro: 'Dziękujemy za zakupy w {store}. Oto Twój paragon.', subtotal: 'Suma częściowa', deliveryFee: 'Opłata za dostawę', total: 'Razem', viewOrder: 'Zobacz zamówienie' },
  hr: { pushTitle: { confirmed: 'Narudžba potvrđena ✅', preparing: 'Pripremamo narudžbu 👩‍🍳', ready: 'Spremno za preuzimanje 🛍️', out_for_delivery: 'U dostavi 🛵', delivered: 'Dostavljeno 🎉', pickedUp: 'Narudžba dovršena 🎉', canceled: 'Narudžba otkazana' }, confirmHeading: 'Narudžba potvrđena', confirmIntro: 'Hvala na narudžbi u {store}. Obavještavat ćemo te o napretku.', receiptHeading: 'Tvoj račun', receiptIntro: 'Hvala na kupnji u {store}. Evo tvog računa.', subtotal: 'Međuzbroj', deliveryFee: 'Dostava', total: 'Ukupno', viewOrder: 'Pogledaj narudžbu' },
  el: { pushTitle: { confirmed: 'Η παραγγελία επιβεβαιώθηκε ✅', preparing: 'Ετοιμάζουμε την παραγγελία 👩‍🍳', ready: 'Έτοιμη για παραλαβή 🛍️', out_for_delivery: 'Προς παράδοση 🛵', delivered: 'Παραδόθηκε 🎉', pickedUp: 'Η παραγγελία ολοκληρώθηκε 🎉', canceled: 'Η παραγγελία ακυρώθηκε' }, confirmHeading: 'Η παραγγελία επιβεβαιώθηκε', confirmIntro: 'Ευχαριστούμε για την παραγγελία σου από {store}. Θα σε ενημερώνουμε.', receiptHeading: 'Η απόδειξή σου', receiptIntro: 'Ευχαριστούμε για τα ψώνια σου από {store}. Ορίστε η απόδειξή σου.', subtotal: 'Υποσύνολο', deliveryFee: 'Έξοδα παράδοσης', total: 'Σύνολο', viewOrder: 'Δες την παραγγελία' },
  mk: { pushTitle: { confirmed: 'Нарачката е потврдена ✅', preparing: 'Ја подготвуваме нарачката 👩‍🍳', ready: 'Подготвено за подигнување 🛍️', out_for_delivery: 'На пат 🛵', delivered: 'Доставено 🎉', pickedUp: 'Нарачката е завршена 🎉', canceled: 'Нарачката е откажана' }, confirmHeading: 'Нарачката е потврдена', confirmIntro: 'Ти благодариме за нарачката од {store}. Ќе те известуваме за напредокот.', receiptHeading: 'Твојата сметка', receiptIntro: 'Ти благодариме за купувањето од {store}. Еве ја твојата сметка.', subtotal: 'Меѓузбир', deliveryFee: 'Достава', total: 'Вкупно', viewOrder: 'Види ја нарачката' },
  cnr: { pushTitle: { confirmed: 'Narudžba potvrđena ✅', preparing: 'Pripremamo narudžbu 👩‍🍳', ready: 'Spremno za preuzimanje 🛍️', out_for_delivery: 'U dostavi 🛵', delivered: 'Dostavljeno 🎉', pickedUp: 'Narudžba završena 🎉', canceled: 'Narudžba otkazana' }, confirmHeading: 'Narudžba potvrđena', confirmIntro: 'Hvala na narudžbi u {store}. Obavještavaćemo te o napretku.', receiptHeading: 'Tvoj račun', receiptIntro: 'Hvala na kupovini u {store}. Evo tvog računa.', subtotal: 'Međuzbir', deliveryFee: 'Dostava', total: 'Ukupno', viewOrder: 'Pogledaj narudžbu' },
};

interface OrderItem { name: string; priceCents: number; qty: number }

function fmtMoney(cents: number, currency: string): string {
  const decimals = currency === 'ALL' ? 0 : 2;
  const n = (cents / 100).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const prefix: Record<string, string> = { EUR: '€', USD: '$', GBP: '£' };
  const suffix: Record<string, string> = { ALL: 'L' };
  return prefix[currency] ? `${prefix[currency]}${n}` : `${n} ${suffix[currency] ?? currency}`;
}

function load(orderId: string) {
  return prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true, status: true, fulfillment: true, totalCents: true, deliveryFeeCents: true, currency: true, items: true, userId: true,
      user: { select: { email: true, locale: true } },
      clinic: { select: { name: true } },
    },
  });
}

type LoadedOrder = NonNullable<Awaited<ReturnType<typeof load>>>;

function buildRows(o: LoadedOrder, s: OrderStrings): EmailDetailRow[] {
  const items = (Array.isArray(o.items) ? o.items : []) as unknown as OrderItem[];
  const rows: EmailDetailRow[] = items.map((it) => ({ label: `${it.qty}× ${it.name}`, value: fmtMoney(it.priceCents * it.qty, o.currency) }));
  const fee = o.deliveryFeeCents ?? 0;
  if (fee > 0) {
    rows.push({ label: s.subtotal, value: fmtMoney(o.totalCents - fee, o.currency) });
    rows.push({ label: s.deliveryFee, value: fmtMoney(fee, o.currency) });
  }
  rows.push({ label: s.total, value: fmtMoney(o.totalCents, o.currency) });
  return rows;
}

const pushKeyFor = (status: OrderStatus, fulfillment: string): PushKey | null => {
  if (status === 'fulfilled') return fulfillment === 'delivery' ? 'delivered' : 'pickedUp';
  if (status === 'confirmed' || status === 'preparing' || status === 'ready' || status === 'out_for_delivery' || status === 'canceled') return status;
  return null;
};

/** Push the customer when their order advances (confirmed → … → delivered / canceled). */
export async function notifyOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  try {
    const o = await load(orderId);
    if (!o?.userId) return;
    const key = pushKeyFor(status, o.fulfillment);
    if (!key) return;
    const s = STRINGS[normalizeLocale(o.user?.locale)];
    await notifyUser(o.userId, s.pushTitle[key], o.clinic?.name ?? '', { screen: 'order', orderId });
  } catch (err) {
    console.error('[orderNotify] notifyOrderStatus failed:', err);
  }
}

/** Email the customer an order confirmation (with line items) when they place it. */
export function emailOrderPlaced(orderId: string): void {
  void (async () => {
    const o = await load(orderId);
    if (!o?.user?.email) return;
    const loc = normalizeLocale(o.user.locale);
    const s = STRINGS[loc];
    const store = o.clinic?.name ?? '';
    const { text, html } = renderInfoEmail({
      locale: loc, heading: s.confirmHeading, intro: s.confirmIntro.replace('{store}', store),
      rows: buildRows(o, s), ctaLabel: s.viewOrder, ctaUrl: appLink(`order/${o.id}`), hero: true,
    });
    await sendMail(o.user.email, s.confirmHeading, text, html);
  })().catch((err) => console.error('[orderNotify] emailOrderPlaced failed:', err));
}

/** Email the customer a receipt once the order is delivered / picked up. */
export function emailOrderReceipt(orderId: string): void {
  void (async () => {
    const o = await load(orderId);
    if (!o?.user?.email) return;
    const loc = normalizeLocale(o.user.locale);
    const s = STRINGS[loc];
    const store = o.clinic?.name ?? '';
    const { text, html } = renderInfoEmail({
      locale: loc, heading: s.receiptHeading, intro: s.receiptIntro.replace('{store}', store),
      rows: buildRows(o, s), ctaLabel: s.viewOrder, ctaUrl: appLink(`order/${o.id}`),
    });
    await sendMail(o.user.email, s.receiptHeading, text, html);
  })().catch((err) => console.error('[orderNotify] emailOrderReceipt failed:', err));
}

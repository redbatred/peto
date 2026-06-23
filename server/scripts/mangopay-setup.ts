/**
 * One-time Mangopay setup. Run once with the sandbox keys exported (or set in
 * .env): creates Peto's platform user + a EUR wallet and registers the PayIn
 * webhooks. Prints the MANGOPAY_WALLET_ID to add to the server .env.
 *
 *   PAYMENT_PROVIDER=mangopay \
 *   MANGOPAY_CLIENT_ID=xxx MANGOPAY_API_KEY=xxx \
 *   MANGOPAY_BASE_URL=https://api.sandbox.mangopay.com \
 *   npx tsx scripts/mangopay-setup.ts
 */
import { env } from '@/config/env';
import { mangopay } from '@/modules/payments/mangopay';

async function main() {
  if (env.PAYMENT_PROVIDER !== 'mangopay' || !env.MANGOPAY_CLIENT_ID || !env.MANGOPAY_API_KEY) {
    throw new Error('Set PAYMENT_PROVIDER=mangopay + MANGOPAY_CLIENT_ID + MANGOPAY_API_KEY before running.');
  }

  // eslint-disable-next-line no-console
  console.log(`Mangopay base: ${env.MANGOPAY_BASE_URL}`);
  // eslint-disable-next-line no-console
  console.log('Creating Peto platform user + EUR wallet...');
  const userId = await mangopay.createNaturalUser({
    firstName: 'Peto',
    lastName: 'Platform',
    email: 'platform@petoo.duckdns.org',
  });
  const walletId = await mangopay.createWallet({ ownerId: userId, currency: 'EUR', description: 'Peto platform wallet' });

  const webhookUrl = `${env.PUBLIC_WEB_URL}/api/webhooks/mangopay`;
  const existing = await mangopay.listHooks();
  for (const eventType of ['PAYIN_NORMAL_SUCCEEDED', 'PAYIN_NORMAL_FAILED']) {
    try {
      const hook = existing.find((h) => h.EventType === eventType);
      if (hook) {
        await mangopay.updateHook(hook.Id, { url: webhookUrl, status: 'ENABLED' });
        // eslint-disable-next-line no-console
        console.log(`  hook ${eventType}: updated -> ${webhookUrl}`);
      } else {
        await mangopay.createHook({ eventType, url: webhookUrl });
        // eslint-disable-next-line no-console
        console.log(`  hook ${eventType}: created -> ${webhookUrl}`);
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(`  hook ${eventType} failed:`, err);
    }
  }

  // eslint-disable-next-line no-console
  console.log(`\n  Add this to the server .env, then deploy:\n\n    MANGOPAY_WALLET_ID=${walletId}\n`);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});

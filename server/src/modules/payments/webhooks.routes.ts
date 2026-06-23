import { Router, type Request } from 'express';
import { paymentsService } from './payments.service';

const router = Router();

/**
 * Mangopay sends hook notifications as a request with `EventType` + `RessourceId`
 * query params (it may use GET or POST). We look up our PayIn by id and apply the
 * outcome; the body/signature isn't trusted, the id match + our own record is.
 * Always 200 so Mangopay doesn't retry forever on our errors.
 */
function readParams(req: Request) {
  const src = { ...(req.query as Record<string, unknown>), ...((req.body as Record<string, unknown>) ?? {}) };
  const eventType = (src.EventType ?? src.eventType) as string | undefined;
  const resourceId = (src.RessourceId ?? src.ResourceId ?? src.resourceId) as string | undefined;
  return { eventType, resourceId };
}

async function handle(req: Request, res: { json: (b: unknown) => void }) {
  const { eventType, resourceId } = readParams(req);
  try {
    await paymentsService.handleWebhook(eventType, resourceId);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[mangopay webhook] failed:', err);
  }
  res.json({ ok: true });
}

router.get('/mangopay', (req, res) => { void handle(req, res); });
router.post('/mangopay', (req, res) => { void handle(req, res); });

export default router;

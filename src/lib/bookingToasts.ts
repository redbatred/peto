/**
 * Immediate, local toast for a booking action the current user just performed
 * (the satisfying "it worked" feedback). The cross-device counterpart is shown
 * to the OTHER party by RealtimeProvider; this one fires right at the call site.
 */
import i18n from '@/i18n';
import { showToast, type ToastAccent } from '@/components/feedback/toastStore';

export type BookingAction =
  | 'sent' | 'confirmed' | 'declined' | 'completed' | 'no_show' | 'created' | 'rescheduled' | 'cancelled';

const CONFIG: Record<BookingAction, { titleKey: string; icon: string; accent: ToastAccent }> = {
  sent:        { titleKey: 'toast.selfBookingSent',         icon: 'send',         accent: 'primary' },
  confirmed:   { titleKey: 'toast.confirmedTitle',          icon: 'check-circle', accent: 'success' },
  declined:    { titleKey: 'toast.declinedTitle',           icon: 'x-circle',     accent: 'warning' },
  completed:   { titleKey: 'toast.completedTitle',          icon: 'check-circle', accent: 'success' },
  no_show:     { titleKey: 'toast.noShowTitle',             icon: 'user-x',       accent: 'warning' },
  created:     { titleKey: 'toast.bookedTitle',             icon: 'calendar',     accent: 'primary' },
  rescheduled: { titleKey: 'toast.rescheduledTitle',        icon: 'clock',        accent: 'primary' },
  cancelled:   { titleKey: 'toast.canceledByCustomerTitle', icon: 'x-circle',     accent: 'warning' },
};

export function notifyBookingAction(action: BookingAction, opts?: { service?: string; pet?: string }): void {
  const c = CONFIG[action];
  const message =
    opts?.service && opts?.pet
      ? i18n.t('toast.bookingSubtitle', { service: opts.service, pet: opts.pet })
      : opts?.service ?? opts?.pet ?? undefined;
  showToast({ title: i18n.t(c.titleKey), message, icon: c.icon, accent: c.accent });
}

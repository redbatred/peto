import { Router } from 'express';
import authRoutes         from './auth/auth.routes';
import usersRoutes         from './users/users.routes';
import petsRoutes         from './pets/pets.routes';
import vaccinesRoutes     from './vaccines/vaccines.routes';
import remindersRoutes    from './reminders/reminders.routes';
import appointmentsRoutes    from './appointments/appointments.routes';
import clinicsRoutes          from './clinics/clinics.routes';
import ordersRoutes           from './orders/orders.routes';
import listingsRoutes         from './listings/listings.routes';
import servicesRoutes         from './services/services.routes';
import medicalRecordsRoutes   from './medical-records/medical-records.routes';
import passportsRoutes         from './passports/passports.routes';
import uploadsRoutes           from './uploads/uploads.routes';
import pushTokensRoutes        from './push-tokens/push-tokens.routes';
import documentsRoutes          from './documents/documents.routes';
import businessRoutes           from './business/business.routes';
import chatRoutes               from './chat/chat.routes';
import businessChatRoutes       from './chat/business-chat.routes';
import moderationRoutes         from './moderation/moderation.routes';
import businessModerationRoutes from './moderation/business-moderation.routes';
import adminRoutes              from './admin/admin.routes';
import waitlistRoutes           from './waitlist/waitlist.routes';
import configRoutes             from './config/config.routes';
import paymentsRoutes           from './payments/payments.routes';
import webhooksRoutes           from './payments/webhooks.routes';

const api = Router();

api.use('/auth',            authRoutes);
api.use('/users',           usersRoutes);
api.use('/pets',            petsRoutes);
api.use('/vaccines',        vaccinesRoutes);
api.use('/reminders',       remindersRoutes);
api.use('/appointments',    appointmentsRoutes);
api.use('/clinics',         clinicsRoutes);
api.use('/orders',          ordersRoutes);
api.use('/listings',        listingsRoutes);
api.use('/services',        servicesRoutes);
api.use('/medical-records', medicalRecordsRoutes);
api.use('/passports',       passportsRoutes);
api.use('/uploads',         uploadsRoutes);
api.use('/push-tokens',     pushTokensRoutes);
api.use('/documents',       documentsRoutes);
api.use('/chat',            chatRoutes);
api.use('/',                moderationRoutes);
// Business sub-routers are mounted before the catch-all business router so
// their /business/* paths resolve here first.
api.use('/business/chat',   businessChatRoutes);
api.use('/business',        businessModerationRoutes);
api.use('/business',        businessRoutes);
api.use('/admin',           adminRoutes);
api.use('/waitlist',        waitlistRoutes);
api.use('/config',          configRoutes);
api.use('/payments',        paymentsRoutes);
api.use('/webhooks',        webhooksRoutes);

export default api;

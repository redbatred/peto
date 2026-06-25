/**
 * Shared domain types used by both the app and (mirrored on) the backend.
 * Dates are ISO strings on the wire; UI code converts via `date-fns`.
 */

export type ID = string;
export type ISODateString = string;

// ---------- User ----------
export interface User {
  id: ID;
  email: string;
  fullName: string;
  phone?: string;
  avatarUrl?: string;
  locale: 'en' | 'sq';
  /** Whether the email address has been confirmed. */
  emailVerified?: boolean;
  /** Per-category push preferences. */
  notifyMessages?: boolean;
  notifyBookings?: boolean;
  createdAt: ISODateString;
}

// ---------- Auth ----------
export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

// ---------- Pet ----------
export type PetSpecies = 'dog' | 'cat' | 'bird' | 'rabbit' | 'other';
export type PetGender = 'male' | 'female' | 'unknown';

export interface Pet {
  id: ID;
  ownerId: ID;
  name: string;
  species: PetSpecies;
  breed?: string;
  gender: PetGender;
  birthDate?: ISODateString;
  weightKg?: number;
  colorHex?: string;          // accent color for the pet card
  photoUrl?: string;
  microchipId?: string;
  passportId?: string;        // links to PetPassport
  notes?: string;
}

// ---------- Pet Passport ----------
export interface PetPassport {
  id: ID;
  petId: ID;
  passportNumber: string;     // e.g. "PT-2025-0001"
  issuedAt: ISODateString;
  issuedBy: string;           // clinic/authority name
  country: string;
}

// ---------- Clinic ----------
export type ClinicKind = 'vet' | 'grooming' | 'both' | 'petshop' | 'walker';

export interface OpeningHourSlot {
  day: 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun, 1 = Mon … 6 = Sat
  opensAt: string;   // "09:00"
  closesAt: string;  // "18:00"
  isClosed: boolean;
}

/** A photo or video in a clinic gallery or attached to a service. */
export interface ClinicMedia {
  url: string;
  type: 'image' | 'video';
}

export interface Clinic {
  id: ID;
  name: string;
  kind: ClinicKind;
  rating: number;             // 0..5
  reviewCount: number;
  addressLine: string;
  city: string;
  latitude?: number;
  longitude?: number;
  phone?: string;
  imageUrl?: string;
  distanceKm?: number;
  /** True when the clinic has set map coordinates (consumer list flag). */
  hasLocation?: boolean;
  /** Coarse (~110m) coords for the discovery map; exact coords stay gated. */
  approxLat?: number;
  approxLng?: number;
  /**
   * Gating flags from the detail endpoint: the clinic HAS a phone/website, but
   * the actual value is withheld until the user has a booking. Used to show
   * "unlocks after booking" hints without leaking the contact details.
   */
  hasPhone?: boolean;
  hasWebsite?: boolean;
  isOpenNow?: boolean;
  /** Whether the signed-in user has saved this clinic. */
  isFavorite?: boolean;
  description?: string;
  email?: string;
  websiteUrl?: string;
  openingHours?: OpeningHourSlot[];
  gallery?: ClinicMedia[];
  services?: Service[];
  /** When true, customer bookings are confirmed instantly; otherwise pending. */
  autoConfirm?: boolean;
  // ── Business mode (Services / Store / Both) ──
  /** Service business: takes appointment bookings. */
  takesBookings?: boolean;
  /** Store: sells products (gets Orders + a Shop instead of/with bookings). */
  sellsProducts?: boolean;
  /** What a store sells. */
  productTypes?: ListingType[];
  // ── Store delivery settings ──
  deliveryFeeCents?: number | null;
  minOrderCents?: number | null;
  deliveryEtaMinutes?: number | null;
}

// ---------- Service ----------
// Categories are business-defined (free-form) and emerge from the services
// themselves; a service may have no category (empty string).
export type ServiceCategory = string;

export interface Service {
  id: ID;
  clinicId: ID;
  name: string;
  category: string;
  durationMin: number;
  priceCents: number;
  currency: 'ALL' | 'EUR' | 'USD';
  description?: string;
  media?: ClinicMedia[];
}

// ---------- Shop listing (product) ----------
export type ListingType = 'food' | 'item' | 'pet';

export interface ListingAttribute {
  label: string;
  value: string;
}

export interface Listing {
  id: ID;
  clinicId: ID;
  name: string;
  type: ListingType;
  category: string;
  priceCents: number;
  currency: 'ALL' | 'EUR' | 'USD';
  description?: string;
  media?: ClinicMedia[];
  available: boolean;
  stock?: number | null;
  attributes?: ListingAttribute[];
  rating?: number;
  reviewCount?: number;
  createdAt?: string;
}

/** A listing in the public marketplace feed, with the store it belongs to. */
export interface MarketplaceListing extends Listing {
  clinic?: { id: ID; name: string; imageUrl?: string | null; city?: string };
}

export interface AppNotification {
  id: ID;
  type: string; // order | booking | message | general
  title: string;
  body: string;
  data?: Record<string, string> | null;
  readAt?: string | null;
  createdAt: string;
}

export interface ProductReview {
  id: ID;
  listingId: ID;
  userId: ID;
  rating: number;
  comment?: string | null;
  createdAt: string;
  user?: { id: ID; fullName: string; avatarUrl?: string | null };
}

// ---------- Saved delivery address ----------
export interface SavedAddress {
  id: ID;
  label: string;
  addressLine: string;
  city?: string | null;
  latitude: number;
  longitude: number;
  createdAt?: string;
}

// ---------- Order (store) ----------
export type OrderStatus =
  | 'pending' | 'confirmed' | 'preparing' | 'ready' | 'out_for_delivery' | 'fulfilled' | 'canceled';
export type OrderFulfillment = 'pickup' | 'delivery';
export type OrderPaymentMethod = 'cash' | 'card';

export interface OrderItem {
  listingId: ID;
  name: string;
  priceCents: number;
  qty: number;
}

export interface Order {
  id: ID;
  clinicId: ID;
  userId?: ID | null;
  user?: { id: ID; fullName: string; phone?: string | null; email?: string | null } | null;
  clinic?: { id: ID; name: string; imageUrl?: string | null } | null;
  status: OrderStatus;
  fulfillment: OrderFulfillment;
  deliveryAddress?: string | null;
  deliveryLat?: number | null;
  deliveryLng?: number | null;
  paymentMethod: OrderPaymentMethod;
  paid: boolean;
  deliveryFeeCents?: number;
  totalCents: number;
  currency: string;
  items: OrderItem[];
  note?: string;
  createdAt: string;
}

// ---------- Appointment ----------
// Lifecycle (see server/src/modules/appointments/lifecycle.ts):
//   pending -> confirmed -> awaiting_outcome -> completed | no_show
//   pending|confirmed -> canceled ; pending -> expired
export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'awaiting_outcome'
  | 'completed'
  | 'no_show'
  | 'canceled'
  | 'expired';

export type AppointmentType = 'vet' | 'grooming';

export interface Appointment {
  id: ID;
  petId: ID;
  clinicId: ID;
  serviceId: ID;
  type: AppointmentType;
  status: AppointmentStatus;
  startsAt: ISODateString;
  endsAt: ISODateString;
  notes?: string;
  cancelledBy?: 'customer' | 'clinic' | null;
  cancelReason?: string | null;
  cancelledAt?: ISODateString | null;
  confirmedAt?: ISODateString | null;
  completedAt?: ISODateString | null;
}

export type AppointmentEventType =
  | 'created'
  | 'confirmed'
  | 'rescheduled'
  | 'completed'
  | 'no_show'
  | 'canceled'
  | 'expired';

export interface AppointmentEvent {
  id: ID;
  appointmentId: ID;
  type: AppointmentEventType;
  actor: 'customer' | 'clinic' | 'system';
  meta?: Record<string, unknown> | null;
  createdAt: ISODateString;
}

// ---------- Medical Record ----------
export type MedicalRecordKind =
  | 'checkup'
  | 'vaccination'
  | 'surgery'
  | 'dental'
  | 'deworming'
  | 'allergy'
  | 'medication'
  | 'other';

export interface MedicalRecord {
  id: ID;
  petId: ID;
  kind: MedicalRecordKind;
  title: string;
  date: ISODateString;
  clinicId?: ID;
  vetName?: string;
  summary?: string;
}

// ---------- Vaccine ----------
export type VaccineStatus = 'upcoming' | 'completed' | 'overdue';

export interface Vaccine {
  id: ID;
  petId: ID;
  name: string;               // e.g. "Rabies", "DHPP"
  status: VaccineStatus;
  administeredAt?: ISODateString;
  dueAt?: ISODateString;
  clinicId?: ID;
  batchNumber?: string;
}

// ---------- Reminder ----------
export type ReminderKind =
  | 'vaccine'
  | 'medication'
  | 'appointment'
  | 'grooming'
  | 'custom';

export type ReminderStatus = 'upcoming' | 'overdue' | 'done';

export interface Reminder {
  id: ID;
  petId: ID;
  kind: ReminderKind;
  title: string;
  dueAt: ISODateString;
  status: ReminderStatus;
  notes?: string;
}

// ---------- Pet Document ----------
export interface PetDocument {
  id:        ID;
  petId:     ID;
  name:      string;
  fileUrl:   string;
  mimeType:  string;
  sizeBytes: number;
  createdAt: ISODateString;
}

// ---------- Business ----------
export interface BusinessUser {
  id: ID;
  email: string;
  fullName: string;
  phone?: string;
  clinicId: ID;
  emailVerified?: boolean;
  notifyMessages?: boolean;
  notifyBookings?: boolean;
}

export interface BusinessAuthResponse {
  businessUser: BusinessUser;
  clinic: Clinic;
  accessToken: string;
  refreshToken: string;
}

export interface BusinessBooking {
  id: ID;
  clinicId: ID;
  status: AppointmentStatus;
  startsAt: ISODateString;
  endsAt: ISODateString;
  notes?: string;
  type: AppointmentType;
  service: Service;
  pet: {
    id: ID;
    name: string;
    species: string;
    breed?: string;
    birthDate?: ISODateString | null;
    photoUrl?: string;
    owner: {
      id: ID;
      fullName: string;
      email: string;
      phone?: string;
    };
  };
}

export type CustomerStatus = 'vip' | 'new' | 'active' | 'follow_up' | 'inactive';

export interface BusinessCustomer {
  id: ID;
  fullName: string;
  email: string;
  phone?: string;
  pets: Array<{ id: ID; name: string; species: string; photoUrl?: string }>;
  lastBooking: ISODateString;
  firstBookingAt: ISODateString;
  totalBookings: number;
  totalOrders?: number;
  nextBookingAt: ISODateString | null;
  loyaltyPoints: number;
  status: CustomerStatus;
}

export interface BusinessPet {
  id: ID;
  name: string;
  species: string;
  breed?: string;
  gender?: string;
  birthDate?: ISODateString;
  photoUrl?: string;
  owner: { id: ID; fullName: string; avatarUrl?: string };
  totalBookings: number;
  lastBookingAt?: ISODateString;
  nextBookingAt?: ISODateString;
  avgRating?: number;
  recordsUpToDate: boolean;
}

// ---------- Chat ----------
export type ChatSender = 'user' | 'business';

/** Lightweight preview of a quoted message shown above a reply. */
export interface ChatReplyPreview {
  id: ID;
  senderType: ChatSender;
  body: string;
  mediaUrl?: string | null;
  mediaType?: 'image' | 'video' | 'audio' | 'file' | 'location' | null;
}

export interface ChatMessage {
  id: ID;
  conversationId: ID;
  senderType: ChatSender;
  body: string;
  mediaUrl?: string | null;
  mediaType?: 'image' | 'video' | 'audio' | 'file' | 'location' | null;
  /** Original name + size for a document/file attachment. */
  fileName?: string | null;
  fileSize?: number | null;
  /** Shared location coordinates (mediaType 'location'). */
  latitude?: number | null;
  longitude?: number | null;
  /** Set once the recipient's device has received this message (double tick). */
  deliveredAt?: ISODateString | null;
  readAt: ISODateString | null;
  createdAt: ISODateString;
  /** Quoted message this one replies to (preview only). */
  replyTo?: ChatReplyPreview | null;
  /** Set when the sender edited the text. */
  editedAt?: ISODateString | null;
  /** True for a "deleted for everyone" message (content cleared -> tombstone). */
  deleted?: boolean;
  /** True when this message was forwarded from another chat. */
  forwarded?: boolean;
  /** True when the current viewer has starred this message. */
  starred?: boolean;
  /** Emoji reactions, at most one per side in a 1:1 chat. */
  reactions?: { senderType: ChatSender; emoji: string }[];
  /**
   * Client-only transient state for an outgoing media message that is still
   * uploading (or failed). Never set by the server; used to render the
   * WhatsApp-style progress overlay on the optimistic bubble. While uploading,
   * `mediaUrl` points at the local device URI so it previews instantly.
   */
  uploadState?: 'uploading' | 'failed';
  /** Upload progress 0..1 (only while uploadState === 'uploading'). */
  uploadProgress?: number;
}

export interface ChatClinicRef {
  id: ID;
  name: string;
  imageUrl?: string | null;
  kind: ClinicKind;
}

export interface ChatCustomerRef {
  id: ID;
  fullName: string;
  avatarUrl?: string | null;
}

/** Per-side conversation-list flags shared by both summary shapes. */
export interface ConversationFlags {
  /** Pinned to the top of the list. */
  pinned?: boolean;
  /** Notifications muted for this conversation. */
  muted?: boolean;
  /** Hidden from the main list (in the Archived section). */
  archived?: boolean;
  /** "Marked as unread" with no actual new messages. */
  markedUnread?: boolean;
}

/** Conversation summary as seen by a pet owner. */
export interface UserConversation extends ConversationFlags {
  id: ID;
  clinic: ChatClinicRef;
  lastMessage: ChatMessage | null;
  lastMessageAt: ISODateString;
  unreadCount: number;
}

/** Conversation summary as seen by a business. */
export interface BusinessConversation extends ConversationFlags {
  id: ID;
  customer: ChatCustomerRef;
  lastMessage: ChatMessage | null;
  lastMessageAt: ISODateString;
  unreadCount: number;
}

/** Full thread payload (both sides share the shape). */
export interface ChatThread {
  conversationId: ID;
  clinic: ChatClinicRef | null;
  customer: ChatCustomerRef | null;
  blocked: boolean;
  blockedByMe: boolean;
  messages: ChatMessage[];
  /** True when older messages can still be loaded (infinite scroll up). */
  hasMore?: boolean;
  /** Cursor (oldest loaded message id) to pass as `before` for the next page. */
  nextCursor?: string | null;
  /** First unread incoming message id when the thread opened (for the divider). */
  firstUnreadId?: string | null;
}

/** One older page of messages (infinite scroll up). */
export interface ChatOlderPage {
  messages: ChatMessage[];
  hasMore: boolean;
  nextCursor: string | null;
}

export type ReportReason = 'spam' | 'harassment' | 'inappropriate' | 'other';
export type ReportTargetType = 'message' | 'review' | 'conversation' | 'user' | 'clinic';

// ---------- Review ----------
export interface Review {
  id: ID;
  clinicId: ID;
  userId: ID;
  rating: number;    // 1-5
  comment?: string;
  createdAt: ISODateString;
  user: {
    id: ID;
    fullName: string;
    avatarUrl?: string;
  };
}

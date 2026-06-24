import { z } from 'zod';

export const CLINIC_KINDS = ['vet', 'grooming', 'both', 'petshop', 'walker'] as const;
export const PRODUCT_TYPES = ['food', 'item', 'pet'] as const;

export const BusinessRegisterSchema = z.object({
  clinicName:  z.string().min(2),
  kind:        z.enum(CLINIC_KINDS),
  // Business mode (Services / Store / Both). Optional for back-compat: a payload
  // without these defaults to a service business (takesBookings true).
  takesBookings: z.boolean().optional(),
  sellsProducts: z.boolean().optional(),
  productTypes:  z.array(z.enum(PRODUCT_TYPES)).optional(),
  addressLine: z.string().min(3),
  city:        z.string().min(2),
  phone:       z.string().optional(),
  fullName:    z.string().min(2),
  email:       z.string().email(),
  password:    z.string().min(8),
});
export type BusinessRegisterInput = z.infer<typeof BusinessRegisterSchema>;

export const BusinessLoginSchema = z.object({
  email:    z.string().email(),
  password: z.string().min(1),
});
export type BusinessLoginInput = z.infer<typeof BusinessLoginSchema>;

export const BusinessForgotPasswordSchema = z.object({
  email: z.string().email(),
});
export type BusinessForgotPasswordInput = z.infer<typeof BusinessForgotPasswordSchema>;

export const BusinessResetPasswordSchema = z.object({
  email:    z.string().email(),
  code:     z.string().length(6),
  password: z.string().min(8),
});
export type BusinessResetPasswordInput = z.infer<typeof BusinessResetPasswordSchema>;

export const UpdateProfileSchema = z.object({
  name:         z.string().min(2).optional(),
  kind:         z.enum(CLINIC_KINDS).optional(),
  takesBookings: z.boolean().optional(),
  sellsProducts: z.boolean().optional(),
  productTypes:  z.array(z.enum(PRODUCT_TYPES)).optional(),
  deliveryFeeCents:   z.number().int().min(0).max(1_000_000).nullable().optional(),
  minOrderCents:      z.number().int().min(0).max(10_000_000).nullable().optional(),
  deliveryEtaMinutes: z.number().int().min(0).max(600).nullable().optional(),
  description:  z.string().optional(),
  phone:        z.string().optional(),
  email:        z.string().email().optional(),
  websiteUrl:   z.string().url().optional().or(z.literal('')),
  addressLine:  z.string().min(3).optional(),
  city:         z.string().min(2).optional(),
  latitude:     z.number().min(-90).max(90).optional(),
  longitude:    z.number().min(-180).max(180).optional(),
  imageUrl:     z.string().optional(),
  openingHours: z.array(z.object({
    day:      z.number().int().min(0).max(6),
    opensAt:  z.string().regex(/^\d{2}:\d{2}$/),
    closesAt: z.string().regex(/^\d{2}:\d{2}$/),
    isClosed: z.boolean(),
  })).optional(),
  gallery: z.array(z.object({
    url:  z.string().min(1),
    type: z.enum(['image', 'video']),
  })).max(30).optional(),
  autoConfirm:  z.boolean().optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export const RescheduleBookingSchema = z.object({
  startsAt: z.string().datetime(),
});
export type RescheduleBookingInput = z.infer<typeof RescheduleBookingSchema>;

export const CreateBookingSchema = z.object({
  petId:     z.string().min(1),
  serviceId: z.string().min(1),
  startsAt:  z.string().datetime(),
  type:      z.enum(['vet', 'grooming']),
  notes:     z.string().max(500).optional(),
});
export type CreateBookingInput = z.infer<typeof CreateBookingSchema>;

export const UpsertServiceSchema = z.object({
  name:        z.string().min(2),
  // Free-form, business-defined category. Optional: a service can be uncategorized.
  category:    z.string().max(40).optional(),
  durationMin: z.number().int().positive(),
  priceCents:  z.number().int().nonnegative(),
  currency:    z.enum(['ALL', 'EUR', 'USD']).default('ALL'),
  description: z.string().optional(),
  media: z.array(z.object({
    url:  z.string().min(1),
    type: z.enum(['image', 'video']),
  })).max(20).optional(),
});
export type UpsertServiceInput = z.infer<typeof UpsertServiceSchema>;

export const UpsertListingSchema = z.object({
  name:        z.string().min(1).max(80),
  type:        z.enum(['food', 'item', 'pet']).default('item'),
  // Free-form, business-defined category. Optional.
  category:    z.string().max(40).optional(),
  priceCents:  z.number().int().nonnegative(),
  currency:    z.enum(['ALL', 'EUR', 'USD']).default('ALL'),
  description: z.string().max(2000).optional(),
  available:   z.boolean().optional(),
  stock:       z.number().int().nonnegative().nullable().optional(),
  media: z.array(z.object({
    url:  z.string().min(1),
    type: z.enum(['image', 'video']),
  })).max(20).optional(),
  // Whatever extra details the seller wants to show (brand, weight, breed, age…).
  attributes: z.array(z.object({
    label: z.string().min(1).max(40),
    value: z.string().min(1).max(160),
  })).max(20).optional(),
});
export type UpsertListingInput = z.infer<typeof UpsertListingSchema>;

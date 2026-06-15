-- Shared location messages (mediaType 'location').
ALTER TABLE "Message"
  ADD COLUMN "latitude"  DOUBLE PRECISION,
  ADD COLUMN "longitude" DOUBLE PRECISION;

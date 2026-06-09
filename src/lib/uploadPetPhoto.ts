import { uploadImage } from './uploadImage';

/** Uploads a pet photo and returns its full public URL. */
export function uploadPetPhoto(localUri: string): Promise<string> {
  return uploadImage(localUri, 'pet-photo');
}

/** Uploads a profile avatar and returns its full public URL. */
export function uploadAvatar(localUri: string): Promise<string> {
  return uploadImage(localUri, 'avatar');
}

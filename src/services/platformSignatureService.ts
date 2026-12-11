/** AI Cinema's signature image, kept by the Admin in the platform settings; a Content Manager's signing draws it in (11/12/2026). */
import { API_ROUTES } from '@/constants/apiRoutes';
import { apiClient } from './apiClient';

export interface PlatformSignature {
  hasSignature: boolean;
  updatedAt: string | null;
}

const { PLATFORM_SIGNATURE, PLATFORM_SIGNATURE_CONTENT } = API_ROUTES;

export const platformSignatureService = {
  get: () => apiClient.get<PlatformSignature>(PLATFORM_SIGNATURE),
  /** The image itself, for the preview; null when none is on file. */
  image: () => apiClient.getBlob(PLATFORM_SIGNATURE_CONTENT),
  upload: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiClient.postForm<PlatformSignature>(PLATFORM_SIGNATURE, form);
  },
  remove: () => apiClient.delete<void>(PLATFORM_SIGNATURE),
};

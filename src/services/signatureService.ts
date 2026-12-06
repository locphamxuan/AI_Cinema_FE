/** AI Cinema's signature image, kept by the Admin in the profile; a Content Manager's signing draws it in (06/12/2026). */
import { API_ROUTES } from '@/constants/apiRoutes';
import { apiClient } from './apiClient';

export interface MySignature {
  hasSignature: boolean;
  updatedAt: string | null;
}

const A = API_ROUTES.AUTH;

export const signatureService = {
  get: () => apiClient.get<MySignature>(A.SIGNATURE),
  /** The image itself, for the preview; null when none is on file. */
  image: () => apiClient.getBlob(A.SIGNATURE_CONTENT),
  upload: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiClient.postForm<MySignature>(A.SIGNATURE, form);
  },
  remove: () => apiClient.delete<void>(A.SIGNATURE),
};

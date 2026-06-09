import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL } from '@/lib/config';
import { useAuthStore } from '@/store/authStore';
import { api, ApiError } from '@/lib/apiClient';
import type { PetDocument } from '@/types';

export interface UploadDocumentVars {
  petId:    string;
  name:     string;
  fileUri:  string;
  mimeType: string;
  fileName: string;
}

export function useUploadDocument() {
  const queryClient = useQueryClient();

  const mutation = useMutation<PetDocument, ApiError, UploadDocumentVars>({
    mutationFn: async ({ petId, name, fileUri, mimeType, fileName }) => {
      const token = useAuthStore.getState().accessToken;

      // Step 1: upload the file
      const form = new FormData();
      form.append('file', { uri: fileUri, name: fileName, type: mimeType } as any);

      const uploadRes = await fetch(`${API_BASE_URL}/uploads/document`, {
        method:  'POST',
        headers: { Authorization: `Bearer ${token ?? ''}` },
        body:    form,
      });
      if (!uploadRes.ok) {
        const body = await uploadRes.json().catch(() => ({ error: 'Upload failed' }));
        throw new ApiError(body.error ?? 'Upload failed', uploadRes.status);
      }
      const { url, mimeType: savedMime, size } = (await uploadRes.json()) as {
        url: string;
        mimeType: string;
        size: number;
      };

      // Step 2: persist the document record
      return api.post<PetDocument>('/documents', {
        petId,
        name,
        fileUrl:   url,
        mimeType:  savedMime,
        sizeBytes: size,
      });
    },
    onSuccess: (_doc, vars) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['documents', vars.petId] });
    },
  });

  return {
    uploadDocument: mutation.mutate,
    isPending:      mutation.isPending,
    error:          mutation.error?.message ?? null,
  };
}

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { MedicalRecord, MedicalRecordKind } from '@/types';

export interface UpdateMedicalRecordVars {
  id:        string;
  kind?:     MedicalRecordKind;
  title?:    string;
  date?:     string;
  clinicId?: string;
  vetName?:  string;
  summary?:  string;
}

export function useUpdateMedicalRecord() {
  const queryClient = useQueryClient();
  const mutation = useMutation<MedicalRecord, ApiError, UpdateMedicalRecordVars>({
    mutationFn: ({ id, ...rest }) => api.patch<MedicalRecord>(`/medical-records/${id}`, rest),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
    },
  });
  return {
    updateRecord: mutation.mutate,
    isPending:    mutation.isPending,
    error:        mutation.error,
  };
}

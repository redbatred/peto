import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import type { MedicalRecord, MedicalRecordKind } from '@/types';

export interface CreateMedicalRecordVars {
  petId:     string;
  kind:      MedicalRecordKind;
  title:     string;
  date:      string;
  clinicId?: string;
  vetName?:  string;
  summary?:  string;
}

export function useCreateMedicalRecord() {
  const queryClient = useQueryClient();
  const mutation = useMutation<MedicalRecord, ApiError, CreateMedicalRecordVars>({
    mutationFn: (vars) => api.post<MedicalRecord>('/medical-records', vars),
    onSuccess: (_record, vars) => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
      queryClient.invalidateQueries({ queryKey: ['records', vars.petId] });
    },
  });
  return {
    createRecord: mutation.mutate,
    isPending:    mutation.isPending,
    error:        mutation.error?.message ?? null,
  };
}

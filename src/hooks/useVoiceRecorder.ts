import { useCallback } from 'react';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';

/**
 * Thin wrapper around expo-audio recording for chat voice messages. Handles the
 * microphone permission + audio-mode setup, exposes `start`/`stop`, and reports
 * `isRecording` reactively. `stop()` resolves to the recorded file URI (or null).
 */
export function useVoiceRecorder() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder);

  const start = useCallback(async (): Promise<boolean> => {
    const perm = await AudioModule.requestRecordingPermissionsAsync();
    if (!perm.granted) return false;
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    return true;
  }, [recorder]);

  const stop = useCallback(async (): Promise<string | null> => {
    try {
      await recorder.stop();
    } catch {
      // ignore stop errors; we still return whatever uri we have
    }
    await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
    return recorder.uri ?? null;
  }, [recorder]);

  return { start, stop, isRecording: state.isRecording };
}

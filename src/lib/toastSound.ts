/**
 * Plays a short, gentle chime when an in-app toast appears. Best-effort and
 * respectful of the device ringer (no silent-mode override). `expo-audio` ships
 * in the build, so this stays OTA-safe; any failure is swallowed (sound is a
 * nicety, never a failure path).
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

let player: AudioPlayer | null = null;
let failed = false;

function getPlayer(): AudioPlayer | null {
  if (player || failed) return player;
  try {
    player = createAudioPlayer(require('../../assets/sounds/toast.wav'));
    player.volume = 0.7;
  } catch {
    failed = true;
    player = null;
  }
  return player;
}

export function playToastSound(): void {
  try {
    const p = getPlayer();
    if (!p) return;
    // Rewind so rapid, back-to-back toasts each get the full chime.
    void p.seekTo(0);
    p.play();
  } catch {
    /* ignore */
  }
}

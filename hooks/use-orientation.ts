import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect } from 'react';

export function useLockOrientation(
  orientation: ScreenOrientation.OrientationLock
) {
  useEffect(() => {
    ScreenOrientation.lockAsync(orientation).catch(() => {});
    return () => {
      ScreenOrientation.unlockAsync().catch(() => {});
    };
  }, [orientation]);
}

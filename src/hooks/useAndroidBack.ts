import { useEffect, useRef } from "react";
import { BackHandler } from "react-native";

/**
 * Android's back button or gesture. Return true when it was handled; false
 * passes it on, in the end to the system, which leaves the app.
 * iPhones have no back button, so there it never fires.
 */
export function useAndroidBack(onBack: () => boolean): void {
  const latest = useRef(onBack);
  latest.current = onBack;

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () =>
      latest.current(),
    );
    return () => subscription.remove();
  }, []);
}

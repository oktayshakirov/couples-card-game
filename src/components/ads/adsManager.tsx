import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import {
  showInterstitial,
  initializeInterstitial,
  cleanupInterstitialAd,
} from "./InterstitialAd";
import { showAppOpenAd, loadAppOpenAd, cleanupAppOpenAd } from "./AppOpenAd";
import { cleanupRewardedAd } from "./RewardedAd";
import { OnboardingService } from "../../contexts/OnboardingContext";
import { areSubscriptionAdsDisabled } from "./adsSubscriptionGate";
import { isOwnScreenOpen } from "./ownScreen";

let MobileAds: any;
try {
  MobileAds = require("react-native-google-mobile-ads").MobileAds;
} catch (error) {}

export async function initializeGoogleMobileAds() {
  if (MobileAds) {
    try {
      await MobileAds().initialize();
    } catch (error) {}
  }
}

let initializationTimeout: NodeJS.Timeout | null = null;
let isInitialized = false;
let initializationPromise: Promise<void> | null = null;

export async function initializeGlobalAds(force = false) {
  if (areSubscriptionAdsDisabled()) {
    return;
  }
  if (isInitialized && !force && initializationPromise) {
    return initializationPromise;
  }

  if (initializationPromise && !force) {
    return initializationPromise;
  }

  if (isInitialized && !force && typeof __DEV__ !== "undefined" && __DEV__) {
    return Promise.resolve();
  }

  initializationPromise = (async () => {
    if (initializationTimeout) {
      clearTimeout(initializationTimeout);
      initializationTimeout = null;
    }
    await initializeGoogleMobileAds();
    // Load failures are normal (no fill, offline, simulator) — swallow them
    // instead of retrying in a background loop. Screens re-request ads on
    // demand via ensure*Loaded()/show*(), which reload lazily. The previous
    // Promise.all + 5s retry recreated both native ad objects every cycle for
    // the entire session, causing progressive slowdown and device heat.
    await Promise.allSettled([initializeInterstitial(), loadAppOpenAd()]);
    isInitialized = true;
  })();

  return initializationPromise;
}

export function cleanupGlobalAds() {
  if (initializationTimeout) {
    clearTimeout(initializationTimeout);
    initializationTimeout = null;
  }
  initializationPromise = null;
  cleanupInterstitialAd();
  cleanupAppOpenAd();
  cleanupRewardedAd();
  if (globalAdsSubscription) {
    globalAdsSubscription.remove();
    globalAdsSubscription = null;
  }
}

let lastOtherAdShownTime = 0;
const APP_OPEN_AD_COOLDOWN_AFTER_OTHER_ADS_MS = 10000;
const MIN_BACKGROUND_TIME_FOR_APP_OPEN_MS = 3000;

export async function showGlobalInterstitial(): Promise<boolean> {
  if (areSubscriptionAdsDisabled()) {
    return false;
  }
  try {
    await showInterstitial();
    lastOtherAdShownTime = Date.now();
    return true;
  } catch (error) {
    return false;
  }
}

export async function trackRewardedAdShown(): Promise<void> {
  lastOtherAdShownTime = Date.now();
}

let globalAdsSubscription: any = null;

export function useGlobalAds(disableAds?: boolean) {
  const appState = useRef(AppState.currentState);
  const lastAppStateChange = useRef(Date.now());
  const lastAdShownTime = useRef(0);
  // Set only when the app is really left. Pulling down the notifications makes
  // the app "inactive", and that must not bring up a full-screen ad.
  const leftAppAt = useRef<number | null>(null);
  const subscriptionRef = useRef<any>(null);
  const isShowingAppOpenAd = useRef(false);

  useEffect(() => {
    if (disableAds) {
      return;
    }
    if (globalAdsSubscription) {
      globalAdsSubscription.remove();
      globalAdsSubscription = null;
    }

    const subscription = AppState.addEventListener(
      "change",
      async (nextAppState) => {
        const now = Date.now();
        const timeSinceLastChange = now - lastAppStateChange.current;
        const timeSinceLastAd = now - lastAdShownTime.current;
        const timeSinceOtherAd = now - lastOtherAdShownTime;

        if (nextAppState === "background" && !isOwnScreenOpen()) {
          leftAppAt.current = now;
        }

        if (
          appState.current.match(/inactive|background/) &&
          nextAppState === "active"
        ) {
          if (isShowingAppOpenAd.current) {
            return;
          }

          if (Platform.OS === "android") {
            if (timeSinceLastChange < 500) {
              return;
            }

            if (timeSinceLastAd < 2000) {
              return;
            }
          }

          const awayFor = leftAppAt.current ? now - leftAppAt.current : 0;
          leftAppAt.current = null;

          const recentlyShownOtherAd =
            timeSinceOtherAd < APP_OPEN_AD_COOLDOWN_AFTER_OTHER_ADS_MS;

          if (recentlyShownOtherAd) {
            return;
          }

          const wasInBackgroundLongEnough =
            awayFor >= MIN_BACKGROUND_TIME_FOR_APP_OPEN_MS;
          if (!wasInBackgroundLongEnough) {
            return;
          }

          const isOnboardingCompleted =
            await OnboardingService.isOnboardingCompleted();
          if (isOnboardingCompleted) {
            try {
              isShowingAppOpenAd.current = true;
              await showAppOpenAd();
              lastAdShownTime.current = now;
              setTimeout(() => {
                isShowingAppOpenAd.current = false;
              }, 2000);
            } catch (e) {
              isShowingAppOpenAd.current = false;
            }
          }
        }

        lastAppStateChange.current = now;
        appState.current = nextAppState;
      }
    );

    globalAdsSubscription = subscription;
    subscriptionRef.current = subscription;

    return () => {
      if (subscriptionRef.current) {
        subscriptionRef.current.remove();
        subscriptionRef.current = null;
      }
      if (globalAdsSubscription) {
        globalAdsSubscription.remove();
        globalAdsSubscription = null;
      }
    };
  }, [disableAds]);
}

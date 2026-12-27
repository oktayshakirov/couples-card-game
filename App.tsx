import React, { useState, useRef, useEffect, useCallback } from "react";
import { StatusBar } from "expo-status-bar";
import Toast from "react-native-toast-message";
import { OnboardingScreen } from "./src/screens/OnboardingScreen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GameScreen } from "./src/screens/GameScreen";
import { PlayerSetupScreen } from "./src/screens/PlayerSetupScreen";
import { WelcomeBackScreen } from "./src/screens/WelcomeBackScreen";
import { DecksLibraryScreen } from "./src/screens/DecksLibraryScreen";
import { DeckScreen } from "./src/screens/DeckScreen";
import { DeckUnlockedScreen } from "./src/screens/DeckUnlockedScreen";
import { DeckEditorScreen } from "./src/screens/DeckEditorScreen";
import { GameProvider, useGame } from "./src/contexts/GameContext";
import { useCardDeck } from "./src/hooks/useCardDeck";
import { useAndroidBack } from "./src/hooks/useAndroidBack";
import {
  OnboardingProvider,
  OnboardingService,
} from "./src/contexts/OnboardingContext";
import { toastConfig } from "./src/components/Toast";
import { hasSavedPlayers } from "./src/utils/playerStorage";
import { Deck } from "./src/types/deck";
import {
  initializeGlobalAds,
  useGlobalAds,
  cleanupGlobalAds,
} from "./src/components/ads/adsManager";
import { setSubscriptionAdsDisabled } from "./src/components/ads/adsSubscriptionGate";
import CustomSplashScreen from "./src/components/CustomSplashScreen";
import ConsentDialog from "./src/components/ads/ConsentDialog";
import { RevenueCatProvider, useRevenueCat } from "./src/hooks/useRevenueCat";

type Screen =
  | "onboarding"
  | "welcome"
  | "setup"
  | "decks"
  | "deck"
  | "deckUnlocked"
  | "deckEditor"
  | "game";

const AppContent = () => {
  const { isLifetime } = useRevenueCat();
  const {
    gameState,
    updatePlayerInfo,
    isSetupComplete,
    resetPlayers,
    resetGame,
  } = useGame();
  const cardDeck = useCardDeck();
  const [currentScreen, setCurrentScreen] = useState<Screen>("onboarding");
  // The deck being looked at. The one being played is gameDeck: opening a
  // (locked) deck must not swap the deck of the running game.
  const [selectedDeck, setSelectedDeck] = useState<Deck | null>(null);
  const [gameDeck, setGameDeck] = useState<Deck | null>(null);
  const [editingDeck, setEditingDeck] = useState<Deck | null>(null);
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [consentCompleted, setConsentCompleted] = useState(false);
  const [decksVisitKey, setDecksVisitKey] = useState(0);
  const hasGameStartedRef = useRef(false);

  const goToDecksScreen = useCallback(() => {
    setDecksVisitKey((k) => k + 1);
    setCurrentScreen("decks");
  }, []);

  const completeOnboarding = useCallback(() => {
    setCurrentScreen("setup");
  }, []);

  const handleWelcomeContinue = useCallback(() => {
    goToDecksScreen();
  }, [goToDecksScreen]);

  const handleWelcomeEdit = useCallback(() => {
    setCurrentScreen("setup");
  }, []);

  const handleWelcomeStartNew = useCallback(() => {
    resetPlayers();
    setCurrentScreen("setup");
  }, [resetPlayers]);

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  useEffect(() => {
    const checkOnboardingStatus = async () => {
      if (!showSplash) {
        try {
          const isCompleted = await OnboardingService.isOnboardingCompleted();
          if (!isCompleted) {
            setCurrentScreen("onboarding");
          } else if (await hasSavedPlayers()) {
            setCurrentScreen("welcome");
          } else {
            setCurrentScreen("setup");
          }
        } catch (error) {
          setCurrentScreen("onboarding");
        } finally {
          setOnboardingChecked(true);
        }
      }
    };

    if (!showSplash) {
      checkOnboardingStatus();
    }
  }, [showSplash]);

  useEffect(() => {
    setSubscriptionAdsDisabled(isLifetime);
  }, [isLifetime]);

  useGlobalAds(isLifetime);

  const handlePlayerSetupComplete = () => {
    if (isSetupComplete()) {
      goToDecksScreen();
    }
  };

  const handleDeckSelected = (deck: Deck) => {
    setSelectedDeck(deck);
    setCurrentScreen("deck");
  };

  // A new deck is a new game: fresh cards, score and skips.
  const startGame = (deck: Deck) => {
    resetGame();
    cardDeck.startDeck(deck.cards);
    setGameDeck(deck);
    setSelectedDeck(deck);
    setCurrentScreen("game");
    hasGameStartedRef.current = true;
  };

  const handleDeckUnlocked = (deck: Deck) => {
    setSelectedDeck(deck);
    setCurrentScreen("deckUnlocked");
  };

  const handleDeckUnlockedContinue = () => {
    if (selectedDeck) {
      startGame(selectedDeck);
    }
  };

  const handleBackToDecks = () => {
    goToDecksScreen();
    setSelectedDeck(null);
  };

  const handleCreateDeck = () => {
    setEditingDeck(null);
    setCurrentScreen("deckEditor");
  };

  const handleEditDeck = (deck: Deck) => {
    setEditingDeck(deck);
    setCurrentScreen("deckEditor");
  };

  const handleDeckEditorDone = () => {
    setEditingDeck(null);
    setSelectedDeck(null);
    goToDecksScreen();
  };

  const handleBackToSetup = () => {
    if (hasGameStartedRef.current) {
      goToDecksScreen();
    } else {
      setCurrentScreen("setup");
      setSelectedDeck(null);
    }
  };

  const handleEditPlayers = () => {
    setCurrentScreen("setup");
  };

  const handleEditPlayersComplete = () => {
    if (hasGameStartedRef.current) {
      setCurrentScreen("game");
    } else {
      goToDecksScreen();
    }
  };

  const handleBackToDeckLibrary = () => {
    goToDecksScreen();
  };

  const handleCloseSetup = () => {
    if (hasGameStartedRef.current && isSetupComplete()) {
      setCurrentScreen("game");
    }
  };

  const handleCloseDeckLibrary = () => {
    if (hasGameStartedRef.current) {
      setCurrentScreen("game");
    }
  };

  // Same way back as the buttons on the screens. The screens themselves handle
  // the start pages, the deck editor and the running game.
  useAndroidBack(() => {
    if (!onboardingChecked) return false;
    switch (currentScreen) {
      case "setup":
        if (!isSetupComplete()) return false;
        setCurrentScreen(hasGameStartedRef.current ? "game" : "welcome");
        return true;
      case "decks":
        setCurrentScreen(hasGameStartedRef.current ? "game" : "welcome");
        return true;
      case "deck":
      case "deckUnlocked":
        goToDecksScreen();
        return true;
      default:
        return false;
    }
  });

  useEffect(() => {
    let isMounted = true;

    const initAds = async () => {
      if (isMounted) {
        await initializeGlobalAds();
      }
    };

    initAds();

    return () => {
      isMounted = false;
      if (__DEV__) {
        cleanupGlobalAds();
        Toast.hide();
      }
    };
  }, []);

  const renderScreen = () => {
    if (!onboardingChecked) {
      return null;
    }

    switch (currentScreen) {
      case "onboarding":
        return (
          <OnboardingProvider value={{ completeOnboarding }}>
            <OnboardingScreen />
          </OnboardingProvider>
        );
      case "welcome":
        return (
          <WelcomeBackScreen
            player1Info={gameState.player1Info}
            player2Info={gameState.player2Info}
            onContinue={handleWelcomeContinue}
            onEditPlayers={handleWelcomeEdit}
            onStartNew={handleWelcomeStartNew}
          />
        );
      case "setup":
        return (
          <PlayerSetupScreen
            player1Info={gameState.player1Info}
            player2Info={gameState.player2Info}
            onUpdatePlayer1={(info) => updatePlayerInfo(1, info)}
            onUpdatePlayer2={(info) => updatePlayerInfo(2, info)}
            onStartGame={
              hasGameStartedRef.current
                ? handleEditPlayersComplete
                : handlePlayerSetupComplete
            }
            isEditing={hasGameStartedRef.current && isSetupComplete()}
            onClose={handleCloseSetup}
          />
        );
      case "decks":
        return (
          <DecksLibraryScreen
            paywallEntryKey={decksVisitKey}
            onSelectDeck={handleDeckSelected}
            onCreateDeck={handleCreateDeck}
            onBack={hasGameStartedRef.current ? handleBackToSetup : undefined}
            onClose={
              hasGameStartedRef.current ? handleCloseDeckLibrary : undefined
            }
            isEditing={hasGameStartedRef.current}
          />
        );
      case "deck":
        return selectedDeck ? (
          <DeckScreen
            deck={selectedDeck}
            onSelectDeck={startGame}
            onDeckUnlocked={handleDeckUnlocked}
            onEditDeck={handleEditDeck}
            onBack={handleBackToDeckLibrary}
          />
        ) : null;
      case "deckEditor":
        return (
          <DeckEditorScreen
            deck={editingDeck ?? undefined}
            onDone={handleDeckEditorDone}
            onBack={handleDeckEditorDone}
          />
        );
      case "deckUnlocked":
        return selectedDeck ? (
          <DeckUnlockedScreen
            deck={selectedDeck}
            onContinue={handleDeckUnlockedContinue}
          />
        ) : null;
      case "game":
        return gameDeck ? (
          <GameScreen
            selectedDeck={gameDeck}
            cardDeck={cardDeck}
            onBackToSetup={handleBackToSetup}
            onEditPlayers={handleEditPlayers}
            onBackToDecks={handleBackToDeckLibrary}
          />
        ) : null;
      default:
        return null;
    }
  };

  return (
    <>
      <StatusBar style="light" />
      {showSplash ? (
        <CustomSplashScreen
          isVisible={showSplash}
          onAnimationComplete={handleSplashComplete}
        />
      ) : (
        renderScreen()
      )}
      {!showSplash && !consentCompleted && (
        <ConsentDialog onConsentCompleted={() => setConsentCompleted(true)} />
      )}
      <Toast config={toastConfig} />
    </>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <RevenueCatProvider>
        <GameProvider>
          <AppContent />
        </GameProvider>
      </RevenueCatProvider>
    </SafeAreaProvider>
  );
}

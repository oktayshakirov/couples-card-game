import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  MaterialIcons,
  MaterialCommunityIcons,
  Ionicons,
} from "@expo/vector-icons";
import { allDecks } from "../data/decks";
import { Deck } from "../types/deck";
import { getUnlockedDecks, unlockAllDecks } from "../utils/deckStorage";
import {
  addRecentSurprise,
  getRecentSurprises,
  recordSurprise,
} from "../utils/surpriseStorage";
import { pickSurpriseDeck } from "../utils/surprisePicker";
import { getCustomDecks } from "../utils/customDeckStorage";
import {
  getFavoriteCards,
  buildFavoritesDeck,
} from "../utils/favoritesStorage";
import { useRevenueCat } from "../hooks/useRevenueCat";
import { getCustomerInfo, hasLifetimeEntitlement } from "../services/revenueCat";
import { useGame } from "../contexts/GameContext";
import { COLORS } from "../constants/colors";
import { DeckPack } from "../components/DeckPack";
import { ConnectModal } from "../components/ConnectModal";
import { useConnectModal } from "../hooks/useConnectModal";
import { scale, verticalScale, moderateScale } from "react-native-size-matters";
import { hexToRgba } from "../utils/colorUtils";

const getCardDimensions = (width: number) => {
  const CARDS_PER_ROW = 1;
  const screenPadding = width >= 768 ? 32 : scale(16);
  const gap = scale(16);
  const availableWidth = width - screenPadding * 2;
  const cardWidth = availableWidth;
  const cardHeight = width >= 768 ? scale(220) : scale(200);
  return {
    width: Math.floor(cardWidth),
    height: Math.floor(cardHeight),
    cardsPerRow: CARDS_PER_ROW,
    gap: gap,
    lockIconSize: width >= 768 ? scale(24) : scale(32),
    lockIconBorderRadius: width >= 768 ? scale(12) : scale(16),
    lockIconBorderWidth: width >= 768 ? 1.5 : 2,
    lockIconIconSize: width >= 768 ? 14 : 18,
  };
};

interface DecksLibraryScreenProps {
  /** Bumps on every navigation to this screen (see App `decksVisitKey`) so the paywall flow runs each visit. */
  paywallEntryKey: number;
  onSelectDeck: (deck: Deck) => void;
  onCreateDeck?: () => void;
  onBack?: () => void;
  onClose?: () => void;
  isEditing?: boolean;
}

export const DecksLibraryScreen: React.FC<DecksLibraryScreenProps> = ({
  paywallEntryKey,
  onSelectDeck,
  onCreateDeck,
  onBack,
  onClose,
  isEditing = false,
}) => {
  const { width } = useWindowDimensions();
  const { gameState } = useGame();
  const {
    syncCustomerInfo,
    showPaywallIfNeeded,
    isAvailable,
    loading: rcLoading,
  } = useRevenueCat();
  const [unlockedDecks, setUnlockedDecks] = useState<string[]>([]);
  const [personalDecks, setPersonalDecks] = useState<Deck[]>([]);
  const [connectVisible, setConnectVisible] = useState(false);
  const [activeTab, setActiveTab] = useState<"app" | "personal">("app");
  const [deckFilter, setDeckFilter] = useState<"all" | "classic" | "spicy">(
    "all"
  );
  const [recentSurprises, setRecentSurprises] = useState<string[]>([]);

  const cardDimensions = useMemo(() => getCardDimensions(width), [width]);

  const sortedAppDecks = useMemo(() => {
    return [...allDecks].sort((a, b) => {
      const aIsUnlocked = unlockedDecks.includes(a.id) || !!a.isDefault;
      const bIsUnlocked = unlockedDecks.includes(b.id) || !!b.isDefault;

      // Unlocked decks first (return -1), then locked decks (return 1)
      if (aIsUnlocked && !bIsUnlocked) return -1;
      if (!aIsUnlocked && bIsUnlocked) return 1;
      return 0; // Keep original order for same unlock status
    });
  }, [unlockedDecks]);

  const visibleAppDecks = useMemo(() => {
    if (deckFilter === "all") {
      return sortedAppDecks;
    }
    const wantSpicy = deckFilter === "spicy";
    return sortedAppDecks.filter((deck) => Boolean(deck.nsfw) === wantSpicy);
  }, [sortedAppDecks, deckFilter]);

  const handleSurprise = useCallback(() => {
    const isPlayable = (deck: Deck) =>
      unlockedDecks.includes(deck.id) || !!deck.isDefault;
    // Only surprise players with decks they can actually play right now, and
    // respect the active filter — unless that leaves nothing, then fall back to
    // any playable deck.
    const pool = visibleAppDecks.filter(isPlayable);
    const effectivePool =
      pool.length > 0 ? pool : sortedAppDecks.filter(isPlayable);
    const pick = pickSurpriseDeck(effectivePool, recentSurprises);
    if (!pick) {
      return;
    }
    // This screen unmounts as soon as a deck is selected, so the history has to
    // be persisted rather than kept in state alone.
    setRecentSurprises((prev) => addRecentSurprise(prev, pick.id));
    void recordSurprise(pick.id);
    onSelectDeck(pick);
  }, [
    visibleAppDecks,
    sortedAppDecks,
    unlockedDecks,
    recentSurprises,
    onSelectDeck,
  ]);

  const loadUnlockedDecks = useCallback(async () => {
    const unlocked = await getUnlockedDecks();
    setUnlockedDecks(unlocked);
  }, []);

  const loadPersonalDecks = useCallback(async () => {
    const [favorites, customDecks] = await Promise.all([
      getFavoriteCards(),
      getCustomDecks(),
    ]);
    // Always show the favorites deck (even when empty) so players discover the
    // feature; DeckScreen blocks playing it until it has cards.
    const decks: Deck[] = [buildFavoritesDeck(favorites), ...customDecks];
    setPersonalDecks(decks);
  }, []);

  const connectModalProps = useConnectModal(loadUnlockedDecks);

  useEffect(() => {
    loadUnlockedDecks();
  }, [loadUnlockedDecks]);

  // Reload on every visit: the screen unmounts on each pick, so storage is the
  // only place the Surprise Me history survives.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const recent = await getRecentSurprises();
      if (!cancelled) {
        setRecentSurprises(recent);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [paywallEntryKey]);

  // Reload on every visit (paywallEntryKey bumps) so decks created/edited in
  // the editor and cards favorited in-game show up immediately.
  useEffect(() => {
    loadPersonalDecks();
  }, [loadPersonalDecks, paywallEntryKey]);

  useEffect(() => {
    if (!isAvailable || rcLoading) {
      return;
    }
    let cancelled = false;
    (async () => {
      const { customerInfo, error: infoErr } = await getCustomerInfo();
      if (cancelled || infoErr?.code === "NOT_CONFIGURED") {
        return;
      }
      if (hasLifetimeEntitlement(customerInfo)) {
        await unlockAllDecks();
        await loadUnlockedDecks();
        await syncCustomerInfo();
        return;
      }
      await showPaywallIfNeeded(true);
      if (cancelled) {
        return;
      }
      const after = await getCustomerInfo();
      if (hasLifetimeEntitlement(after.customerInfo)) {
        await unlockAllDecks();
        await loadUnlockedDecks();
        await syncCustomerInfo();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    paywallEntryKey,
    isAvailable,
    rcLoading,
    syncCustomerInfo,
    showPaywallIfNeeded,
    loadUnlockedDecks,
  ]);

  const handleDeckPress = (deck: Deck) => {
    onSelectDeck(deck);
  };

  const player1Name = gameState.player1Info.name || "Player 1";
  const player2Name = gameState.player2Info.name || "Player 2";
  const player1Avatar = gameState.player1Info.avatar;
  const player2Avatar = gameState.player2Info.avatar;
  const player1Color = gameState.player1Info.color;
  const player2Color = gameState.player2Info.color;

  const stylesMemo = useMemo(() => createStyles(width), [width]);

  return (
    <SafeAreaView style={stylesMemo.container} edges={["top", "bottom"]}>
      <View style={stylesMemo.header}>
        <View style={stylesMemo.topBar}>
          {onBack && !isEditing ? (
            <TouchableOpacity
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={stylesMemo.headerButton}
              activeOpacity={0.7}
            >
              <MaterialIcons
                name="arrow-back"
                size={24}
                color={COLORS.primary}
              />
            </TouchableOpacity>
          ) : (
            <View style={stylesMemo.headerSpacer} />
          )}

          <View style={stylesMemo.headerActions}>
            <TouchableOpacity
              style={stylesMemo.headerButton}
              onPress={() => setConnectVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Settings"
              activeOpacity={0.7}
            >
              <Ionicons
                name="settings-outline"
                size={24}
                color={COLORS.primary}
              />
            </TouchableOpacity>
            {isEditing && onClose && (
              <TouchableOpacity
                style={stylesMemo.headerButton}
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close"
                activeOpacity={0.7}
              >
                <MaterialIcons
                  name="close"
                  size={24}
                  color={COLORS.text.primary}
                />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={stylesMemo.titleContainer}>
          <View style={stylesMemo.titleRow}>
            <View style={stylesMemo.playerNameContainer}>
              <View
                style={[
                  stylesMemo.avatarContainer,
                  {
                    backgroundColor: hexToRgba(player1Color, 0.15),
                    borderColor: player1Color,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={player1Avatar as any}
                  size={moderateScale(width >= 768 ? 12 : 16)}
                  color={player1Color}
                />
              </View>
              <Text style={[stylesMemo.title, { color: player1Color }]}>
                {player1Name}
              </Text>
            </View>
            <Text style={stylesMemo.ampersand}>&</Text>
            <View style={stylesMemo.playerNameContainer}>
              <View
                style={[
                  stylesMemo.avatarContainer,
                  {
                    backgroundColor: hexToRgba(player2Color, 0.15),
                    borderColor: player2Color,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={player2Avatar as any}
                  size={moderateScale(width >= 768 ? 12 : 16)}
                  color={player2Color}
                />
              </View>
              <Text style={[stylesMemo.title, { color: player2Color }]}>
                {player2Name}
              </Text>
            </View>
          </View>
          <Text style={stylesMemo.subtitle}>Choose a Deck</Text>
          {activeTab === "app" && (
            <TouchableOpacity
              style={stylesMemo.surpriseButton}
              onPress={handleSurprise}
              activeOpacity={0.8}
            >
              <MaterialIcons
                name="shuffle"
                size={moderateScale(16)}
                color={COLORS.primary}
              />
              <Text style={stylesMemo.surpriseButtonText}>Surprise Me</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={stylesMemo.tabBar}>
          <TouchableOpacity
            style={[
              stylesMemo.tabButton,
              activeTab === "app" && stylesMemo.tabButtonActive,
            ]}
            onPress={() => setActiveTab("app")}
            activeOpacity={0.7}
          >
            <MaterialIcons
              name="style"
              size={moderateScale(16)}
              color={
                activeTab === "app" ? COLORS.primary : COLORS.text.secondary
              }
            />
            <Text
              style={[
                stylesMemo.tabText,
                activeTab === "app" && stylesMemo.tabTextActive,
              ]}
            >
              Decks
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              stylesMemo.tabButton,
              activeTab === "personal" && stylesMemo.tabButtonActive,
            ]}
            onPress={() => setActiveTab("personal")}
            activeOpacity={0.7}
          >
            <MaterialIcons
              name="favorite"
              size={moderateScale(16)}
              color={
                activeTab === "personal"
                  ? COLORS.primary
                  : COLORS.text.secondary
              }
            />
            <Text
              style={[
                stylesMemo.tabText,
                activeTab === "personal" && stylesMemo.tabTextActive,
              ]}
            >
              Your Decks
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === "app" && (
          <View style={stylesMemo.filterRow}>
            {(["all", "classic", "spicy"] as const).map((filter) => (
              <TouchableOpacity
                key={filter}
                style={[
                  stylesMemo.filterChip,
                  deckFilter === filter && stylesMemo.filterChipActive,
                ]}
                onPress={() => setDeckFilter(filter)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    stylesMemo.filterChipText,
                    deckFilter === filter && stylesMemo.filterChipTextActive,
                  ]}
                >
                  {filter === "all"
                    ? "All"
                    : filter === "classic"
                    ? "Classic"
                    : "Spicy"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      <ConnectModal
        visible={connectVisible}
        onClose={() => setConnectVisible(false)}
        {...connectModalProps}
      />

      <ScrollView
        style={stylesMemo.scrollView}
        contentContainerStyle={stylesMemo.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={stylesMemo.cardsGrid}>
          {activeTab === "app" ? (
            visibleAppDecks.map((deck) => {
              const isUnlocked =
                unlockedDecks.includes(deck.id) || !!deck.isDefault;
              return (
                <DeckPack
                  key={deck.id}
                  deck={deck}
                  isUnlocked={isUnlocked}
                  onPress={handleDeckPress}
                  cardDimensions={cardDimensions}
                />
              );
            })
          ) : (
            <>
              {onCreateDeck && (
                <TouchableOpacity
                  style={stylesMemo.createDeckCard}
                  onPress={onCreateDeck}
                  activeOpacity={0.85}
                >
                  <View style={stylesMemo.createDeckIcon}>
                    <MaterialIcons
                      name="add"
                      size={moderateScale(24)}
                      color={COLORS.primary}
                    />
                  </View>
                  <View style={stylesMemo.createDeckTextContainer}>
                    <Text style={stylesMemo.createDeckTitle}>
                      Create Your Own Deck
                    </Text>
                    <Text style={stylesMemo.createDeckSubtitle}>
                      Write truths and dares just for you two
                    </Text>
                  </View>
                </TouchableOpacity>
              )}
              {personalDecks.map((deck) => (
                <DeckPack
                  key={deck.id}
                  deck={deck}
                  isUnlocked
                  onPress={handleDeckPress}
                  cardDimensions={cardDimensions}
                />
              ))}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (width: number) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: COLORS.background,
    },
    header: {
      paddingHorizontal: width >= 768 ? 32 : scale(16),
      paddingVertical: verticalScale(14),
    },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: scale(8),
    },
    headerButton: {
      width: scale(40),
      height: scale(40),
      borderRadius: scale(20),
      backgroundColor: "rgba(255,255,255,0.1)",
      alignItems: "center",
      justifyContent: "center",
    },
    headerSpacer: {
      width: scale(40),
      height: scale(40),
    },
    titleContainer: {
      alignItems: "center",
      gap: verticalScale(4),
      marginTop: verticalScale(12),
    },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: scale(6),
      flexWrap: "wrap",
    },
    playerNameContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: scale(4),
    },
    avatarContainer: {
      width: width >= 768 ? scale(22) : scale(26),
      height: width >= 768 ? scale(22) : scale(26),
      borderRadius: width >= 768 ? scale(11) : scale(13),
      borderWidth: 2,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      fontSize: moderateScale(18),
      fontWeight: "700",
    },
    ampersand: {
      fontSize: moderateScale(18),
      fontWeight: "700",
      color: COLORS.primary,
    },
    subtitle: {
      fontSize: moderateScale(20),
      fontWeight: "700",
      color: COLORS.text.primary,
    },
    surpriseButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: scale(6),
      marginTop: verticalScale(8),
      paddingHorizontal: scale(16),
      paddingVertical: verticalScale(7),
      borderRadius: scale(20),
      backgroundColor: hexToRgba(COLORS.primary, 0.12),
      borderWidth: 1,
      borderColor: hexToRgba(COLORS.primary, 0.35),
    },
    surpriseButtonText: {
      fontSize: moderateScale(13),
      fontWeight: "700",
      color: COLORS.primary,
      letterSpacing: 0.3,
    },
    filterRow: {
      flexDirection: "row",
      justifyContent: "center",
      gap: scale(8),
      marginTop: verticalScale(10),
    },
    filterChip: {
      paddingHorizontal: scale(16),
      paddingVertical: verticalScale(6),
      borderRadius: scale(16),
      backgroundColor: "rgba(255,255,255,0.05)",
      borderWidth: 1,
      borderColor: "transparent",
    },
    filterChipActive: {
      backgroundColor: hexToRgba(COLORS.primary, 0.18),
      borderColor: hexToRgba(COLORS.primary, 0.4),
    },
    filterChipText: {
      fontSize: moderateScale(12),
      fontWeight: "600",
      color: COLORS.text.secondary,
      letterSpacing: 0.3,
    },
    filterChipTextActive: {
      color: COLORS.primary,
      fontWeight: "700",
    },
    tabBar: {
      flexDirection: "row",
      marginTop: verticalScale(14),
      backgroundColor: "rgba(255,255,255,0.05)",
      borderRadius: scale(14),
      padding: scale(4),
      gap: scale(4),
    },
    tabButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: scale(6),
      paddingVertical: verticalScale(9),
      borderRadius: scale(11),
    },
    tabButtonActive: {
      backgroundColor: hexToRgba(COLORS.primary, 0.18),
      borderWidth: 1,
      borderColor: hexToRgba(COLORS.primary, 0.4),
    },
    tabText: {
      fontSize: moderateScale(13),
      fontWeight: "600",
      color: COLORS.text.secondary,
      letterSpacing: 0.3,
    },
    tabTextActive: {
      color: COLORS.primary,
      fontWeight: "700",
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: width >= 768 ? 32 : scale(16),
      paddingBottom: verticalScale(28),
    },
    cardsGrid: {
      width: "100%",
    },
    createDeckCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: scale(14),
      borderRadius: scale(24),
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: hexToRgba(COLORS.primary, 0.5),
      backgroundColor: hexToRgba(COLORS.primary, 0.05),
      padding: width >= 768 ? scale(20) : scale(18),
      marginBottom: scale(16),
    },
    createDeckIcon: {
      width: scale(48),
      height: scale(48),
      borderRadius: scale(24),
      backgroundColor: hexToRgba(COLORS.primary, 0.15),
      borderWidth: 1.5,
      borderColor: hexToRgba(COLORS.primary, 0.35),
      alignItems: "center",
      justifyContent: "center",
    },
    createDeckTextContainer: {
      flex: 1,
    },
    createDeckTitle: {
      fontSize: moderateScale(17),
      fontWeight: "700",
      color: COLORS.text.primary,
    },
    createDeckSubtitle: {
      fontSize: moderateScale(12),
      color: COLORS.text.secondary,
      marginTop: verticalScale(2),
    },
  });

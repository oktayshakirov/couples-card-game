import React, { useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  ScrollView,
  Image,
  TouchableOpacity,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { hexToRgba } from "../utils/colorUtils";
import { COLORS } from "../constants/colors";
import { Badge } from "./Badge";
import { DareTimer, parseDareDurationSeconds } from "./DareTimer";

import { scale, verticalScale, moderateScale } from "react-native-size-matters";

interface SwipeCardProps {
  truth: string;
  dare: string;
  player1Name: string;
  player2Name: string;
  currentPlayer: 1 | 2;
  currentPlayerColor: string;
  blurred?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
}

const SwipeCardComponent: React.FC<SwipeCardProps> = ({
  truth,
  dare,
  player1Name,
  player2Name,
  currentPlayer,
  currentPlayerColor,
  blurred = false,
  isFavorite = false,
  onToggleFavorite,
}) => {
  const dimensions = useMemo(() => Dimensions.get("window"), []);
  const { width, height } = dimensions;

  const getCurrentPlayerName = useCallback(
    () => (currentPlayer === 1 ? player1Name : player2Name),
    [currentPlayer, player1Name, player2Name]
  );
  const getOtherPlayerName = useCallback(
    () => (currentPlayer === 1 ? player2Name : player1Name),
    [currentPlayer, player1Name, player2Name]
  );

  const formattedTruth = useMemo(
    () =>
      truth
        .replace(/{player1}/g, getCurrentPlayerName())
        .replace(/{player2}/g, getOtherPlayerName()),
    [truth, getCurrentPlayerName, getOtherPlayerName]
  );
  const formattedDare = useMemo(
    () =>
      dare
        .replace(/{player1}/g, getCurrentPlayerName())
        .replace(/{player2}/g, getOtherPlayerName()),
    [dare, getCurrentPlayerName, getOtherPlayerName]
  );

  const calculateFontSize = useCallback((text: string, isTablet: boolean) => {
    const baseSize = isTablet ? 24 : isShortScreen(height) ? 18 : 20;
    const minSize = isTablet ? 16 : isShortScreen(height) ? 13 : 14;

    const charCount = text.length;

    if (charCount > 120) {
      return Math.max(minSize, baseSize * 0.7);
    } else if (charCount > 90) {
      return Math.max(minSize, baseSize * 0.8);
    } else if (charCount > 60) {
      return Math.max(minSize, baseSize * 0.9);
    } else if (charCount > 40) {
      return Math.max(minSize, baseSize * 0.95);
    }

    return baseSize;
  }, [height]);

  const truthFontSize = useMemo(
    () => calculateFontSize(formattedTruth, width >= 768),
    [formattedTruth, calculateFontSize, width]
  );

  const dareFontSize = useMemo(
    () => calculateFontSize(formattedDare, width >= 768),
    [formattedDare, calculateFontSize, width]
  );

  const dareTimerSeconds = useMemo(
    () => parseDareDurationSeconds(formattedDare),
    [formattedDare]
  );

  const stylesMemo = useMemo(
    () => createStyles(width, height, truthFontSize, dareFontSize),
    [width, height, truthFontSize, dareFontSize]
  );

  return (
    <View style={stylesMemo.cardContainer}>
      <View style={[stylesMemo.card, blurred && stylesMemo.blurredCard]}>
        <ScrollView
          style={stylesMemo.scrollView}
          contentContainerStyle={stylesMemo.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={stylesMemo.cardGradient}>
            <View style={stylesMemo.truthSection}>
              <View style={stylesMemo.sectionHeader}>
                <View style={stylesMemo.swipeHint}>
                  <Text
                    style={[
                      stylesMemo.swipeArrow,
                      { color: currentPlayerColor },
                    ]}
                  >
                    ←
                  </Text>
                  <Text
                    style={[
                      stylesMemo.swipeHintText,
                      { color: currentPlayerColor },
                    ]}
                  >
                    swipe left
                  </Text>
                </View>
                <Badge
                  icon="chat"
                  iconType="material"
                  text="TRUTH"
                  iconColor={COLORS.accent.blue}
                />
              </View>
              <View style={stylesMemo.textContent}>
                <Text
                  style={[
                    stylesMemo.truthText,
                    { color: currentPlayerColor, fontSize: truthFontSize },
                  ]}
                >
                  {formattedTruth}
                </Text>
              </View>
            </View>

            <View style={stylesMemo.divider}>
              <View
                style={[
                  stylesMemo.dividerLine,
                  { backgroundColor: hexToRgba(currentPlayerColor, 0.4) },
                ]}
              />
              <Image
                source={require("../../assets/images/icon-simple.png")}
                style={stylesMemo.dividerIcon}
                resizeMode="contain"
              />
              <View
                style={[
                  stylesMemo.dividerLine,
                  { backgroundColor: hexToRgba(currentPlayerColor, 0.4) },
                ]}
              />
            </View>

            <View style={stylesMemo.dareSection}>
              <View style={stylesMemo.sectionHeader}>
                <Badge
                  icon="flame"
                  iconType="ionicons"
                  text="DARE"
                  iconColor={COLORS.accent.red}
                />
                <View style={stylesMemo.swipeHint}>
                  <Text
                    style={[
                      stylesMemo.swipeHintText,
                      { color: currentPlayerColor },
                    ]}
                  >
                    swipe right
                  </Text>
                  <Text
                    style={[
                      stylesMemo.swipeArrow,
                      { color: currentPlayerColor },
                    ]}
                  >
                    →
                  </Text>
                </View>
              </View>
              <View
                style={[
                  stylesMemo.textContent,
                  onToggleFavorite && stylesMemo.aboveFavorite,
                ]}
              >
                <Text
                  style={[
                    stylesMemo.dareText,
                    { color: currentPlayerColor, fontSize: dareFontSize },
                  ]}
                >
                  {formattedDare}
                </Text>
                {dareTimerSeconds !== null && (
                  <DareTimer
                    seconds={dareTimerSeconds}
                    accentColor={currentPlayerColor}
                  />
                )}
              </View>
            </View>
          </View>
        </ScrollView>
        {onToggleFavorite && (
          <TouchableOpacity
            style={stylesMemo.favoriteButton}
            onPress={onToggleFavorite}
            accessibilityRole="button"
            accessibilityLabel={
              isFavorite ? "Remove from favorites" : "Add to favorites"
            }
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            activeOpacity={0.7}
          >
            <MaterialIcons
              name={isFavorite ? "favorite" : "favorite-border"}
              size={moderateScale(20)}
              color={isFavorite ? COLORS.accent.red : COLORS.text.secondary}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

export const SwipeCard = React.memo(SwipeCardComponent);

// iPhone SE and small Androids: with the banner ad there is little room left.
const isShortScreen = (height: number) => height > 0 && height < 700;

const createStyles = (
  width: number,
  height: number,
  truthFontSize: number,
  dareFontSize: number
) =>
  StyleSheet.create({
    cardContainer: {
      width: width >= 768 ? width * 0.75 : width * 0.92,
      height: width >= 768 ? height * 0.5 : height * 0.55,
      borderRadius: scale(32),
      alignSelf: "center",
    },
    card: {
      flex: 1,
      backgroundColor: COLORS.background,
      borderRadius: scale(36),
      borderWidth: 2.5,
      borderColor: hexToRgba(COLORS.primary, 0.35),
      overflow: "hidden",
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      minHeight: "100%",
    },
    cardGradient: {
      flex: 1,
      backgroundColor: COLORS.background,
      borderRadius: scale(36),
      padding: scale(24),
      borderWidth: 1.5,
      borderColor: hexToRgba(COLORS.primary, 0.25),
      minHeight: "100%",
    },
    blurredCard: {
      opacity: 0.3,
    },
    truthSection: {
      flex: 1,
      justifyContent: "flex-start",
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      width: "100%",
      marginBottom: verticalScale(isShortScreen(height) ? 4 : 8),
      flexShrink: 0,
    },
    textContent: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      width: "100%",
    },
    // Keeps the last line out from under the heart button.
    aboveFavorite: {
      paddingBottom: scale(22),
    },
    truthText: {
      fontWeight: "700",
      lineHeight: truthFontSize * 1.3,
      textAlign: "center",
      textShadowColor: "rgba(0, 0, 0, 0.3)",
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 2,
      width: "100%",
    },
    divider: {
      flexDirection: "row",
      alignItems: "center",
      marginVertical: verticalScale(isShortScreen(height) ? 4 : 8),
      flexShrink: 0,
      zIndex: 1,
    },
    dividerLine: {
      flex: 1,
      height: 2.5,
      borderRadius: 1,
    },
    dividerIcon: {
      width: moderateScale(width >= 768 ? 64 : isShortScreen(height) ? 40 : 56),
      height: moderateScale(width >= 768 ? 64 : isShortScreen(height) ? 40 : 56),
      marginHorizontal: scale(12),
    },
    dareSection: {
      flex: 1,
      justifyContent: "flex-start",
    },
    dareText: {
      fontWeight: "600",
      lineHeight: dareFontSize * 1.3,
      textAlign: "center",
      fontStyle: "italic",
      textShadowColor: "rgba(0, 0, 0, 0.4)",
      textShadowOffset: { width: 0, height: 2 },
      textShadowRadius: 3,
      letterSpacing: 0.2,
      width: "100%",
    },
    swipeHint: {
      flexDirection: "row",
      alignItems: "center",
      gap: scale(6),
      opacity: 0.5,
      flexShrink: 0,
    },
    swipeArrow: {
      fontSize: moderateScale(20),
      fontWeight: "600",
    },
    swipeHintText: {
      fontSize: moderateScale(12),
      fontWeight: "600",
      textTransform: "uppercase",
      letterSpacing: 1,
    },
    favoriteButton: {
      position: "absolute",
      bottom: scale(12),
      right: scale(14),
      width: scale(36),
      height: scale(36),
      borderRadius: scale(18),
      backgroundColor: hexToRgba(COLORS.background, 0.85),
      borderWidth: 1,
      borderColor: hexToRgba(COLORS.primary, 0.3),
      alignItems: "center",
      justifyContent: "center",
    },
  });

const styles = createStyles(0, 0, 20, 20);

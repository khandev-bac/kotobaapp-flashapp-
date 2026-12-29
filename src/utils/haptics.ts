import * as Haptics from 'expo-haptics';

/** Light tick — card flip. */
export function hapticFlip(): void {
  void Haptics.selectionAsync();
}

/** Medium thud — card swiped away. */
export function hapticSwipe(): void {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

/** Success notification — session complete. */
export function hapticSuccess(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

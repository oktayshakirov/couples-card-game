/**
 * Full-screen pages the app opens itself: the buy page and ads.
 *
 * On Android they are separate activities, so React Native reports "background"
 * while one is open, exactly as if the user had left the app. The app open ad
 * asks here first, otherwise closing the buy page or a long video ad would
 * bring up another full-screen ad.
 */
const open = new Set<string>();

export function ownScreenOpened(name: string): void {
  open.add(name);
}

export function ownScreenClosed(name: string): void {
  open.delete(name);
}

export function isOwnScreenOpen(): boolean {
  return open.size > 0;
}

/** Marks the page as open until `show` has finished, also when it fails. */
export async function whileOwnScreen<T>(
  name: string,
  show: () => Promise<T>,
): Promise<T> {
  ownScreenOpened(name);
  try {
    return await show();
  } finally {
    ownScreenClosed(name);
  }
}

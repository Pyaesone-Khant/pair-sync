/**
 * Pixel distance from the bottom edge of the message list considered "at bottom"
 * so incoming partner messages continue auto-scrolling without hijacking manual history reads.
 */
export const AUTO_SCROLL_BOTTOM_THRESHOLD_PX = 120;

export interface ScrollViewportMetrics {
  contentOffsetY: number;
  layoutHeight: number;
  contentHeight: number;
}

export type AutoScrollReason =
  | 'init_or_focus'
  | 'outgoing_message'
  | 'incoming_message'
  | 'content_size_change'
  | 'keyboard_show';

export interface AutoScrollDecisionParams {
  reason: AutoScrollReason;
  messageCount: number;
  isNearBottom: boolean;
  hasCompletedInitialScroll: boolean;
}

export interface AutoScrollDecision {
  shouldScroll: boolean;
  animated: boolean;
}

/**
 * Returns true when the list is too short to scroll or currently scrolled within
 * {@link threshold} pixels of the latest message.
 */
export function isScrollNearBottom(
  { contentOffsetY, layoutHeight, contentHeight }: ScrollViewportMetrics,
  threshold: number = AUTO_SCROLL_BOTTOM_THRESHOLD_PX
): boolean {
  if (contentHeight <= layoutHeight) {
    return true;
  }
  const distanceFromBottom = contentHeight - (contentOffsetY + layoutHeight);
  return distanceFromBottom <= threshold;
}

/**
 * Pure policy governing when Chat should scroll to the latest message and whether
 * that jump should animate (instant on first hydration, smooth once mounted).
 */
export function decideAutoScroll({
  reason,
  messageCount,
  isNearBottom,
  hasCompletedInitialScroll,
}: AutoScrollDecisionParams): AutoScrollDecision {
  if (messageCount <= 0) {
    return { shouldScroll: false, animated: false };
  }

  switch (reason) {
    case 'outgoing_message':
      return { shouldScroll: true, animated: true };
    case 'init_or_focus':
      return { shouldScroll: true, animated: hasCompletedInitialScroll };
    case 'content_size_change':
      if (!hasCompletedInitialScroll) {
        return { shouldScroll: true, animated: false };
      }
      return { shouldScroll: isNearBottom, animated: true };
    case 'incoming_message':
    case 'keyboard_show':
      return { shouldScroll: isNearBottom, animated: true };
  }
}

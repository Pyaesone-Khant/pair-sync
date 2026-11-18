import { describe, expect, it } from 'vitest';
import {
  AUTO_SCROLL_BOTTOM_THRESHOLD_PX,
  decideAutoScroll,
  isScrollNearBottom,
} from './chat-scroll';

describe('chat-scroll pure helpers', () => {
  it('treats short non-scrollable threads and offsets within threshold as near bottom', () => {
    expect(
      isScrollNearBottom({
        contentOffsetY: 0,
        layoutHeight: 600,
        contentHeight: 320,
      })
    ).toBe(true);

    expect(
      isScrollNearBottom({
        contentOffsetY: 1300,
        layoutHeight: 600,
        contentHeight: 2000,
      })
    ).toBe(true); // 2000 - (1300 + 600) = 100 <= 120

    expect(
      isScrollNearBottom({
        contentOffsetY: 1100,
        layoutHeight: 600,
        contentHeight: 2000,
      })
    ).toBe(false); // 2000 - (1100 + 600) = 300 > 120

    expect(
      isScrollNearBottom(
        {
          contentOffsetY: 1100,
          layoutHeight: 600,
          contentHeight: 2000,
        },
        AUTO_SCROLL_BOTTOM_THRESHOLD_PX + 200
      )
    ).toBe(true);
  });

  it('never scrolls when there are no messages', () => {
    expect(
      decideAutoScroll({
        reason: 'outgoing_message',
        messageCount: 0,
        isNearBottom: true,
        hasCompletedInitialScroll: false,
      })
    ).toEqual({ shouldScroll: false, animated: false });
  });

  it('always scrolls animatedly on outgoing messages even if user was reading older history', () => {
    expect(
      decideAutoScroll({
        reason: 'outgoing_message',
        messageCount: 25,
        isNearBottom: false,
        hasCompletedInitialScroll: true,
      })
    ).toEqual({ shouldScroll: true, animated: true });
  });

  it('respects scroll position for incoming messages and keyboard openings', () => {
    expect(
      decideAutoScroll({
        reason: 'incoming_message',
        messageCount: 10,
        isNearBottom: true,
        hasCompletedInitialScroll: true,
      })
    ).toEqual({ shouldScroll: true, animated: true });

    expect(
      decideAutoScroll({
        reason: 'incoming_message',
        messageCount: 10,
        isNearBottom: false,
        hasCompletedInitialScroll: true,
      })
    ).toEqual({ shouldScroll: false, animated: true });

    expect(
      decideAutoScroll({
        reason: 'keyboard_show',
        messageCount: 10,
        isNearBottom: false,
        hasCompletedInitialScroll: true,
      })
    ).toEqual({ shouldScroll: false, animated: true });
  });

  it('anchors non-animated on initial load/content size and animated once initial scroll completes', () => {
    expect(
      decideAutoScroll({
        reason: 'init_or_focus',
        messageCount: 40,
        isNearBottom: true,
        hasCompletedInitialScroll: false,
      })
    ).toEqual({ shouldScroll: true, animated: false });

    expect(
      decideAutoScroll({
        reason: 'content_size_change',
        messageCount: 40,
        isNearBottom: false,
        hasCompletedInitialScroll: false,
      })
    ).toEqual({ shouldScroll: true, animated: false });

    expect(
      decideAutoScroll({
        reason: 'content_size_change',
        messageCount: 41,
        isNearBottom: true,
        hasCompletedInitialScroll: true,
      })
    ).toEqual({ shouldScroll: true, animated: true });

    expect(
      decideAutoScroll({
        reason: 'content_size_change',
        messageCount: 41,
        isNearBottom: false,
        hasCompletedInitialScroll: true,
      })
    ).toEqual({ shouldScroll: false, animated: true });
  });
});

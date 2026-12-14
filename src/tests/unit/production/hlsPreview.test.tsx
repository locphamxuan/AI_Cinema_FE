import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';

const hls = vi.hoisted(() => ({
  supported: true,
  instances: [] as { loadSource: ReturnType<typeof vi.fn>; attachMedia: ReturnType<typeof vi.fn> }[],
}));

vi.mock('hls.js', () => {
  class FakeHls {
    static Events = { ERROR: 'hlsError' };
    static isSupported = () => hls.supported;
    loadSource = vi.fn();
    attachMedia = vi.fn();
    on = vi.fn();
    destroy = vi.fn();
    constructor() {
      hls.instances.push(this);
    }
  }
  return { default: FakeHls };
});

import { HlsPreview } from '@/features/production/components/episode/HlsPreview';

const SRC = 'https://api.example/api/playback/preview/a/master.m3u8?s=preview.u&exp=1&sig=x';

describe('HlsPreview (Content Manager preview player)', () => {
  beforeEach(() => {
    hls.instances.length = 0;
    hls.supported = true;
  });
  afterEach(() => vi.restoreAllMocks());

  it('plays through hls.js even when the browser also reports native HLS (it refuses segments on another origin)', () => {
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
    const { container } = render(<HlsPreview src={SRC} />);
    expect(hls.instances).toHaveLength(1);
    expect(hls.instances[0].loadSource).toHaveBeenCalledWith(SRC);
    expect(container.querySelector('video')?.getAttribute('src')).toBeNull();
  });

  it('falls back to the native player only without Media Source Extensions', () => {
    hls.supported = false;
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
    const { container } = render(<HlsPreview src={SRC} />);
    expect(hls.instances).toHaveLength(0);
    expect(container.querySelector('video')?.getAttribute('src')).toBe(SRC);
  });
});

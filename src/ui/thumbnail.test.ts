// @vitest-environment jsdom
import { pictureToThumbnail } from './thumbnail';

describe('pictureToThumbnail', () => {
  it('refuses SVG, other non-pictures and oversized files before decoding anything', async () => {
    const svg = new File(['<svg onload="alert(1)"/>'], 'x.svg', { type: 'image/svg+xml' });
    await expect(pictureToThumbnail(svg)).rejects.toThrow('Not a supported picture.');
    const text = new File(['hi'], 'x.png', { type: 'text/html' });
    await expect(pictureToThumbnail(text)).rejects.toThrow('Not a supported picture.');
    const big = new File([new Uint8Array(21 * 1024 * 1024)], 'big.png', { type: 'image/png' });
    await expect(pictureToThumbnail(big)).rejects.toThrow('too large');
  });
});

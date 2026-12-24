import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { youTubeEmbedUrl } from './youtube.ts';

const EMBED = 'https://www.youtube-nocookie.com/embed/vWasJP5AlEQ?rel=0';

describe('youTubeEmbedUrl', () => {
  it('accepts the usual ways of writing a video', () => {
    for (const input of [
      'vWasJP5AlEQ',
      'https://www.youtube.com/watch?v=vWasJP5AlEQ&t=10s',
      'https://youtu.be/vWasJP5AlEQ?si=abc',
      'https://m.youtube.com/watch?v=vWasJP5AlEQ',
      'https://www.youtube.com/shorts/vWasJP5AlEQ',
      'https://www.youtube.com/embed/vWasJP5AlEQ',
      'https://www.youtube-nocookie.com/embed/vWasJP5AlEQ?rel=0',
      '  https://youtu.be/vWasJP5AlEQ  ',
    ]) {
      assert.equal(youTubeEmbedUrl(input), EMBED, input);
    }
  });

  it('refuses anything that is not a YouTube video', () => {
    for (const input of [
      undefined,
      null,
      '',
      'https://example.com/watch?v=vWasJP5AlEQ',
      'javascript:alert(1)',
      'https://www.youtube.com/watch?v=bad',
      'https://www.youtube.com/@dibs',
    ]) {
      assert.equal(youTubeEmbedUrl(input), null, String(input));
    }
  });
});

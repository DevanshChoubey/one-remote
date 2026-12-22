import type { TvFrame } from '@/core';
import { createFrameTap } from '@/webos/frameTap';
import { encodeSsap } from '@/webos/ssap';
import { createFakeLan } from '@/webos/testing/fakeLan';
import { createFakeTv } from '@/webos/testing/fakeTv';

const HOST = '192.168.1.23';

describe('frameTap', () => {
  it('never shows the client key in the frames it reports', async () => {
    const tv = createFakeTv({ host: HOST, mac: 'aa:bb:cc:00:11:22', knownKeys: ['secret-key'] });
    const tap = createFrameTap();
    const frames: TvFrame[] = [];
    tap.subscribe((f) => frames.push(f));
    const sock = await tap.wrap(createFakeLan({ tvs: [tv] })).open(`ws://${HOST}:3000`, 1000);
    const replies: string[] = [];
    sock.onMessage((t) => replies.push(t));
    sock.send(
      encodeSsap({
        type: 'register',
        id: 'r1',
        payload: {
          forcePairing: false,
          pairingType: 'PROMPT',
          manifest: {},
          'client-key': 'secret-key',
        },
      }),
    );
    for (let i = 0; i < 5; i++) await Promise.resolve();
    // The socket itself still carries the key both ways.
    expect(tv.frames[0]).toMatchObject({ payload: { 'client-key': 'secret-key' } });
    expect(replies.join('')).toContain('secret-key');
    const shown = frames.map((f) => f.text).join('\n');
    expect(shown).toContain('client-key');
    expect(shown).not.toContain('secret-key');
  });
});

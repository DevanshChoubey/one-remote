import { ProtoWriter, int32, readFields, str, sub } from '@/androidtv/proto';
import { decodePairing, decodeRemote, encodePairing, encodeRemote } from '@/androidtv/messages';

const hex = (b: Uint8Array): string =>
  [...b].map((x) => x.toString(16).padStart(2, '0').toUpperCase()).join(' ');

describe('pairing encoding', () => {
  it('configuration', () =>
    expect(hex(encodePairing({ kind: 'configuration' }))).toBe(
      '08 02 10 C8 01 F2 01 08 0A 04 08 03 10 06 10 01',
    ));

  it('options', () =>
    expect(hex(encodePairing({ kind: 'options' }))).toBe(
      '08 02 10 C8 01 A2 01 08 0A 04 08 03 10 06 18 01',
    ));

  it('pairing request carries atvremote and the client name', () => {
    const req = sub(
      readFields(encodePairing({ kind: 'pairingRequest', clientName: 'One Remote' })),
      10,
    );
    expect(req).toBeDefined();
    expect(str(req!, 1)).toBe('atvremote');
    expect(str(req!, 2)).toBe('One Remote');
  });

  it('secret goes in field 40 as bytes in field 1', () => {
    const body = sub(
      readFields(encodePairing({ kind: 'secret', secret: Uint8Array.of(1, 2, 3) })),
      40,
    );
    expect(body).toBeDefined();
    expect(body!.get(1)?.[0]).toEqual(Uint8Array.of(1, 2, 3));
  });
});

describe('pairing decoding', () => {
  it('a pairing reply with status 402 decodes status 402', () => {
    const b = new ProtoWriter().varint(1, 2).varint(2, 402).message(31, new ProtoWriter()).finish();
    expect(decodePairing(b)).toEqual({ status: 402, msg: { kind: 'configurationAck' } });
  });

  it('a pairing request ack carries the server name', () => {
    const b = new ProtoWriter()
      .varint(1, 2)
      .varint(2, 200)
      .message(11, new ProtoWriter().string(1, 'BRAVIA'))
      .finish();
    expect(decodePairing(b)).toEqual({
      status: 200,
      msg: { kind: 'pairingRequestAck', serverName: 'BRAVIA' },
    });
  });
});

describe('remote encoding', () => {
  it('key DPAD_UP short', () =>
    expect(hex(encodeRemote({ kind: 'key', code: 19, direction: 3 }))).toBe('52 04 08 13 10 03'));

  it('pong echoes val1', () =>
    expect(hex(encodeRemote({ kind: 'pong', val1: 5 }))).toBe('4A 02 08 05'));

  it('text edit carries the counters, the text and a cursor at its end', () => {
    const f = readFields(
      encodeRemote({ kind: 'imeText', imeCounter: 4, fieldCounter: 9, text: 'news' }),
    );
    const edit = sub(f, 21);
    expect(edit).toBeDefined();
    const info = sub(edit!, 3);
    expect(info).toBeDefined();
    const status = sub(info!, 2);
    expect(status).toBeDefined();
    expect(str(status!, 3)).toBe('news');
    // androidtvremote2 sends start = end = the text's length (the cursor after the last character).
    expect(int32(status!, 1)).toBe(4);
    expect(int32(status!, 2)).toBe(4);
  });

  it('counts the cursor in characters, not UTF-16 units', () => {
    const f = readFields(
      encodeRemote({ kind: 'imeText', imeCounter: 1, fieldCounter: 1, text: 'café😀' }),
    );
    const status = sub(sub(sub(f, 21)!, 3)!, 2)!;
    expect(int32(status, 1)).toBe(5);
  });
});

describe('remote decoding', () => {
  it('decodes a ping request', () => {
    const b = new ProtoWriter().message(8, new ProtoWriter().varint(1, 7)).finish();
    expect(decodeRemote(b)).toEqual({ kind: 'ping', val1: 7 });
  });

  it('decodes a start message', () => {
    const b = new ProtoWriter().message(40, new ProtoWriter().bool(1, true)).finish();
    expect(decodeRemote(b)).toEqual({ kind: 'start', started: true });
  });

  it('decodes a volume message', () => {
    const b = new ProtoWriter()
      .message(50, new ProtoWriter().varint(6, 100).varint(7, 23).bool(8, false))
      .finish();
    expect(decodeRemote(b)).toEqual({ kind: 'volume', level: 23, max: 100, muted: false });
  });

  it('decodes a configure message with its device info', () => {
    const info = new ProtoWriter().string(1, 'X1').string(2, 'Sony');
    const b = new ProtoWriter()
      .message(1, new ProtoWriter().varint(1, 103).message(2, info))
      .finish();
    expect(decodeRemote(b)).toEqual({
      kind: 'configure',
      features: 103,
      model: 'X1',
      vendor: 'Sony',
    });
  });

  it('decodes an IME key inject with its app package', () => {
    const b = new ProtoWriter()
      .message(20, new ProtoWriter().message(1, new ProtoWriter().string(12, 'com.netflix.ninja')))
      .finish();
    expect(decodeRemote(b)).toEqual({ kind: 'imeKeyInject', appPackage: 'com.netflix.ninja' });
  });

  it('reads the field counters from an IME key inject, as androidtvremote2 does', () => {
    // remote_ime_key_inject { app_info { counter: 7, app_package }, text_field_status { counter_field: 12 } }
    const b = new ProtoWriter()
      .message(
        20,
        new ProtoWriter()
          .message(1, new ProtoWriter().varint(1, 7).string(12, 'com.google.android.youtube.tv'))
          .message(2, new ProtoWriter().varint(1, 12).string(2, '')),
      )
      .finish();
    expect(decodeRemote(b)).toEqual({
      kind: 'imeKeyInject',
      appPackage: 'com.google.android.youtube.tv',
      imeCounter: 7,
      fieldCounter: 12,
      fieldValue: '',
    });
  });

  it('decodes an IME show request with its field counter', () => {
    const b = new ProtoWriter()
      .message(22, new ProtoWriter().message(2, new ProtoWriter().varint(1, 13)))
      .finish();
    expect(decodeRemote(b)).toEqual({ kind: 'imeShow', fieldCounter: 13, fieldValue: '' });
  });

  it('decodes an IME batch edit', () => {
    const b = new ProtoWriter().message(21, new ProtoWriter().varint(1, 4).varint(2, 9)).finish();
    expect(decodeRemote(b)).toEqual({ kind: 'imeBatchEdit', imeCounter: 4, fieldCounter: 9 });
  });

  it('decodes set-active and error', () => {
    expect(
      decodeRemote(new ProtoWriter().message(2, new ProtoWriter().varint(1, 1)).finish()),
    ).toEqual({ kind: 'setActive' });
    expect(decodeRemote(new ProtoWriter().message(3, new ProtoWriter()).finish())).toEqual({
      kind: 'error',
    });
  });

  it("decodes the TV's own voice payload as the end of speech, with or without a session id", () => {
    // The Airtel box sends this 5-byte message when it heard the end of the speech.
    const b = new ProtoWriter().message(31, new ProtoWriter().varint(1, 1)).finish();
    expect(b).toHaveLength(5);
    expect(decodeRemote(b)).toEqual({ kind: 'voiceHeard', sessionId: 1 });
    expect(decodeRemote(new ProtoWriter().message(31, new ProtoWriter()).finish())).toEqual({
      kind: 'voiceHeard',
      sessionId: 0,
    });
  });

  it('an unknown RemoteMessage field decodes as other', () => {
    const b = new ProtoWriter().message(99, new ProtoWriter().varint(1, 1)).finish();
    expect(decodeRemote(b)).toEqual({ kind: 'other' });
  });

  it('encodes voice begin, payload and end', () => {
    const begin = readFields(encodeRemote({ kind: 'voiceBegin', sessionId: 7 }));
    expect(int32(sub(begin, 30)!, 1)).toBe(7);
    const samples = Uint8Array.from([1, 2, 3, 0, 255]);
    const payload = sub(
      readFields(encodeRemote({ kind: 'voicePayload', sessionId: 7, samples })),
      31,
    )!;
    expect(int32(payload, 1)).toBe(7);
    expect(payload.get(2)?.[0]).toEqual(samples);
    const end = readFields(encodeRemote({ kind: 'voiceEnd', sessionId: 7 }));
    expect(int32(sub(end, 32)!, 1)).toBe(7);
  });

  it('decodes a voice begin with its session id and package', () => {
    const b = new ProtoWriter()
      .message(30, new ProtoWriter().varint(1, 7).string(2, 'com.google.android.katniss'))
      .finish();
    expect(decodeRemote(b)).toEqual({
      kind: 'voiceBegin',
      sessionId: 7,
      packageName: 'com.google.android.katniss',
    });
    expect(
      decodeRemote(new ProtoWriter().message(30, new ProtoWriter().varint(1, 3)).finish()),
    ).toEqual({
      kind: 'voiceBegin',
      sessionId: 3,
    });
  });
});

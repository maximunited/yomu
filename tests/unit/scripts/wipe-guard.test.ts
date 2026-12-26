import { URL as NodeURL } from 'node:url';
import { assertWipeAllowed } from '../../../scripts/lib/wipe-guard';

const REMOTE = 'ep-example-pooler.eu-central-1.aws.neon.tech';
const remoteUrl = `postgresql://user:secret@${REMOTE}/neondb?sslmode=require`;

describe('assertWipeAllowed', () => {
  // jest.setup.js replaces URL with a simplified fake
  const fakeURL = global.URL;
  beforeAll(() => {
    global.URL = NodeURL as unknown as typeof URL;
  });
  afterAll(() => {
    global.URL = fakeURL;
  });

  it.each(['localhost', '127.0.0.1', '[::1]', 'db'])(
    'allows the local host %s',
    (host) => {
      expect(() =>
        assertWipeAllowed(`postgresql://yomu:yomu@${host}:5432/yomu`)
      ).not.toThrow();
    }
  );

  it('refuses another host and names it without the password', () => {
    expect(() => assertWipeAllowed(remoteUrl)).toThrow(REMOTE);
    expect(() => assertWipeAllowed(remoteUrl)).not.toThrow(/secret/);
  });

  it.each([true, '', 'yes', 'neon.tech', 'localhost'])(
    'refuses another host confirmed with %p',
    (confirmed) => {
      expect(() => assertWipeAllowed(remoteUrl, confirmed)).toThrow(
        /Refusing --mode=fresh/
      );
    }
  );

  it('allows another host when its exact name is confirmed', () => {
    expect(() => assertWipeAllowed(remoteUrl, REMOTE)).not.toThrow();
  });

  it.each([`host=${REMOTE}`, `host=localhost&host=${REMOTE}`])(
    'checks the host pg really connects to with ?%s',
    (query) => {
      expect(() =>
        assertWipeAllowed(`postgresql://u:p@localhost/neondb?${query}`)
      ).toThrow(REMOTE);
    }
  );

  it.each([undefined, '', 'not a url'])('refuses the address %p', (url) => {
    expect(() => assertWipeAllowed(url)).toThrow(/could not read/);
  });
});

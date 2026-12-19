import { isDesktopWidth } from '../src/lib/desktop';

describe('bilgisayar ekranı', () => {
  it('yalnızca web ve 1024 piksel üstünde açılır', () => {
    expect(isDesktopWidth('web', 1440)).toBe(true);
    expect(isDesktopWidth('web', 1024)).toBe(true);
    expect(isDesktopWidth('web', 1023)).toBe(false);
    expect(isDesktopWidth('ios', 1366)).toBe(false);
    expect(isDesktopWidth('android', 1280)).toBe(false);
  });
});

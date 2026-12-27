import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig, parseConfig } from '../src/config';

const validEnv: NodeJS.ProcessEnv = {
  NODE_ENV: 'development',
  API_PORT: '4000',
  CORS_ORIGIN: 'http://localhost:5173',
  DATABASE_URL: 'postgresql://ekwalife_dev:change_me_local_only@127.0.0.1:5432/ekwalife',
};

describe('config validation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('parses a valid env and returns a frozen config object', () => {
    const config = parseConfig(validEnv);

    expect(config.NODE_ENV).toBe('development');
    expect(config.API_PORT).toBe(4000);
    expect(config.CORS_ORIGIN).toBe('http://localhost:5173');
    expect(config.DATABASE_URL).toBe(validEnv.DATABASE_URL);
    expect(Object.isFrozen(config)).toBe(true);
  });

  it('applies defaults for NODE_ENV and API_PORT when omitted', () => {
    const config = parseConfig({
      CORS_ORIGIN: 'http://localhost:5173',
      DATABASE_URL: validEnv.DATABASE_URL,
    });

    expect(config.NODE_ENV).toBe('development');
    expect(config.API_PORT).toBe(4000);
  });

  it('fails when DATABASE_URL is missing', () => {
    const { DATABASE_URL: _removed, ...envWithoutDb } = validEnv;

    expect(() => parseConfig(envWithoutDb)).toThrowError(/DATABASE_URL/);
  });

  it('fails when CORS_ORIGIN is "*"', () => {
    expect(() =>
      parseConfig({
        ...validEnv,
        CORS_ORIGIN: '*',
      }),
    ).toThrowError(/CORS_ORIGIN/);
  });

  it('fails when API_PORT is invalid', () => {
    expect(() =>
      parseConfig({
        ...validEnv,
        API_PORT: 'not-a-port',
      }),
    ).toThrowError(/API_PORT/);

    expect(() =>
      parseConfig({
        ...validEnv,
        API_PORT: '70000',
      }),
    ).toThrowError(/API_PORT/);
  });

  it('never includes secret values in error messages or exit logs', () => {
    const fakeSecret = 'super_secret_db_password_999';
    const exitSpy = vi
      .spyOn(process, 'exit')
      .mockImplementation((() => {
        throw new Error('process.exit');
      }) as never);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() =>
      loadConfig({
        ...validEnv,
        DATABASE_URL: `not-a-postgres-url-${fakeSecret}`,
      }),
    ).toThrow('process.exit');

    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    const loggedMessage = String(errorSpy.mock.calls[0][0]);
    expect(loggedMessage).toContain('DATABASE_URL');
    expect(loggedMessage).not.toContain(fakeSecret);
  });
});

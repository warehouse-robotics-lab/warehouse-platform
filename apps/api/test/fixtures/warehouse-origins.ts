export const trustedOrigin = 'https://web.example.test';
export const untrustedOrigin = 'https://untrusted.example.invalid';
export const sessionCookieName = 'warehouse_session';

// ConfigModule.forRoot reads the environment when AppModule is imported.
// Jest isolates these settings to the warehouse suite.
process.env.TRUSTED_ORIGINS = trustedOrigin;

// Supertest connects over HTTP even when the simulated Web Origin is HTTPS.
process.env.SESSION_COOKIE_SECURE = 'false';
process.env.SESSION_COOKIE_NAME = sessionCookieName;
process.env.SESSION_COOKIE_PATH = '/';

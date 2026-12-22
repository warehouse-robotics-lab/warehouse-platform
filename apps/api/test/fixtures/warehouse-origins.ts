export const trustedOrigin = 'https://web.example.test';
export const untrustedOrigin = 'https://untrusted.example.invalid';

// ConfigModule.forRoot reads the environment when AppModule is imported.
// Jest isolates this setting to the warehouse suite.
process.env.TRUSTED_ORIGINS = trustedOrigin;

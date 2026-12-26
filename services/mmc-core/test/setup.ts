process.env.DATABASE_URL ??= 'postgresql://mmc:mmc@localhost:5432/mmc';
process.env.OPENAPI_ENABLED = 'false';
process.env.OIDC_ISSUER ??= 'https://identity.example.invalid/realms/mmc';
process.env.OIDC_JWKS_URL ??= 'https://identity.example.invalid/realms/mmc/protocol/openid-connect/certs';
process.env.OIDC_AUDIENCE ??= 'mmc-api';

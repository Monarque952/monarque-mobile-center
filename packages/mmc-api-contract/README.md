# MMC API contract

Package de types TypeScript généré depuis le contrat OpenAPI V1.

Le fichier `src/generated.d.ts` est généré par `pnpm api:types` depuis
`services/mmc-core/api-contracts/openapi-v1.json`. Il ne doit jamais être modifié
manuellement.

Le frontend et les futurs clients doivent utiliser ce contrat pour les chemins,
paramètres et types de réponse. La logique de permission, de prix, de transition
et de sécurité reste exclusivement côté API.

## Vérification

```bash
pnpm backend:openapi:export
pnpm backend:openapi:validate
pnpm api:types
```

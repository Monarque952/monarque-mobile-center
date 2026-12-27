# B8 — Porte de sortie backend

**Statut : implémentation de la porte en cours de livraison ; frontend toujours bloqué.**

Cette porte vérifie que le backend peut être utilisé et exploité sans interface graphique. Elle ne remplace pas la validation métier, légale ou opérationnelle nécessaire avant une préproduction réelle.

## Preuves automatisées

- Contrat OpenAPI versionné dans `services/mmc-core/api-contracts/openapi-v1.json`.
- Export reproductible par `pnpm backend:openapi:export` et validation par `pnpm backend:openapi:validate`.
- CI vérifie que le contrat commis correspond à l'export produit depuis le code.
- Migrations PostgreSQL exécutées avant les tests dans la CI.
- Tests unitaires et d'intégration positifs et négatifs pour l'identité, les ACL inter-clients, les dossiers, devis, médias privés, messagerie, outbox et SAV.
- API utilisable sans frontend : endpoints HTTP, contrat OpenAPI et tests d'intégration sont les interfaces de référence.
- `x-request-id`, logs structurés de requêtes et métriques Prometheus minimales sur `/health/metrics`.
- Sauvegarde custom PostgreSQL puis restauration dans une base isolée prouvées dans la CI.

## Commandes de vérification

```powershell
pnpm install --frozen-lockfile
pnpm backend:migrate
pnpm backend:openapi:export
pnpm backend:openapi:validate
pnpm backend:typecheck
pnpm backend:lint
pnpm backend:test
pnpm backend:test:integration
pnpm backend:build
```

Sauvegarde manuelle :

```powershell
$env:DATABASE_URL = 'postgresql://...'
.\scripts\db\backup.ps1 -OutputPath backups\mmc.dump
```

Restauration destructive, explicitement protégée :

```powershell
$env:ALLOW_DATABASE_RESTORE = 'true'
.\scripts\db\restore.ps1 -BackupPath backups\mmc.dump
```

## État et limites honnêtes

- La stabilité d'une préproduction déployée n'est pas encore démontrée dans ce dépôt : aucun environnement de préproduction ni parcours réel n'est déclaré stable par cette PR.
- L'activation WhatsApp Business reste reportée. L'adaptateur serveur existe mais aucun secret ou numéro réel n'est stocké dans Git.
- SMTP a été vérifié sans envoi de message ; la délivrabilité réelle, le DNS et la rotation des secrets doivent être qualifiés séparément.
- Les alertes externes, le tracing distribué et le rate limiting partagé nécessitent l'environnement d'exploitation final ; les métriques locales ne sont pas un remplacement d'une plateforme de supervision.
- Le rapport GitHub de dépendances doit rester traité dans une PR dédiée ; B8 ne masque pas les alertes de sécurité existantes.

La porte B8 ne pourra être déclarée pleinement verte qu'après preuve de préproduction stable et revue des alertes de dépendances. Tant que ces éléments manquent, aucune interface frontend ne doit commencer.

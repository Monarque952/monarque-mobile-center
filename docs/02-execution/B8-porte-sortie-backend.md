# B8 — Porte de sortie backend

**Statut : socle local validé ; frontend intégré ; qualification live avant le premier lancement direct restante.**

Cette porte vérifie que le backend peut être utilisé et exploité sans interface graphique. Elle ne remplace pas la validation métier, légale ou opérationnelle nécessaire avant une ouverture publique en production contrôlée.

## Preuves automatisées

- Contrat OpenAPI versionné dans `services/mmc-core/api-contracts/openapi-v1.json`.
- Export reproductible par `pnpm backend:openapi:export` et validation par `pnpm backend:openapi:validate`.
- CI vérifie que le contrat commis correspond à l'export produit depuis le code.
- Migrations PostgreSQL exécutées avant les tests dans la CI.
- Tests unitaires et d'intégration positifs et négatifs pour l'identité, les ACL inter-clients, les dossiers, devis, médias privés, messagerie, outbox et SAV.
- API utilisable sans frontend : endpoints HTTP, contrat OpenAPI et tests d'intégration sont les interfaces de référence.
- `x-request-id`, logs structurés de requêtes et métriques Prometheus minimales sur `/health/metrics`.
- Sauvegarde custom PostgreSQL puis restauration dans une base isolée prouvées dans la CI.
- Audit des dépendances de production sans vulnérabilité connue dans le niveau bloquant CI.
- En-têtes HTTP de sécurité appliqués côté serveur et vérifiés par test.
- Configuration de démarrage validée : OpenAPI doit être désactivée en production et les canaux externes ne peuvent pas être partiellement configurés.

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

Le parcours local reproductible, avec PostgreSQL Docker et tous les tests d'intégration, est disponible via :

```powershell
pnpm local:verify
pnpm local:verify:stop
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

- La stabilité d'une production ouverte au public n'est pas encore démontrée dans ce dépôt : aucun déploiement public ni parcours réel n'est déclaré stable par cette PR.
- L'activation WhatsApp Business reste reportée. L'adaptateur serveur existe mais aucun secret ou numéro réel n'est stocké dans Git.
- SMTP a été vérifié sans envoi de message ; la délivrabilité réelle, le DNS et la rotation des secrets doivent être qualifiés séparément.
- Le rate limiting partagé des routes d'authentification est maintenant fourni localement par PostgreSQL, avec limites atomiques partagées entre les instances du monolithe. La configuration `MMC_TRUST_PROXY=true` ne doit être activée que derrière un proxy maîtrisé.
- Les alertes externes et le tracing distribué restent à qualifier avec l'environnement d'exploitation final ; les métriques locales ne sont pas un remplacement d'une plateforme de supervision.

La porte B8 locale est verte. La porte B8 globale ne pourra être déclarée pleinement verte qu'après preuve du premier lancement contrôlé, qualification des fournisseurs externes et validation des décisions opérationnelles restantes. Le frontend est désormais intégré, mais ne doit être ouvert au public qu'après ces preuves.

# Structure cible du monorepo — backend Full API first

**Statut : structure technique arrêtée pour l'implémentation backend, pas encore créée dans le dépôt.** Le backend Full API est construit et stabilisé avant toute interface.

```text
monarque-mobile-center/
├── apps/
│   ├── storefront-web/       # Site web responsive et PWA — après la porte backend
│   ├── admin-web/            # Poste de travail des équipes MMC
│   ├── ios/                  # Application iOS native — après stabilisation backend
│   ├── android/              # Application Android native — après stabilisation backend
│   └── commerce/             # Instance/configuration Medusa v2, dépendance intacte
├── services/
│   └── mmc-core/             # Monolithe modulaire Full API propriétaire
├── packages/
│   ├── api-contracts/        # OpenAPI et contrats événements versionnés
│   ├── design-tokens/        # Palette, dimensions, typographie (pas de UI cross-native forcée)
│   └── medusa-integration/   # Intégration future via API Medusa supportées
├── infra/
│   ├── local/                # Environnement local reproductible
│   ├── deploy/               # Déploiement versionné, secrets externes
│   └── monitoring/           # Observabilité, alertes et sauvegardes
├── docs/
│   ├── 00-cadrage/
│   ├── 01-architecture/
│   └── 02-execution/
└── README.md
```

## Règles de dépendances

1. Les applications clientes ne contiennent **aucune logique de décision commerciale ou d'autorisation** faisant autorité ; elles consomment les API.
2. **Medusa n'est jamais modifié en amont**. `apps/commerce` sert à installer/configurer le package Medusa et les extensions officielles.
3. `packages/medusa-integration` contient uniquement notre code propre ; tout code tiers installé reste une dépendance versionnée.
4. `services/mmc-core` est le premier produit technique : une Full API testable sans frontend. Il ne lit/écrit pas directement les tables internes Medusa.
5. Le mobile iOS et Android sont deux applications natives indépendantes mais utilisent des contrats API communs.
6. Documentation, secrets, variables d'environnement d'exemple et infrastructure versionnée ; jamais de secrets réels dans Git.
7. L'API et les schémas d'événements doivent être versionnés, avec tests de compatibilité.
8. Tous les dépôts/dossiers sources MMC propriétaires restent séparés des packages open source, avec attribution des licences applicables.

## Décisions prises pour la conception backend

- Monorepo backend d'abord, avec `services/mmc-core` comme déployable principal.
- Node.js 26 LTS, TypeScript strict, NestJS 12.x et `NodeAdapter`.
- PostgreSQL 18, Drizzle et migrations SQL versionnées.
- Module d'identité interne MMC ; aucune dépendance à un fournisseur d'identité ou microservice externe.
- Outbox PostgreSQL et worker interne avant tout broker externe.
- S3 privé/MinIO et médias en quarantaine avant distribution.
- Frontends et Medusa intégrés uniquement après la porte de sortie backend.

Les décisions commerciales, juridiques, de PSP, de distribution mobile et d'hébergement de production restent soumises à leurs preuves externes.

La structure cible ne constitue pas une preuve d'intégration : les outils seront sélectionnés après les premiers essais techniques.

# Structure cible du monorepo — proposition

**Statut : proposition de structure, pas un code existant.** Ne pas créer tous ces dossiers sans nécessité ; construire au fur et à mesure et tester leur intégration.

```text
monarque-mobile-center/
├── apps/
│   ├── storefront-web/       # Site web responsive et PWA (Next.js proposé)
│   ├── admin-web/            # Poste de travail des équipes MMC
│   ├── ios/                  # Application iOS native (SwiftUI proposé)
│   ├── android/              # Application Android native (Kotlin/Compose proposé)
│   └── commerce/             # Instance/configuration Medusa v2, dépendance intacte
├── services/
│   └── mmc-core/             # Backend métier propriétaire, API et données propres
├── packages/
│   ├── api-contracts/        # OpenAPI et contrats événements partagés
│   ├── design-tokens/        # Palette, dimensions, typographie (pas de UI cross-native forcée)
│   └── medusa-integration/   # Intégration/extension propriétaire via API Medusa supportées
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
4. `services/mmc-core` ne lit/écrit pas directement les tables internes Medusa. Les liaisons de références sont explicites.
5. Le mobile iOS et Android sont deux applications natives indépendantes mais utilisent des contrats API communs.
6. Documentation, secrets, variables d'environnement d'exemple et infrastructure versionnée ; jamais de secrets réels dans Git.
7. L'API et les schémas d'événements doivent être versionnés, avec tests de compatibilité.
8. Tous les dépôts/dossiers sources MMC propriétaires restent séparés des packages open source, avec attribution des licences applicables.

## À valider lors de la conception

- Monorepo manager et mécanisme de build.
- Frontière exacte entre extension Medusa et service MMC Core.
- Gestion des comptes entre Medusa et MMC.
- Stratégie PostgreSQL (schemas/instances), migrations et sauvegardes.
- Service temps réel, stockage des vocaux et pièces jointes.
- Environnement de distribution iOS/Android, CI/CD et comptes développeurs.
- Capacités de paiement et notifications disponibles en RDC.

La structure cible ne constitue pas une preuve d'intégration : les outils seront sélectionnés après les premiers essais techniques.

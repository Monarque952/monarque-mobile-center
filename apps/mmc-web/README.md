# MonarQue Mobile Center — Frontend (Next.js 15 App Router)

Frontend web responsive, mobile-first et exportable pour **MonarQue Mobile Center** (services techniques smartphones en RDC : réparations, déblocages légalement autorisés, mises à jour système, diagnostics, devis en USD, messagerie privée, notifications et garantie/SAV).

> **Important :** Ce dépôt ne contient **aucun backend**, aucune base de données, aucun secret et aucun paiement en ligne. Toutes les règles métier (droits, prix, transitions autorisées, archivage, éligibilité SAV) proviennent du contrat REST `/v1`.

---

## Démarrage rapide

```bash
pnpm install
pnpm --filter @mmc/mmc-web dev
```

L'application démarre sur `http://localhost:3000` et s'ouvre par défaut sur le **dashboard client pré-connecté en mode démonstration**, avec accès direct à :
- **Connexion / Session** : `/login`
- **Console interne** : `/admin`
- **Centre de démonstration des états** : `/demo` (ainsi qu'un tiroir discret accessible en bas à gauche sur chaque écran)

Autres scripts disponibles :
```bash
pnpm --filter @mmc/mmc-web build
pnpm --filter @mmc/mmc-web start
pnpm --filter @mmc/mmc-web lint
pnpm --filter @mmc/mmc-web typecheck
```

---

## Variables d'environnement (`.env.example`)

Copiez `.env.example` vers `.env.local` pour configurer l'accès à l'API `/v1` :

| Variable | Défaut | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_BASE_URL` | `""` | Base URL de l'API REST `/v1` (ex. `https://api.monarque.cd`). Si vide, les mocks isolés sont actifs. |
| `NEXT_PUBLIC_USE_MOCKS` | `"true"` | `"false"` pour désactiver les mocks. Une base vide utilise alors les routes relatives `/v1` de la même origine. |
| `NEXT_PUBLIC_API_TIMEOUT_MS` | `12000` | Délai maximal avant affichage de l'état connexion lente + retry. |

Aucun token, mot de passe ou clé API ne doit être placé côté navigateur. MMC émet désormais une session serveur opaque dans un cookie `HttpOnly`; le frontend utilise exclusivement `credentials: 'include'`.

---

## Devise & règles d'affichage

- **USD uniquement (`$`)** pour l'ensemble des devis, totaux et données fictives.
- Aucune conversion automatique USD/CDF et aucun équivalent CDF inventé.
- Identité officielle intégrée depuis le kit SVG : logo horizontal dégradé, emblème compact, favicon, icônes PWA et manifeste dans `public/` ; les chemins sont centralisés dans `lib/design-tokens.ts` (`LOGO_CONFIG`).

---

## Mode démonstration (`/demo` et tiroir discret)

Sans backend connecté, vous pouvez basculer entre :
- **Rôles** : `client`, `technician`, `support`, `admin` (le rôle `technician` déclenche un `403` réel côté adaptateur sur `/admin/messages`).
- **Scénarios HTTP / UI** : `nominal`, `loading`, `slow_retry`, `empty`, `401`, `403`, `404`, `409` (conflit de révision avec rechargement), `422` (validation), `500`, `suspended`, `closed`.

---

## Architecture exportable

- `app/` — Routes App Router (portail client, `/admin/*`, `/login`, `/demo`)
- `components/shell/` — Shell dual-mode (`AppShell`) et `DemoDrawer`
- `components/ui/` — Design system (`primitives.tsx`, `state-views.tsx`)
- `components/features/` — `DossierTimeline`, `QuoteCard` (USD + 409), `MessageThread` (idempotence + quarantaine)
- `public/brand/` — actifs SVG officiels MMC utilisés par le shell responsive
- `lib/design-tokens.ts` — Tokens exportables, `LOGO_CONFIG`, formateurs USD et dates françaises
- `lib/types/openapi-v1.ts` — modèles de présentation et registre d'URLs aligné sur l'API
- `lib/types/api-contract.ts` — raccord compile-time vers `@mmc/api-contract` généré depuis OpenAPI
- `lib/api/` — Configuration, client HTTP typé et façades par domaine (zéro `fetch` dans les composants UI)
- `lib/mocks/` — Jeu de données RDC fictif isolé et adaptateur mock désactivable
- `lib/state/app-provider.tsx` — Contexte session, rôle, scénario démo et région `aria-live`

---

## État de l'intégration API

La couche `lib/api/normalizers.ts` adapte les DTO réels `/v1` vers les modèles de présentation sans fabriquer de droits, prix ou transitions. Le contrôle `pnpm frontend:contract:check` vérifie la présence des routes principales dans l'OpenAPI et interdit les anciennes routes fictives.

En mode réel (`NEXT_PUBLIC_API_BASE_URL` renseignée et `NEXT_PUBLIC_USE_MOCKS="false"`), le provider restaure la session par cookie HttpOnly au démarrage, la connexion exige le mot de passe réel et l'inscription client est disponible depuis `/login`. Les actions de vérification e-mail et de réinitialisation de mot de passe sont disponibles dans l'écran `/auth-actions`. Aucun token ou secret n'est stocké dans le navigateur.

Le shell masque automatiquement les contrôles `/demo`, les boutons de changement de rôle et les libellés de session fictive lorsque le mode réel est actif. Les deux expériences restent ainsi distinctes : démo isolée pour les scénarios UI, API réelle pour l’utilisation métier.

Plan détaillé de construction et de qualification : [plan de complétion frontend V1](../../docs/02-execution/plan-completion-frontend-v1.md). La baseline F0 vérifiable est dans [le registre et la matrice frontend](../../docs/02-execution/frontend-f0-matrix-v1.md).

Limites explicitement restantes avant production :

1. **Authentification réelle** : inscription, connexion, restauration de session, logout, révocation, vérification e-mail et réinitialisation sont intégrés. Le MFA n'est pas dans le périmètre V1.
2. **Historique et actions de dossier** : les routes actuelles renvoient le dossier brut. Les timelines et transitions autorisées restent donc vides jusqu'à l'exposition d'une vue enrichie serveur.
3. **Pièces jointes** : l'upload réel depuis la messagerie est intégré et les fichiers restent en quarantaine jusqu'au scan. Le téléchargement sécurisé, la liste administrative, le nom d'origine et les actions d'autorisation/blocage sont intégrés.
4. **Résolution SAV** : le client interne crée désormais une résolution serveur puis l'accepte ou la refuse via son identifiant réel. Les boutons restent soumis aux permissions de la session interne et aux transitions métier du serveur.
5. **Actif logo officiel** : intégré dans le shell et les métadonnées web ; la composition avancée des devis admin reste une tâche de finition produit.

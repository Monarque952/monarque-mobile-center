/**
 * Point de raccord compile-time avec le contrat OpenAPI canonique du monorepo.
 * Les modèles de présentation restent dans openapi-v1.ts jusqu'à leur mapping
 * explicite vers les schémas générés ; aucune route UI ne peut diverger sans
 * que ce contrat soit mis à jour et vérifié par la CI.
 */
import type { paths } from '@mmc/api-contract';

export type CanonicalApiPaths = paths;

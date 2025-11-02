# Carnet Numérique Sport - Frontend

Application React + Vite pour la gestion de classes sportives et l'intégration Gemini Live.

## Prérequis

- Node.js 18+ et npm
- Compte Supabase configuré (voir backend)
- Clé API Gemini Live

## Installation

```bash
npm install
```

## Configuration

Créez un fichier `.env` à la racine du projet frontend :

```env
VITE_SUPABASE_URL=https://votre-projet.supabase.co
VITE_SUPABASE_ANON_KEY=votre_cle_anon_publique
```

## Développement

```bash
npm run dev
```

L'application sera accessible sur `http://localhost:5173`.

## Build Production

```bash
npm run build
npm run preview
```

## Structure

```
src/
├── config/          # Configuration env
├── hooks/           # Hooks React Query (classes, students, sessions, exports, Gemini)
├── lib/             # Utilitaires (cn, etc.)
├── providers/       # Context providers (Supabase, Auth)
├── types/           # Types TypeScript (database records)
├── ui/
│   ├── components/  # Composants réutilisables (Button, Card, Spinner, PageHeader)
│   ├── layouts/     # Layouts (AuthLayout, ProtectedLayout)
│   └── pages/       # Pages (Dashboard, Classes, LiveSession, Exports, Login, NotFound)
├── App.tsx
├── main.tsx
└── router.tsx
```

## Fonctionnalités

- **Authentification** : Connexion via Supabase Auth, redirection automatique.
- **Gestion classes/élèves** : CRUD complet avec hooks React Query.
- **Session Gemini Live** : Streaming audio/WebSocket, notebook temps réel, persistance transcriptions/évaluations.
- **Exports & Historique** : Génération PDF/CSV, consultation des séances passées.

## Lint & Tests

```bash
npm run lint
npm run test  # À implémenter
```

## Déploiement

Déployez le dossier `dist/` sur Netlify, Vercel ou tout hébergeur statique compatible Vite.

## Support

Consultez la documentation Supabase et Gemini Live pour toute question technique.

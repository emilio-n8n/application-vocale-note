# Carnet Numérique Sport

Application web complète pour enseignants d'EPS : gestion de classes, suivi d'élèves, et analyse en temps réel via Gemini Live avec pipeline RAG.

## Architecture

- **Backend** : Supabase (PostgreSQL + Edge Functions + pgvector)
- **Frontend** : React 18 + Vite + Tailwind CSS + React Query
- **IA** : Gemini Live API + pipeline RAG (embeddings + retrieval)

## Fonctionnalités

1. **Authentification sécurisée** (Supabase Auth + RLS)
2. **Gestion classes & élèves** (CRUD complet)
3. **Sessions Gemini Live** :
   - Streaming audio bidirectionnel (micro ↔ WebSocket)
   - Notebook temps réel (observations prof + réponses Gemini)
   - Contexte RAG enrichi (historique élèves, séances précédentes)
4. **Évaluations & notes** :
   - Sauvegarde automatique transcriptions/résumés
   - Génération évaluations individuelles par élève
5. **Exports** : PDF/CSV des séances et évaluations
6. **Historique** : Consultation séances passées avec filtres

## Installation rapide

### 1. Backend Supabase

```bash
cd backend
# Configurer .env avec SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY
supabase db push  # Appliquer migrations
supabase functions deploy  # Déployer Edge Functions
```

### 2. Frontend

```bash
cd frontend
npm install
# Configurer .env avec VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
npm run dev
```

Accédez à `http://localhost:5173`.

## Configuration

### Variables d'environnement

**Backend** (`.env` racine ou Supabase secrets) :
```env
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=xxx
GEMINI_API_KEY=xxx
GEMINI_API_ENDPOINT=wss://generativelanguage.googleapis.com/...
```

**Frontend** (`frontend/.env`) :
```env
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=xxx
```

### Seed initial (optionnel)

Créez un utilisateur test via Supabase Dashboard > Authentication, puis insérez des classes/élèves via l'interface ou SQL.

## Structure du projet

```
.
├── backend/
│   └── supabase/
│       ├── functions/          # Edge Functions (context-builder, gemini-live-handler, note-processor)
│       │   └── _shared/        # Helpers (client, embedding, context)
│       └── migrations/         # Schema SQL + RLS + triggers
├── frontend/
│   ├── src/
│   │   ├── hooks/              # React Query (classes, students, sessions, exports, Gemini)
│   │   ├── providers/          # Context (Supabase, Auth)
│   │   ├── ui/                 # Composants, layouts, pages
│   │   └── types/              # Types TypeScript
│   ├── package.json
│   └── vite.config.ts
├── .env.example
└── README.md
```

## Utilisation

1. **Connexion** : Utilisez vos identifiants Supabase Auth.
2. **Créer une classe** : Dashboard > Classes > Nouvelle classe.
3. **Ajouter des élèves** : Sélectionnez la classe, ajoutez prénom/nom.
4. **Lancer une session Gemini Live** :
   - Sélectionnez classe + élèves suivis.
   - Cliquez "Démarrer la session".
   - Activez le micro ou saisissez des observations textuelles.
   - Gemini répond en temps réel avec contexte RAG enrichi.
5. **Arrêter & sauvegarder** : Cliquez "Arrêter la session" → transcription + évaluations persistées.
6. **Générer un export** : Exports > Sélectionner session > PDF ou CSV.

## Tests

```bash
cd frontend
npm run lint
# Tests unitaires à implémenter (Vitest recommandé)
```

## Déploiement

- **Backend** : Déjà hébergé sur Supabase (Edge Functions + DB).
- **Frontend** : Build avec `npm run build`, déployez `dist/` sur Netlify/Vercel.

## Sécurité

- RLS activé sur toutes les tables (user_id obligatoire).
- Clés API Gemini stockées côté serveur (Edge Functions).
- Tokens Supabase gérés via `@supabase/ssr` (cookies sécurisés).

## Roadmap

- [ ] Tests automatisés (Vitest + Playwright)
- [ ] Notifications temps réel (Supabase Realtime)
- [ ] Exports avancés (graphiques, statistiques)
- [ ] Mobile app (React Native ou PWA)

## Support

- Documentation Supabase : https://supabase.com/docs
- Gemini Live API : https://ai.google.dev/
- Issues : Ouvrez un ticket GitHub

## Licence

Propriétaire - Usage interne uniquement.

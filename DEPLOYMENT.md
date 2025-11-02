# Guide de déploiement - Carnet Numérique Sport

## Prérequis

- Compte Supabase (gratuit ou Pro)
- Clé API Gemini Live (Google AI Studio)
- Node.js 18+ pour le build frontend
- CLI Supabase installé (`npm install -g supabase`)

## 1. Configuration Supabase

### ✅ Projet déjà configuré automatiquement

**Projet Supabase** : `Carnet Numerique Sport`  
**ID** : `qhpmgltwejbyazcpoyiw`  
**Région** : `eu-west-3`  
**Statut** : `ACTIVE_HEALTHY`  
**URL** : `https://qhpmgltwejbyazcpoyiw.supabase.co`  
**Anon Key** : `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFocG1nbHR3ZWpieWF6Y3BveWl3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjIwNDkxNTIsImV4cCI6MjA3NzYyNTE1Mn0.asyxnTDHEGj_70fDhHH0pZqEWmBLxOBrkVoAndTQgvk`

### 1.1 Base de données

✅ **Tables créées** :
- `classes` (RLS activé, 0 lignes)
- `students` (RLS activé, 0 lignes)
- `live_sessions` (RLS activé, 0 lignes)
- `student_evaluations` (RLS activé, 0 lignes)
- `exports` (RLS activé, 0 lignes)
- `embeddings` (RLS activé, 0 lignes, pgvector)
- `context_cache` (RLS activé, 0 lignes)

✅ **Extensions** : pgcrypto, vector (pgvector)  
✅ **Politiques RLS** : configurées pour toutes les tables  
✅ **Triggers** : `updated_at` sur classes, students, live_sessions, student_evaluations  
✅ **Fonction** : `match_embeddings` pour RAG

### 1.2 Edge Functions

✅ **Functions déployées** :
- `context-builder` : récupération contexte RAG
- `gemini-live-handler` : proxy WebSocket Gemini Live
- `note-processor` : traitement notes/évaluations

### 1.3 Configuration requise

⚠️ **À configurer manuellement** dans Supabase Dashboard > Project Settings > Edge Functions :

```
GEMINI_API_KEY=votre_cle_gemini_api
GEMINI_API_ENDPOINT=wss://generativelanguage.googleapis.com/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent
```

**Obtenir une clé Gemini** : https://aistudio.google.com/app/apikey

## 2. Configuration Frontend

### 2.1 Variables d'environnement

Créez `frontend/.env` avec les valeurs du projet :

```env
VITE_SUPABASE_URL=https://qhpmgltwejbyazcpoyiw.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFocG1nbHR3ZWpieWF6Y3BveWl3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjIwNDkxNTIsImV4cCI6MjA3NzYyNTE1Mn0.asyxnTDHEGj_70fDhHH0pZqEWmBLxOBrkVoAndTQgvk
```

### 2.2 Installation et build

```bash
cd frontend
npm install
npm run build
```

Le dossier `dist/` contient l'application prête pour la production.

### 2.3 Déploiement sur Netlify

#### Via CLI

```bash
npm install -g netlify-cli
netlify login
netlify deploy --prod --dir=dist
```

#### Via Dashboard

1. Connectez votre repo GitHub à Netlify
2. Build command: `npm run build`
3. Publish directory: `dist`
4. Ajoutez les variables d'environnement dans Netlify > Site settings > Environment variables

### 2.4 Déploiement sur Vercel

```bash
npm install -g vercel
vercel --prod
```

Ou via le dashboard Vercel en important votre repo.

## 3. Configuration Auth Supabase

### 3.1 Créer un utilisateur admin

Dans Supabase Dashboard (https://supabase.com/dashboard/project/qhpmgltwejbyazcpoyiw) :
1. Allez dans **Authentication > Users**
2. Cliquez "Add user" > "Create new user"
3. Entrez email + mot de passe
4. ✅ Cochez "Auto Confirm User" pour éviter la validation email en dev

### 3.2 Configurer les redirections

Dans **Authentication > URL Configuration** :
- Site URL: `http://localhost:5173` (dev) ou `https://votre-domaine.com` (prod)
- Redirect URLs: `http://localhost:5173/**` (dev) ou `https://votre-domaine.com/**` (prod)

## 4. Tests post-déploiement

### 4.1 Vérifier l'authentification

1. Accédez à votre app
2. Connectez-vous avec l'utilisateur créé
3. Vérifiez la redirection vers le dashboard

### 4.2 Tester le CRUD

1. Créez une classe
2. Ajoutez des élèves
3. Vérifiez la persistance dans Supabase > Table Editor

### 4.3 Tester Gemini Live

1. Lancez une session live
2. Vérifiez la connexion WebSocket (console navigateur)
3. Envoyez un message texte
4. Testez le micro (autorisation navigateur requise)

### 4.4 Tester les exports

1. Arrêtez une session
2. Allez dans Exports
3. Générez un PDF ou CSV
4. Vérifiez le téléchargement

## 5. Monitoring & Logs

### 5.1 Edge Functions

Dashboard Supabase > Edge Functions > Logs

Surveillez :
- Erreurs d'authentification
- Timeouts Gemini API
- Erreurs de parsing JSON

### 5.2 Database

Dashboard Supabase > Database > Logs

Vérifiez :
- Violations RLS
- Erreurs de contraintes
- Performances des requêtes

### 5.3 Frontend

Utilisez les outils navigateur (Network, Console) pour :
- Erreurs WebSocket
- Échecs de requêtes Supabase
- Problèmes CORS

## 6. Sécurité

### 6.1 RLS activé

Vérifiez que toutes les tables ont RLS enabled :
```sql
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public';
```

### 6.2 Rotation des clés

- Régénérez `GEMINI_API_KEY` tous les 90 jours
- Utilisez Supabase Service Role Key uniquement côté serveur
- Ne commitez jamais les `.env` dans Git

### 6.3 HTTPS obligatoire

- Netlify/Vercel fournissent HTTPS automatiquement
- Forcez HTTPS dans Supabase > Settings > API

## 7. Maintenance

### 7.1 Backups

Supabase Pro inclut des backups automatiques quotidiens.
Pour le plan gratuit, exportez manuellement via :

```bash
supabase db dump -f backup.sql
```

### 7.2 Mises à jour

```bash
# Backend
cd backend
supabase db push  # Nouvelles migrations
supabase functions deploy <nom-fonction>

# Frontend
cd frontend
npm install  # Dépendances
npm run build
netlify deploy --prod --dir=dist
```

## 8. Troubleshooting

### Problème : WebSocket refuse la connexion

- Vérifiez que `gemini-live-handler` est déployé
- Confirmez `GEMINI_API_KEY` dans les secrets Supabase
- Testez l'endpoint manuellement avec curl

### Problème : RLS bloque les requêtes

- Vérifiez que l'utilisateur est authentifié
- Confirmez que `user_id` correspond dans les politiques
- Consultez les logs Postgres pour les violations RLS

### Problème : Exports ne se génèrent pas

- Vérifiez que `export-handler` Edge Function existe et est déployée
- Confirmez les permissions sur le bucket Storage (si utilisé)
- Consultez les logs de la fonction

## Support

- Documentation Supabase : https://supabase.com/docs
- Gemini API : https://ai.google.dev/
- Issues GitHub : Ouvrez un ticket avec logs et contexte

---

**Checklist de déploiement**

- [ ] Migrations Supabase appliquées
- [ ] Edge Functions déployées
- [ ] Secrets configurés (GEMINI_API_KEY)
- [ ] Frontend buildé et déployé
- [ ] Variables d'env frontend configurées
- [ ] Utilisateur admin créé
- [ ] Auth testée (login/logout)
- [ ] CRUD classes/élèves testé
- [ ] Session Gemini Live testée
- [ ] Exports testés
- [ ] RLS vérifié
- [ ] Monitoring configuré
- [ ] Backups planifiés

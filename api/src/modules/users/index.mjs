// Gestion des utilisateurs (transverse). Un user porte un type (individuel, famille…) qui
// conditionne notamment les centres de coût standards du Budget. Sa création déclenche la
// composition initiale enregistrée par le niveau applicatif (BPM) : tout ou rien.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { tous } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
import { text } from '../../../../m_moteur/api/m_validation.mjs';
import { hashPassword, normalizeLogin, verifyDecoy, verifyPassword } from '../../../../m_moteur/api/m_services/m_auth.mjs';
import {
  consumeBackupCode,
  generateBackupCodes,
  generateTotpSecret,
  hashBackupCode,
  otpauthUri,
  verifyTotpCode,
} from '../../../../m_moteur/api/m_services/m_totp.mjs';

const userTypesOf = (socle, state) => socle.parameters.value(state, 'users.types');

export default {
  id: 'users',
  alias: ['utilisateurs', 'profils'],
  label: 'Gestion des utilisateurs',
  level: 0,
  dependsOn: [],
  kinds: {
    user: { collection: 'users', prefix: 'usr', label: 'User', selfOwned: true },
    // Identifiants de connexion : adresse e-mail (unique sur tout le site) et empreinte du mot de passe, jamais lus par
    // les autres modules ; rangés dans la partition de leur user.
    credential: { collection: 'credentials', prefix: 'crd', label: 'Identifiants de connexion', references: { userId: { kind: 'user', required: true } } },
  },
  extensions: {
    /**
     * Le compte d'un user pour les droits sur les réglages : son rôle et son nom (jamais ses identifiants), ou `null` sans
     * compte (profil du poste de travail). Lu par l'Administration sans dépendre de ce module.
     */
    compteDuUser(userId, socle) {
      const c = socle.om.list(socle.store.viewOf(userId), 'credential', (x) => x.userId === userId)[0];
      return c ? { role: c.role ?? 'member', label: socle.om.get(socle.store.viewOf(userId), 'user', userId)?.label ?? null } : null;
    },
  },
  parameters: [
    {
      key: 'users.types',
      label: "Types d'utilisateur",
      group: 'Utilisateurs',
      type: 'list',
      description: '[P] Types proposés à la création. Le type conditionne les postes standards.',
      default: [
        { key: 'individuel', label: 'Individuel' },
        { key: 'famille', label: 'Famille' },
      ],
      validate(value) {
        const keys = value.map((t) => t?.key);
        if (!value.length || keys.some((k) => typeof k !== 'string' || !/^[a-z][a-zA-Z0-9]*$/.test(k))) {
          fail('VALIDATION', 'Chaque type doit avoir une clé (lettres minuscules, sans espace) et un libellé.');
        }
        if (new Set(keys).size !== keys.length) fail('VALIDATION', 'Clés de type en double.');
      },
    },
  ],

  migrations: [
    {
      from: ['j1-store/0.2'],
      id: 'users-type-par-defaut',
      description: "[P] Les users créés avant les types reçoivent le premier type déclaré (individuel).",
      apply(draft, tx, socle) {
        const fallback = userTypesOf(socle, draft)[0]?.key ?? 'individuel';
        return tous(draft.users)
          .filter((u) => !u.userType)
          .map((u) => {
            u.userType = fallback;
            tx.updated.push({ kind: 'user', id: u.id });
            return `${u.id} : userType = ${fallback}`;
          });
      },
    },
  ],

  setup(socle) {
    const { om } = socle;

    function buildUser(tx, input) {
      const types = userTypesOf(socle, tx.draft);
      const userType = input.userType ?? types[0]?.key;
      if (!types.some((t) => t.key === userType)) {
        fail('VALIDATION', "Type d'utilisateur inconnu.", { field: 'userType', allowed: types.map((t) => t.key) });
      }
      return om.create(tx, 'user', {
        label: text('label', input.label, { required: true, max: 120 }),
        userType,
        fictitious: true,
      });
    }

    const summary = (state, u) => {
      const s = { ...u, userTypeLabel: userTypesOf(socle, state).find((t) => t.key === u.userType)?.label ?? u.userType };
      for (const ext of socle.registry.extensions('userSummary')) Object.assign(s, ext(state, u, socle));
      return s;
    };

    return {
      buildUser,

      /**
       * Projection SSO légère d'un profil authentifié sur le Moteur #1 vers un moteur secondaire (Jambe 2) :
       * crée la ligne `SY_users` sous le même identifiant sans aucun secret ni identifiant de connexion.
       * Idempotent : sans effet si le profil est déjà présent dans le moteur cible.
       */
      assurerProfilSso(profil) {
        const id = typeof profil?.id === 'string' ? profil.id.trim() : '';
        if (!id || !id.startsWith('usr_')) fail('VALIDATION', 'Identifiant utilisateur SSO invalide.', { field: 'id' });
        return socle.store.within(id, async () => {
          // Vérifie dans la partition du user (et non dans la partition système) avant toute écriture anonyme.
          if (om.get(socle.stateOf({ userId: id }), 'user', id)) {
            return { userId: id, created: false, written: false };
          }
          try {
            return await om.command(
              'syncSsoUser',
              null,
              { id, label: profil?.label ?? id, userType: profil?.userType ?? null },
              (tx) => {
                // Premiers accès simultanés d'un même profil : le suivant attend son tour, puis trouve le profil déjà posé.
                if (om.get(tx.draft, 'user', id)) {
                  tx.unchanged = true;
                  return { userId: id, created: false };
                }
                const types = userTypesOf(socle, tx.draft);
                const fallback = types[0]?.key ?? 'individuel';
                const userType = types.some((t) => t.key === profil?.userType) ? profil.userType : fallback;
                const user = om.create(tx, 'user', {
                  label: text('label', profil?.label || id, { required: true, max: 120 }),
                  userType,
                  fictitious: profil?.fictitious !== false,
                }, { id });
                return { userId: user.id, created: true };
              },
              { anonymous: true, partition: id },
            );
          } catch (err) {
            if (err?.code === 'WRITE_OUTSIDE_PARTITION') {
              return { userId: id, created: false, written: false };
            }
            throw err;
          }
        }, { lotsApres: [] });
      },

      /**
       * Création d'un user ; la composition initiale (si un module la fournit : le projet de vie BPM) s'exécute
       * dans la même écriture. Le projet de vie naît donc une seule fois, avec son user, et ne disparaît qu'avec lui.
       * Commande anonyme : aujourd'hui seul un visiteur crée son propre user. Point d'extension prévu (non codé) :
       * un user connecté « parent » passera son contexte ici pour devenir le maître du user créé.
       */
      createUser(input) {
        return om.command(
          'createUser',
          null,
          input,
          (tx) => {
            const compose = socle.registry.composition('initialUserBundle');
            if (compose) return compose(tx, input ?? {}, socle);
            const user = buildUser(tx, input ?? {});
            return { userId: user.id };
          },
          { creation: true, anonymous: true },
        );
      },

      updateUser(ctx, id, input) {
        return om.M_EXT_L_mutate('updateUser', ctx, input, {
          kind: 'user',
          mode: 'update',
          id,
          expectedRevision: true,
          fields: (tx) => {
            const patch = {};
            if ('label' in input) patch.label = text('label', input.label, { required: true, max: 120 });
            if ('userType' in input) {
              if (!userTypesOf(socle, tx.draft).some((t) => t.key === input.userType)) fail('VALIDATION', "Type d'utilisateur inconnu.", { field: 'userType' });
              patch.userType = input.userType;
            }
            return patch;
          },
          apres: (_tx, u) => ({ userId: u.id }),
        });
      },

      // ---------- comptes et connexion ----------

      /** Les identifiants d'un user (dans sa partition), sans leur empreinte ni le secret TOTP. */
      accountOf(userId) {
        const c = om.list(socle.store.viewOf(userId), 'credential', (x) => x.userId === userId)[0];
        return c
          ? {
            email: c.login,
            role: c.role ?? 'member',
            totpEnabled: Boolean(c.auth?.totp?.enabled),
            sessionsFrom: c.sessionsFrom ?? 0,
            revokedSessions: Object.keys(c.revokedSessions ?? {}),
          }
          : null;
      },

      /**
       * Inscription : le user, sa composition initiale et ses identifiants, en une seule écriture. L'adresse e-mail est
       * unique sur tout le site (vérifiée avant l'écriture ; la base la garantit aussi par un index unique).
       */
      async register(input = {}) {
        const login = normalizeLogin(input.email);
        const key = typeof input?.requestKey === 'string' && input.requestKey.length >= 8 && input.requestKey.length <= 200 ? input.requestKey : null;
        const existingReceipt = key ? await socle.store.receipt(key) : null;
        // Rejeu réseau d'une inscription déjà enregistrée : vérifier impérativement le mot de passe actuel
        // avant de laisser om.command rejouer le reçu, afin d'interdire tout contournement d'authentification.
        let freshReplay = false;
        if (existingReceipt) {
          const [cred] = await socle.store.findBy('credentials', 'login', login, { unique: true });
          if (!cred || !(await verifyPassword(input.password, cred.auth))) {
            fail('AUTH_INVALID', 'Identifiants invalides pour ce rejeu d’inscription.');
          }
          const completedAt = Date.parse(existingReceipt.completedAt ?? '');
          freshReplay = Number.isFinite(completedAt) && (Date.now() - completedAt) <= 5 * 60 * 1000;
        } else {
          if ((await socle.store.findBy('credentials', 'login', login, { unique: true })).length) fail('UNIQUENESS_VIOLATION', 'Un compte existe déjà avec cette adresse e-mail.', { field: 'email' });
        }
        const auth = existingReceipt ? null : await hashPassword(input.password);
        const { email, password, ...rest } = input;
        const res = await om.command('register', null, { ...rest, email: login }, (tx) => {
          const compose = socle.registry.composition('initialUserBundle');
          const result = compose ? compose(tx, rest, socle) : { userId: buildUser(tx, rest).id };
          om.create(tx, 'credential', { login, auth, role: 'member', sessionsFrom: 0 }, { userId: result.userId });
          return result;
        }, { creation: true, anonymous: true });
        return res.replayed ? { ...res, freshReplay } : res;
      },

      /** Donne (ou change) l'adresse et le mot de passe d'un user existant ; le mot de passe actuel est exigé s'il y en a un. */
      async setCredentials(ctx, input = {}) {
        const login = normalizeLogin(input.email);
        const auth = await hashPassword(input.password);
        const taken = await socle.store.findBy('credentials', 'login', login, { unique: true });
        if (taken.some((c) => c.userId !== ctx?.userId)) fail('UNIQUENESS_VIOLATION', 'Un compte existe déjà avec cette adresse e-mail.', { field: 'email' });
        // Le mot de passe actuel est vérifié avant l'écriture (calcul asynchrone) ; l'écriture refuse ensuite si les
        // identifiants ont changé entre-temps, pour ne jamais valider un changement sur une empreinte périmée.
        const [before] = ctx?.userId ? await socle.store.findBy('credentials', 'userId', ctx.userId) : [];
        if (before && !(await verifyPassword(input.currentPassword, before.auth))) fail('AUTH_INVALID', 'Mot de passe actuel incorrect.', { field: 'currentPassword' });
        return om.M_EXT_L_mutate('setCredentials', ctx, { email: login }, {
          kind: 'credential',
          mode: 'upsert',
          target: (tx) => om.list(tx.draft, 'credential', (c) => c.userId === tx.userId)[0] ?? null,
          fields: (_tx, current) => {
            if (current && current.auth?.hash !== before?.auth?.hash) fail('STALE_VERSION', 'Les identifiants ont changé entre-temps. Réessayez.');
            const mergedAuth = current?.auth?.totp ? { ...auth, totp: current.auth.totp } : auth;
            return current ? { login, auth: mergedAuth, sessionsFrom: Date.now() } : { login, auth, role: 'member', sessionsFrom: 0 };
          },
          apres: (tx) => ({ userId: tx.userId, email: login }),
        });
      },

      /** Vérifie une adresse, un mot de passe et le second facteur TOTP si activé ; consomme un code de secours si employé. */
      async authenticate(email, password, totpCode = null) {
        let login;
        try { login = normalizeLogin(email); } catch { await verifyDecoy(password); fail('AUTH_INVALID', 'Adresse e-mail ou mot de passe incorrect.'); }
        const [c] = await socle.store.findBy('credentials', 'login', login, { unique: true });
        if (!c) { await verifyDecoy(password); fail('AUTH_INVALID', 'Adresse e-mail ou mot de passe incorrect.'); }
        if (!(await verifyPassword(String(password ?? ''), c.auth))) fail('AUTH_INVALID', 'Adresse e-mail ou mot de passe incorrect.');

        const totp = c.auth?.totp;
        if (totp?.enabled && totp.secret) {
          const code = typeof totpCode === 'string' ? totpCode.trim() : '';
          if (!code) {
            fail('TOTP_REQUIRED', 'Code de vérification à deux facteurs requis.', { totpRequired: true });
          }
          if (!verifyTotpCode(totp.secret, code)) {
            const secours = consumeBackupCode(code, totp.backupHashes);
            if (!secours.ok) {
              fail('AUTH_INVALID', 'Code de vérification à deux facteurs incorrect.', { field: 'totpCode', totpRequired: true });
            }
            await socle.store.within(c.userId, () => om.M_EXT_L_mutate('consumeTotpBackupCode', { userId: c.userId }, {}, {
              kind: 'credential',
              target: (tx) => om.list(tx.draft, 'credential', (x) => x.userId === tx.userId)[0],
              fields: (_tx, current) => {
                // Le code est consommé sur l'état du moment : deux connexions simultanées ne s'en servent pas deux fois.
                const reste = consumeBackupCode(code, current.auth?.totp?.backupHashes);
                if (!reste.ok) fail('AUTH_INVALID', 'Code de vérification à deux facteurs incorrect.', { field: 'totpCode', totpRequired: true });
                return { auth: { ...current.auth, totp: { ...current.auth.totp, backupHashes: reste.remainingHashes } } };
              },
              apres: (tx) => ({ userId: tx.userId }),
            }), { lotsApres: [] });
          }
        }
        return { userId: c.userId, role: c.role ?? 'member' };
      },

      /** Prépare l'enrôlement 2FA TOTP (RFC 6238) : enregistre un secret en attente sans activer la 2FA tant qu'un code n'est pas confirmé. */
      prepareTotp(ctx) {
        const secret = generateTotpSecret();
        let email = '';
        let alreadyEnabled = false;
        return om.M_EXT_L_mutate('prepareTotp', ctx, {}, {
          kind: 'credential',
          target: (tx) => {
            const c = om.list(tx.draft, 'credential', (x) => x.userId === tx.userId)[0];
            if (!c) fail('FORBIDDEN_BY_RULE', 'Enregistrez d’abord une adresse e-mail et un mot de passe avant d’activer la double authentification.');
            email = c.login;
            alreadyEnabled = Boolean(c.auth?.totp?.enabled);
            return c;
          },
          fields: (_tx, current) => ({
            auth: {
              ...current.auth,
              totp: {
                enabled: Boolean(current.auth?.totp?.enabled),
                secret: current.auth?.totp?.secret ?? null,
                backupHashes: current.auth?.totp?.backupHashes ?? [],
                enabledAt: current.auth?.totp?.enabledAt ?? null,
                pendingSecret: secret,
              },
            },
          }),
          apres: () => ({
            secret,
            issuer: 'RJS Forecast',
            otpauthUri: otpauthUri({ secret, account: email, issuer: 'RJS Forecast' }),
            alreadyEnabled,
          }),
        });
      },

      /** Confirme et active la 2FA TOTP après vérification d'un premier code à 6 chiffres ; rend 8 codes de secours (affichés une seule fois). */
      enableTotp(ctx, input = {}) {
        const code = typeof input?.code === 'string' ? input.code.trim() : '';
        if (!code) fail('VALIDATION', 'Code de vérification à 6 chiffres requis.', { field: 'code' });
        const backupCodes = generateBackupCodes();
        const backupHashes = backupCodes.map(hashBackupCode);
        return om.M_EXT_L_mutate('enableTotp', ctx, {}, {
          kind: 'credential',
          target: (tx) => {
            const c = om.list(tx.draft, 'credential', (x) => x.userId === tx.userId)[0];
            if (!c) fail('NOT_FOUND', 'Ce profil n’a pas de compte de connexion.');
            if (!c.auth?.totp?.pendingSecret) fail('FORBIDDEN_BY_RULE', 'Préparez d’abord la configuration de la double authentification.');
            if (!verifyTotpCode(c.auth.totp.pendingSecret, code)) {
              fail('AUTH_INVALID', 'Code de vérification TOTP incorrect.', { field: 'code' });
            }
            return c;
          },
          fields: (_tx, current) => ({
            auth: {
              ...current.auth,
              totp: {
                enabled: true,
                secret: current.auth.totp.pendingSecret,
                pendingSecret: null,
                backupHashes,
                enabledAt: new Date().toISOString(),
              },
            },
          }),
          apres: () => ({ totpEnabled: true, backupCodes }),
        });
      },

      /** Désactive la 2FA TOTP après vérification du mot de passe actuel et d'un code TOTP (ou code de secours). */
      async disableTotp(ctx, input = {}) {
        const [before] = ctx?.userId ? await socle.store.findBy('credentials', 'userId', ctx.userId) : [];
        if (!before) fail('NOT_FOUND', 'Ce profil n’a pas de compte de connexion.');
        if (!(await verifyPassword(String(input?.password ?? ''), before.auth))) {
          fail('AUTH_INVALID', 'Mot de passe actuel incorrect.', { field: 'password' });
        }
        const code = typeof input?.code === 'string' ? input.code.trim() : '';
        if (before.auth?.totp?.enabled && before.auth.totp.secret) {
          const okTotp = verifyTotpCode(before.auth.totp.secret, code);
          const okSecours = !okTotp && consumeBackupCode(code, before.auth.totp.backupHashes).ok;
          if (!okTotp && !okSecours) {
            fail('AUTH_INVALID', 'Code de vérification à deux facteurs incorrect.', { field: 'code' });
          }
        }
        return om.M_EXT_L_mutate('disableTotp', ctx, {}, {
          kind: 'credential',
          target: (tx) => om.list(tx.draft, 'credential', (x) => x.userId === tx.userId)[0],
          fields: (_tx, current) => {
            if (current.auth?.hash !== before.auth?.hash) fail('STALE_VERSION', 'Les identifiants ont changé entre-temps. Réessayez.');
            return {
              auth: {
                ...current.auth,
                totp: { enabled: false, secret: null, pendingSecret: null, backupHashes: [], enabledAt: null },
              },
            };
          },
          apres: () => ({ totpEnabled: false }),
        });
      },

      /**
       * Se déconnecter sur un appareil : la session `sessionId` est révoquée jusqu'à son expiration (au-delà, le jeton est
       * refusé de toute façon ; les révocations échues sont retirées à chaque nouvelle révocation).
       */
      revokeSession(ctx, sessionId, expiresAt) {
        return om.M_EXT_L_mutate('revokeSession', ctx, {}, {
          kind: 'credential',
          mode: 'upsert',
          target: (tx) => om.list(tx.draft, 'credential', (x) => x.userId === tx.userId)[0] ?? null,
          fields: (_tx, c) => {
            if (!c) return false;
            const now = Date.now();
            const kept = Object.fromEntries(Object.entries(c.revokedSessions ?? {}).filter(([, exp]) => exp > now));
            return { revokedSessions: { ...kept, [sessionId]: Number(expiresAt) || now } };
          },
          apres: (tx) => ({ userId: tx.userId }),
        });
      },

      /** Se déconnecter partout : tout jeton émis avant maintenant est refusé. */
      revokeSessions(ctx) {
        return om.M_EXT_L_mutate('revokeSessions', ctx, {}, {
          kind: 'credential',
          target: (tx) => {
            const c = om.list(tx.draft, 'credential', (x) => x.userId === tx.userId)[0];
            if (!c) fail('NOT_FOUND', 'Ce profil n’a pas de compte de connexion.');
            return c;
          },
          fields: () => ({ sessionsFrom: Date.now() }),
          apres: (tx) => ({ userId: tx.userId }),
        });
      },

      /** Le résumé d'un user (type, extensions), lu dans la vue de sa partition. */
      userSummary(userId) {
        const state = socle.store.viewOf(userId);
        const user = om.get(state, 'user', userId);
        return user ? summary(state, user) : null;
      },

      /**
       * L'annuaire : chaque user résumé dans la vue de sa propre partition (aucune vue complète). Chaque résumé charge
       * une partition : `{ offset, limit }` n'en charge qu'une page (l'annuaire lui-même se lit sans les charger).
       */
      async listUsers({ offset = 0, limit = Infinity, directory = null } = {}) {
        const all = directory ?? (await socle.store.directory());
        const users = [...all].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(offset, offset + limit);
        const out = [];
        // Chaque user dans sa propre partition, chargée et revalidée (moteurs asynchrones compris).
        for (const u of users) out.push(await socle.store.within(u.id, () => summary(socle.store.viewOf(u.id), u), { lotsApres: [] }));
        return out;
      },

      types: (ctx) => userTypesOf(socle, socle.stateOf(ctx)),
    };
  },

  routes(socle) {
    const s = socle.modules.users;
    return [
      // `?limit=50&offset=100` : une page de l'annuaire, avec le total (administration d'un site à beaucoup de users).
      ['GET', '/api/users', async ({ query }) => {
        if (!query?.has('limit')) return s.listUsers();
        const limit = Math.min(Math.max(Number(query.get('limit')) || 50, 1), 500);
        const offset = Math.max(Number(query.get('offset')) || 0, 0);
        const directory = await socle.store.directory();
        return { users: await s.listUsers({ offset, limit, directory }), total: directory.length, offset, limit };
      }],
      ['GET', '/api/users/types', ({ ctx }) => s.types(ctx)],
      ['POST', '/api/users', ({ body }) => s.createUser(body)],
      ['PUT', '/api/users/:id', ({ ctx, params, body }) => s.updateUser(ctx, params.id, body)],
    ];
  },
};

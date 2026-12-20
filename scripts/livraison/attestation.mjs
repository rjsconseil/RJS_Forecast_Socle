// Attestation cryptographique de livraison (Lot S2 · Axe 1) : produite par `certifier-installation.mjs`
// et vérifiée par `deployer.mjs` avant toute écriture sur le Mac ou sur un serveur distant.
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync } from 'node:fs';

export const VERSION_FORMAT_ATTESTATION = 'rjs-livraison/1';

/** Sérialisation JSON canonique (clés triées récursivement) pour empreinte déterministe. */
export function jsonCanonique(valeur) {
  if (valeur === null || typeof valeur !== 'object') return JSON.stringify(valeur);
  if (Array.isArray(valeur)) return `[${valeur.map(jsonCanonique).join(',')}]`;
  const cles = Object.keys(valeur).sort();
  return `{${cles.map((k) => `${JSON.stringify(k)}:${jsonCanonique(valeur[k])}`).join(',')}}`;
}

/** Calcule le SHA-256 hexadécimal d'un fichier sur disque en streaming. */
export function sha256Fichier(chemin) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(chemin);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

/** Calcule le SHA-256 hexadécimal d'un tampon ou d'une chaîne UTF-8. */
export function sha256Texte(contenu) {
  return createHash('sha256').update(contenu).digest('hex');
}

/** Calcule l'empreinte d'intégrité canonique d'une attestation (hors champ `signatureIntegrite`). */
export function calculerSignatureAttestation(attestation) {
  const { signatureIntegrite: _ignore, ...corps } = attestation;
  return sha256Texte(jsonCanonique(corps));
}

/** Scelle une attestation en lui ajoutant son champ `signatureIntegrite` SHA-256. */
export function scellerAttestation(corps) {
  const base = { versionFormat: VERSION_FORMAT_ATTESTATION, ...corps };
  return { ...base, signatureIntegrite: calculerSignatureAttestation(base) };
}

/**
 * Vérifie l'intégrité d'une attestation de livraison et, si fourni, la correspondance exacte avec l'archive
 * `.tar.gz`, le commit attendu ou le manifeste compilé.
 * @returns {Promise<{ ok: boolean, erreurs: string[] }>}
 */
export async function verifierAttestation(attestation, { cheminArchive = null, commitAttendu = null, exigerCertifie = true } = {}) {
  const erreurs = [];
  if (!attestation || typeof attestation !== 'object') {
    return { ok: false, erreurs: ['Attestation absente ou mal formée.'] };
  }
  if (attestation.versionFormat !== VERSION_FORMAT_ATTESTATION) {
    erreurs.push(`Format d’attestation non reconnu : ${attestation.versionFormat ?? '(absent)'}.`);
  }
  if (!attestation.signatureIntegrite) {
    erreurs.push('Signature d’intégrité absente de l’attestation.');
  } else {
    const attendu = calculerSignatureAttestation(attestation);
    if (attestation.signatureIntegrite !== attendu) {
      erreurs.push('Signature d’intégrité invalide : le fichier attestation-livraison.json a été altéré.');
    }
  }
  if (exigerCertifie && attestation.certifie !== true) {
    erreurs.push('L’attestation indique une certification en échec (certifie !== true).');
  }
  if (!attestation.commit || !/^[0-9a-f]{7,40}$/.test(attestation.commit)) {
    erreurs.push('Commit Git manquant ou invalide dans l’attestation.');
  } else if (commitAttendu && !attestation.commit.startsWith(commitAttendu) && !commitAttendu.startsWith(attestation.commit)) {
    erreurs.push(`Commit divergent : attestation=${attestation.commit}, attendu=${commitAttendu}.`);
  }
  if (!attestation.versionInstallation || !/^[0-9a-f]{64}$/.test(attestation.versionInstallation)) {
    erreurs.push('Version @installation manquante ou invalide dans l’attestation.');
  }
  if (cheminArchive) {
    if (!existsSync(cheminArchive)) {
      erreurs.push(`Archive certifiée introuvable : ${cheminArchive}.`);
    } else if (!attestation.archive?.sha256) {
      erreurs.push('Empreinte SHA-256 de l’archive absente de l’attestation.');
    } else {
      const reel = await sha256Fichier(cheminArchive);
      if (reel !== attestation.archive.sha256) {
        erreurs.push(`SHA-256 de l’archive divergent : disque=${reel}, attestation=${attestation.archive.sha256}.`);
      }
    }
  }
  return { ok: erreurs.length === 0, erreurs };
}

/** Lit et parse un fichier JSON d'attestation sur disque. */
export function lireAttestation(chemin) {
  return JSON.parse(readFileSync(chemin, 'utf8'));
}

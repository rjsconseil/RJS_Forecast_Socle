// Garde-fou de Mon projet de vie : la copie de BPM-Astra ne garde que ce qu'elle affiche (docs/ARCHITECTURE.md § 9).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fichiersTropLongs, releverMpv } from '../../scripts/controle-mpv.mjs';

test('controle:mpv : tout ce que contient Mon projet de vie est employé', () => {
  const { inutilises, sansUsage, styles, longs } = releverMpv();
  assert.deepEqual({ inutilises, sansUsage, styles, longs }, { inutilises: [], sansUsage: [], styles: [], longs: [] });
});

test('controle:mpv : un fichier au-dessus de son plafond est signalé', () => {
  const [premier] = fichiersTropLongs({});
  if (!premier) return;
  assert.deepEqual(fichiersTropLongs({ [premier.fichier]: premier.lignes - 1 }).find((f) => f.fichier === premier.fichier), premier);
  assert.equal(fichiersTropLongs({ [premier.fichier]: premier.lignes }).some((f) => f.fichier === premier.fichier), false);
});

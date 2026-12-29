import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

import { acceptResult } from '../../../Program/workspace/scene.mjs';

const require = createRequire(import.meta.url);
const { createCanvasStore } = require('../../../Program/workspace/desktop-store.cjs');

test('acceptResult handles valid scenes omitting optional placed without throwing', () => {
  const scene = {
    canvasSchemaVersion: 1,
    projectId: 'proj-w66',
    serial: 0,
    placements: [],
    artifacts: {},
    folders: [],
    camera: { x: 0, y: 0, scale: 1 },
    expert: { x: 0, y: 0 },
    // placed deliberately omitted
  };
  const sha = 'a'.repeat(64);
  const job = {
    id: 'order-1',
    projectId: 'proj-w66',
    artifactId: 'art-1',
    placementId: 'pl-1',
    prompt: 'draw a lantern',
    output: { file: `${sha}.png`, sha256: sha, width: 512, height: 512 },
  };
  const placedCard = acceptResult(scene, job, { x: 40, y: 60 });
  assert.ok(placedCard, 'acceptResult should place generated card cleanly');
  assert.equal(scene.placed['order-1']?.artifactId, 'art-1');
  assert.equal(scene.placed['order-1']?.placementId, placedCard.placementId);

  // Counterexample: duplicate acceptResult for same order id returns null idempotently.
  assert.equal(acceptResult(scene, job, { x: 80, y: 90 }), null);
});

test('desktop-store validateScene normalizes omitted placed to {} and rejects non-object placed', async (t) => {
  const dataRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-placed-w66-'));
  t.after(() => fs.rmSync(dataRoot, { recursive: true, force: true }));
  const store = createCanvasStore({ dataRoot });
  const created = await store.open();
  const projectId = created.current;

  // Save a valid schema v1 scene omitting placed.
  const baseScene = {
    canvasSchemaVersion: 1,
    projectId,
    placements: [],
    artifacts: {},
    folders: [],
    camera: { x: 0, y: 0, scale: 1 },
  };
  const saved = await store.save({ projectId, revision: created.revision || 0, scene: baseScene });
  const loaded = await store.scene(projectId);
  assert.deepEqual(loaded.placed, {});

  // Non-object placed (array) must be rejected cleanly.
  await assert.rejects(() => store.save({ projectId, revision: saved.revision, scene: { ...baseScene, placed: [] } }), /画布交付记录无效/);
});

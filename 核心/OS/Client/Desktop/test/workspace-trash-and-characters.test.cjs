'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');

const createTrash = require('../../../Program/workspace/trash.cjs');
const { createCharacterStore } = require('../../../Program/workspace/character-store.cjs');

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// Minimal valid 24-byte PNG header buffer for imageKind/intact verification.
const PNG_BYTES = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  Buffer.alloc(16, 0x42),
]);

async function withTempRoot(fn) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'aieyra-ws-test-'));
  try {
    return await fn(root);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
}

test('trash rejects corrupted scene/artifact/version without TypeError', async () => {
  await withTempRoot(async (dataRoot) => {
    const projectId = 'proj-1';
    const projDir = path.join(dataRoot, 'projects', projectId);
    await fs.mkdir(path.join(projDir, 'assets'), { recursive: true });

    let currentScene = null;
    const trash = createTrash({
      dataRoot,
      trashItem: async () => {},
      project: async () => projDir,
      catalog: async () => ({ current: projectId }),
      snapshots: {
        load: async () => ({ revision: 1, scene_sha256: 'abc', scene: currentScene }),
        remove: async () => ({ revision: 2 }),
      },
      plainDirectory: async () => {},
      intact: async (f) => fs.readFile(f),
      imageKind: () => 'png',
    });
    const orders = { list: async () => [], active: new Map() };

    // Missing scene.placements array
    currentScene = { placements: null, artifacts: {} };
    await assert.rejects(
      () => trash({ projectId, placementId: 'p1', artifactId: 'a1', versionId: 'v1', revision: 1 }, orders),
      /图片、版本或画布已改变/,
    );

    // Placement references missing artifact
    currentScene = {
      placements: [{ placementId: 'p1', artifactId: 'a1', activeVersionId: 'v1' }],
      artifacts: {},
    };
    await assert.rejects(
      () => trash({ projectId, placementId: 'p1', artifactId: 'a1', versionId: 'v1', revision: 1 }, orders),
      /图片、版本或画布已改变/,
    );

    // Version has non-string file or sha256
    currentScene = {
      placements: [{ placementId: 'p1', artifactId: 'a1', activeVersionId: 'v1' }],
      artifacts: { a1: { versions: [{ versionId: 'v1', file: null, sha256: 123 }] } },
    };
    await assert.rejects(
      () => trash({ projectId, placementId: 'p1', artifactId: 'a1', versionId: 'v1', revision: 1 }, orders),
      /图片、版本或画布已改变/,
    );
  });
});

test('trash blocks path traversal in version.file even if file exists outside assets/', async () => {
  await withTempRoot(async (dataRoot) => {
    const projectId = 'proj-sec';
    const projDir = path.join(dataRoot, 'projects', projectId);
    await fs.mkdir(path.join(projDir, 'assets'), { recursive: true });

    // Place a valid PNG outside assets/ that traversal would hit.
    const outsidePath = path.join(projDir, 'escape.png');
    await fs.writeFile(outsidePath, PNG_BYTES);
    const digest = sha256(PNG_BYTES);

    let trashed = false;
    const trash = createTrash({
      dataRoot,
      trashItem: async () => { trashed = true; },
      project: async () => projDir,
      catalog: async () => ({ current: projectId }),
      snapshots: {
        load: async () => ({
          revision: 1,
          scene_sha256: 'abc',
          scene: {
            placements: [{ placementId: 'p1', artifactId: 'a1', activeVersionId: 'v1' }],
            artifacts: {
              a1: { versions: [{ versionId: 'v1', file: '../escape.png', sha256: digest }] },
            },
          },
        }),
        remove: async () => ({ revision: 2 }),
      },
      plainDirectory: async () => {},
      intact: async (f) => fs.readFile(f),
      imageKind: () => 'png',
    });
    const orders = { list: async () => [], active: new Map() };

    await assert.rejects(
      () => trash({ projectId, placementId: 'p1', artifactId: 'a1', versionId: 'v1', revision: 1 }, orders),
      /图片、版本或画布已改变/,
    );
    assert.equal(trashed, false);
    const stillThere = await fs.readFile(outsidePath);
    assert.deepEqual(stillThere, PNG_BYTES);
  });
});

test('trash recycles valid unshared asset inside assets/ cleanly', async () => {
  await withTempRoot(async (dataRoot) => {
    const projectId = 'proj-ok';
    const projDir = path.join(dataRoot, 'projects', projectId);
    const assetsDir = path.join(projDir, 'assets');
    await fs.mkdir(assetsDir, { recursive: true });

    const digest = sha256(PNG_BYTES);
    const fileName = `${digest}.png`;
    const assetPath = path.join(assetsDir, fileName);
    await fs.writeFile(assetPath, PNG_BYTES);

    const moved = [];
    const trash = createTrash({
      dataRoot,
      trashItem: async (p) => { moved.push(p); },
      project: async () => projDir,
      catalog: async () => ({ current: projectId }),
      snapshots: {
        load: async () => ({
          revision: 3,
          scene_sha256: 'hash-3',
          scene: {
            projectId,
            placements: [{ placementId: 'p1', artifactId: 'a1', activeVersionId: 'v1', x: 0, y: 0 }],
            artifacts: {
              a1: { artifactId: 'a1', name: 'hero.png', versions: [{ versionId: 'v1', file: fileName, sha256: digest }] },
            },
            folders: [],
            links: [],
          },
        }),
        remove: async (_dir, _commit, hook) => {
          if (hook) await hook.move();
          return { revision: 4 };
        },
      },
      plainDirectory: async () => {},
      intact: async (f, expected) => {
        const buf = await fs.readFile(f);
        assert.equal(sha256(buf), expected);
        return buf;
      },
      imageKind: () => 'png',
    });
    const orders = { list: async () => [], active: new Map() };

    const res = await trash({ projectId, placementId: 'p1', artifactId: 'a1', versionId: 'v1', revision: 3 }, orders);
    assert.equal(res.revision, 4);
    assert.equal(res.shared, false);
    assert.deepEqual(moved, [assetPath]);
  });
});

test('character-store rejects malformed sample.file and non-array samples cleanly', async () => {
  await withTempRoot(async (dataRoot) => {
    const projectId = 'proj-char';
    const charDir = path.join(dataRoot, 'characters');
    await fs.mkdir(charDir, { recursive: true });

    const sampleId = randomUUID();
    await fs.writeFile(path.join(charDir, `${sampleId}.sample`), PNG_BYTES);

    const manifestPath = path.join(charDir, 'index.json');
    await fs.writeFile(manifestPath, JSON.stringify({
      version: 1,
      revision: 1,
      folders: [],
      items: [
        {
          id: 'char-bad-file',
          name: 'Corrupt File',
          prompt: 'hero',
          samples: [{ id: sampleId, file: 'no-extension-here', bytes: PNG_BYTES.length }],
        },
        {
          id: 'char-bad-samples',
          name: 'Corrupt Samples',
          prompt: 'hero',
          samples: null,
        },
      ],
    }));

    const store = {
      catalog: async () => ({ current: projectId }),
      serial: (fn) => fn(),
    };
    const operate = createCharacterStore({
      store,
      dataRoot,
      decodeImage: (buf) => ({ data: buf }),
    });

    await assert.rejects(
      () => operate({ op: 'preview', projectId, id: 'char-bad-file', sampleId }),
      /样图不可用/,
    );

    await assert.rejects(
      () => operate({ op: 'preview', projectId, id: 'char-bad-samples', sampleId }),
      /角色库已改变/,
    );
  });
});

test('character-store round-trips valid preview after verifying sha256', async () => {
  await withTempRoot(async (dataRoot) => {
    const projectId = 'proj-char-ok';
    const charDir = path.join(dataRoot, 'characters');
    await fs.mkdir(charDir, { recursive: true });

    const sampleId = randomUUID();
    const digest = sha256(PNG_BYTES);
    await fs.writeFile(path.join(charDir, `${sampleId}.sample`), PNG_BYTES);
    await fs.writeFile(path.join(charDir, 'index.json'), JSON.stringify({
      version: 1,
      revision: 2,
      folders: [],
      items: [
        {
          id: 'char-ok',
          name: 'Valid Hero',
          prompt: 'portrait',
          samples: [{ id: sampleId, file: `${digest}.png`, bytes: PNG_BYTES.length }],
        },
      ],
    }));

    const store = {
      catalog: async () => ({ current: projectId }),
      serial: (fn) => fn(),
    };
    const operate = createCharacterStore({
      store,
      dataRoot,
      decodeImage: (buf) => ({ data: buf }),
    });

    const preview = await operate({ op: 'preview', projectId, id: 'char-ok', sampleId });
    assert.equal(preview.url, 'data:image/png;base64,' + PNG_BYTES.toString('base64'));
  });
});

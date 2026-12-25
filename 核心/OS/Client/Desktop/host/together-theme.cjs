// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; path; createTogetherTheme
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/together-theme.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';

const { createWindowTheme } = require('./window-theme.cjs');
const { publicAppearance } = require('../../../Theme/runtime/projection.cjs');

function createTogetherTheme(config, theme = createWindowTheme(config)) {
  const read=()=>publicAppearance(theme.read());
  return {
    read,
    attach(contents) {
      let current;
      const render = () => {
        if (contents.isDestroyed() || contents.isLoadingMainFrame()) return;
        const value = read();
        if (!value || value.version === current) return;
        contents.send('link:appearance',value);
        current = value.version;
      };
      const stop = theme.watch(render);
      contents.on('did-finish-load', () => {
        current = undefined;
        render();
      });
      contents.once('destroyed', stop);
      if (contents.getURL()) render();
    },
  };
}

module.exports = { createTogetherTheme };

import test from 'node:test';
import assert from 'node:assert/strict';
import {homeResetEnvironment} from './hub.mjs';
import {project,osRoot} from './project-sources.mjs';

test('home-reset follows the installed graphical workspace even from a demo shell',()=>{
 const inherited={AIEYRA_ROOT:'unused',Aieyra_Root:'old',AIEYRA_FOREGROUND_DEMO:'1',aieyra_workdir:'other',LOCALAPPDATA:'profile',GOTOOLCHAIN:'local'};
 const original={...inherited};
 const env=homeResetEnvironment(inherited);
 assert.deepEqual(inherited,original);
 assert.deepEqual(env,{AIEYRA_ROOT:project(osRoot),LOCALAPPDATA:'profile',GOTOOLCHAIN:'local'});
});

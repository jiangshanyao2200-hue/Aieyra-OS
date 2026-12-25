'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {desktopCapturer} = require('electron');
const {evaluate, waitFor} = require('./desktop-wire.cjs');

async function run({win, home, extensions, moduleRuntime, config, quit}) {
  assert.equal(config, process.env.AIEYRA_FOREGROUND_DEMO);
  const dir = path.dirname(config);
  const report = {views: []};
  try {
    await waitFor('settings tab', () => evaluate(home, () => typeof document.querySelector('#api-bubble')?.onclick === 'function'));
    await evaluate(home, () => document.querySelector('#api-bubble').click());
    await waitFor('visible settings', async () => moduleRuntime.state().modules.settings.visible &&
      await evaluate(home, () => document.body.dataset.view === 'settings-view'));
    await extensions.ready('settings');
    const pane = extensions.contents('settings');
    await waitFor('settings ready', () => evaluate(pane, () => document.querySelector('#status-anchor').dataset.ready === 'true'));
    await evaluate(pane, async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 800; canvas.height = 500;
      const ctx = canvas.getContext('2d');
      const sky = ctx.createLinearGradient(0,0,800,500);
      sky.addColorStop(0,'#563b46'); sky.addColorStop(.5,'#504d72'); sky.addColorStop(1,'#2b6264');
      ctx.fillStyle = sky; ctx.fillRect(0,0,800,500);
      const profile = (await window.aieyra.profile()).profile;
      const saved = await window.aieyra.saveProfile({...profile,background:canvas.toDataURL('image/jpeg'),backgroundOpacity:0,backgroundBlur:0});
      if (!saved.ok) throw Error(saved.error);
    });
    await waitFor('wallpaper', () => evaluate(pane, () => document.body.classList.contains('has-space-background')));
    for (const placement of ['attached','detached']) {
      if (placement === 'detached') await moduleRuntime.action({module:'settings',action:'detach'});
      const shell = placement === 'attached' ? (win.host || win) : extensions.window('settings').host;
      shell.setMinimumSize(440,480);
      for (const [size,width,height] of [['wide',1180,780],['narrow',540,710]]) {
        shell.setBounds({...shell.getBounds(),width,height});
        await waitFor('editor placement', () => evaluate(pane, mode => document.body.dataset.placement === mode, placement));
        await new Promise(resolve => setTimeout(resolve,450));
        const bounds = shell.getBounds();
        const tabs = await evaluate(pane, () =>
          [...document.querySelectorAll('.settings-tabs > button[id$="-tab"]')].map(button => button.id.slice(0,-4)));
        assert.ok(['profile','appearance','aieyra','providers','connection','requests','prompts'].every(tab => tabs.includes(tab)));
        for (const tab of tabs) {
          await evaluate(pane, name => document.getElementById(name+'-tab').click(), tab);
          await waitFor('selected settings page', () => evaluate(pane, name =>
            document.getElementById(name+'-tab').getAttribute('aria-selected') === 'true', tab));
          if (tab === 'profile') {
            await waitFor('preview', () => evaluate(pane, () => {
              const preview = document.querySelector('#background-preview');
              preview.closest('.background-area').scrollIntoView({block:'center',behavior:'instant'});
              if (matchMedia('(max-width:760px)').matches) {
                const scroll = document.getElementById('settings-body');
                scroll.scrollTop = scroll.scrollHeight;
              }
              return preview.checkVisibility() && preview.dataset.empty === 'false';
            }));
          }
          const view = await evaluate(pane, name => {
            const rect = node => {
              const {x,y,width,height} = node.getBoundingClientRect();
              return {x,y,width,height};
            };
            const body = document.getElementById('settings-body');
            const editor = getComputedStyle(document.getElementById('onboarding'));
            const value = {viewport:[innerWidth,innerHeight],overflow:body.scrollWidth-body.clientWidth,
              editorBackground:[editor.backgroundColor,editor.backgroundImage,editor.backdropFilter],
              wallpaper:[getComputedStyle(document.body,'::before').content,getComputedStyle(document.body,'::after').content]};
            if (name === 'profile') {
              const preview = document.querySelector('#background-preview');
              const menu = document.querySelector('#background-random-time button');
              menu.click();
              value.menu = document.querySelector('#background-random-time-choices').matches(':popover-open');
              document.querySelector('#background-random-time-choices').hidePopover();
              const input = document.querySelector('#chat-blur');
              const number = document.querySelector('#chat-blur-value input');
              number.value = '7.25'; number.dispatchEvent(new Event('change',{bubbles:true}));
              value.precision = input.value;
              input.value = '9.5'; input.dispatchEvent(new Event('input',{bubbles:true}));
              value.slider = number.value;
              Object.assign(value,{preview:rect(preview),actions:rect(menu.closest('.background-actions')),
                sliders:[...document.querySelectorAll('.background-controls input[type=range]')].map(rect)});
            }
            return value;
          }, tab);
          if (tab === 'appearance') {
            const swatch = '#look-fields [data-look-field="color"] .glass-color';
            const key = async name => {
              if (!pane.debugger.isAttached()) pane.debugger.attach('1.3');
              const event = {key:name, code:name, windowsVirtualKeyCode:name === 'Enter' ? 13 : 27};
              await pane.debugger.sendCommand('Input.dispatchKeyEvent',{...event,type:'keyDown',text:name === 'Enter' ? '\r' : ''});
              await pane.debugger.sendCommand('Input.dispatchKeyEvent',{...event,type:'keyUp'});
            };
            shell.focus();
            pane.focus();
            await evaluate(pane, selector => document.querySelector(selector).focus(), swatch);
            await key('Enter');
            await waitFor('color dialog keyboard focus', () => evaluate(pane, () =>
              document.activeElement.matches('.glass-color-panel input[aria-label="十六进制颜色"]')));
            await evaluate(pane, () => {
              const input = document.activeElement;
              input.value = '#dfedf4'; input.dispatchEvent(new Event('input',{bubbles:true}));
            });
            await key('Escape');
            await waitFor('focus restored to swatch', () => evaluate(pane, selector =>
              document.activeElement.matches(selector) && document.activeElement.getAttribute('aria-expanded') === 'false', swatch));
            await key('Enter');
            await waitFor('selected color', () => evaluate(pane, () => document.activeElement.value === '#dfedf4'));
            await key('Escape');
            await evaluate(pane, selector => Promise.all(document.querySelector(selector).getAnimations().map(animation => animation.finished.catch(()=>{}))), swatch);
            view.color = await evaluate(pane, selector => {
              const swatch = document.querySelector(selector), {width,height} = swatch.getBoundingClientRect();
              return {label:swatch.getAttribute('aria-label'),rgb:getComputedStyle(swatch).backgroundColor,width,height};
            }, swatch);
            assert.ok(Math.abs(view.color.width-32)<1 && Math.abs(view.color.height-32)<1 && view.color.rgb === 'rgb(223, 237, 244)', JSON.stringify(view.color));
          }
          report.views.push({placement,size,tab,bounds,...view});
          assert.deepEqual(view.wallpaper,['none','none']);
          assert.deepEqual(view.editorBackground,['rgba(0, 0, 0, 0)','none','none']);
          assert.ok(view.overflow <= 1, JSON.stringify(view));
          if (tab === 'profile') {
            assert.ok(view.menu && view.precision === '7.25' && view.slider === '9.5');
            const previewGap = view.actions.y - view.preview.y - view.preview.height;
            assert.ok(Math.abs(previewGap-8) <= 1 && Math.abs(view.actions.width-view.preview.width) <= 1, JSON.stringify(view));
            assert.ok(Math.abs(view.sliders[0].y-view.sliders[1].y) <= 1);
            if (size === 'wide') assert.ok(view.sliders[0].x >= view.preview.x + view.preview.width);
            else {
              assert.ok(view.sliders[0].y >= view.actions.y + view.actions.height);
              assert.ok(view.viewport[1] - view.sliders[3].y - view.sliders[3].height > 96);
            }
          }
          if (tab !== 'profile' && tab !== 'appearance') continue;
          await new Promise(resolve => setTimeout(resolve,350));
          const sources = await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:1500,height:1000}});
          const frame = sources.find(source => source.id === shell.getMediaSourceId());
          assert.ok(frame && !frame.thumbnail.isEmpty(), 'window screenshot missing');
          fs.writeFileSync(path.join(dir,[placement,size,tab].join('-')+'.png'),frame.thumbnail.toPNG());
        }
      }
    }
    report.passed = true;
  } catch (error) {
    report.error = error.stack;
  } finally {
    fs.writeFileSync(path.join(dir,'settings-background.json'),JSON.stringify(report,null,2));
    await quit();
  }
}

module.exports = {run};

"""Exercise A01 in real, normally closed processes on isolated desktops.

An optional verified 0.3.1 to 0.3.3 project is copied before use. From 0.3.2
the check opens the old program again after both new launches, checking rollback
of a populated project. No run uses a real user profile or calls a model.
"""
import argparse
import ctypes
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import time
import uuid

from edition_smoke import ROOT, digest, launch
from ui_console import native


BASELINES = {
    "400ff387c6856489c4fa39bce27e1ff269bb4db024ca937750e849aee701b59c": "0.3.1",
    "8af1e050a04ede5e616d2b0272ae55153712615938b133785c6bac4725ced4a2": "0.3.2",
    "3b917b5242a5da0dac75e35b482c18755470da75f11c43d725495a9ca946ab9b": "0.3.3",
}


def visit(row, desk, job, control, folder, index, *, expand=False):
    hwnd = row["hwnd"]
    # Match ui_console's physical capture coordinates on scaled displays.
    scale = ctypes.windll.user32.GetDpiForWindow(hwnd) / 96

    def click(x, y):
        native({"op": "native-pointer", "action": "click", "hwnd": hwnd,
                "x": round(x * scale), "y": round(y * scale)}, desk, job, folder, index, control)
        time.sleep(1.2)

    def capture(seq):
        shot = native({"op": "native-capture", "hwnd": hwnd}, desk, job,
                      folder, seq, control)
        if shot["uniform"]:
            raise RuntimeError("workspace did not paint")
        return {"frame": shot["file"], "sha256": digest(folder / shot["file"])}

    click(133, 28)
    frames = [capture(10 * index)]
    if expand:
        click(233, 268)
        frames.append(capture(10 * index + 1))
    return {"workspace": frames, "scale": scale}


# Place two packaged PNG fixtures through the production store with no GUI,
# model, clipboard or external download. Keep the actual camera and domain.
SEED = r"""
const {createCanvasStore}=require('./Program/workspace/desktop-store.cjs');
const {readFileSync}=require('node:fs');
const store=createCanvasStore({dataRoot:process.argv[1],decodeImage:data=>({
  data,width:data.readUInt32BE(16),height:data.readUInt32BE(20)
})});
(async()=>{
  const {addImage,acceptResult,domainId,reference}=await import('./Program/workspace/scene.mjs');
  const {scene,revision,current:projectId}=await store.open();
  if(!scene.expert.open)throw Error('expected the drawing area to be open');
  const revise=process.argv[2]==='revise';
  scene.camera=revise?{x:92.25,y:26.5,scale:.86}:{x:-31.25,y:22.5,scale:1.08};
  scene.drafts[domainId+'/generate']=revise?'新版接续草稿，未发送':'旧版封面草稿，未发送';
  if(revise){
    const p=scene.placements[0];
    if(!p||p.activeVersionId!=='v2')throw Error('upgrade lost selected version');
    scene.artifacts[p.artifactId].adoptedVersionId='v1';
    await store.save({projectId,scene,revision});
    return;
  }
  if(scene.placements.length)throw Error('expected empty studio');
  const asset=key=>store.importBytes(projectId,readFileSync('Client/Desktop/assets/'+key+'.png'),'重开样本.png');
  const p=addImage(scene,await asset('config'),{x:352,y:186},domainId);
  acceptResult(scene,{id:'sample-reopen',projectId,placementId:p.placementId,artifactId:p.artifactId,
    reference:reference(scene,p),prompt:'离线重启样本',output:await asset('os')});
  const a=scene.artifacts[p.artifactId];
  if(p.activeVersionId!=='v2')throw Error('missing version');
  a.adoptedVersionId='v2';
  await store.save({projectId,scene,revision});
})().catch(e=>{console.error(e);process.exitCode=1});
"""


def run(exe, output, baseline):
    receipt = json.loads(Path(str(exe) + ".build.json").read_text(encoding="utf-8-sig"))
    if receipt["build"]["edition"] != "research" or digest(exe) != receipt["binarySHA"].lower():
        raise RuntimeError("unexpected executable")
    report = {"build": receipt["build"]["build_id"], "binary": receipt["binarySHA"], "runs": []}
    with tempfile.TemporaryDirectory(prefix="aieyra-canvas-boot-") as temp:
        root = Path(temp)
        env = {k: v for k, v in os.environ.items() if not k.upper().startswith(("AIEYRA_", "DEEPSEEK_", "OPENAI_"))}
        for key, part in {"LOCALAPPDATA": "Local", "APPDATA": "Roaming", "TEMP": "Temp",
                          "TMP": "Temp", "USERPROFILE": "", "HOME": ""}.items():
            (root / part).mkdir(exist_ok=True)
            env[key] = str(root / part)
        profile = root / "Local" / "AieyraOS-PublicSource" / "CoreData"
        marker = profile / ".aieyra-userdata.json"

        def identity():
            data = json.loads(marker.read_text(encoding="utf-8-sig"))
            if data.get("state") != "ready":
                raise RuntimeError("incomplete disposable profile")
            return data["id"]

        env.update(HTTP_PROXY="http://127.0.0.1:1", HTTPS_PROXY="http://127.0.0.1:1",
                   ALL_PROXY="http://127.0.0.1:1", NO_PROXY="127.0.0.1,localhost")

        def canvas():
            found, = profile.rglob("workspace/projects/proj-*/scene.json")
            return found

        def read_scene():
            return json.loads(canvas().read_text(encoding="utf-8-sig"))["scene"]

        def check_scene(expected, label):
            saved = read_scene()
            for key in ("projectId", "camera", "expert", "artifacts", "placements", "drafts", "folders"):
                if expected.get(key) != saved.get(key):
                    raise RuntimeError(f"{label}: changed {key}")
            artifact, = saved["artifacts"].values()
            for version in artifact["versions"]:
                if digest(canvas().parent / "assets" / version["file"]) != version["sha256"]:
                    raise RuntimeError(f"{label}: version bytes changed")
            return saved

        def seed(project, action):
            subprocess.run(["node", "-e", SEED, str(canvas().parents[2]), action],
                           cwd=project / "核心" / "OS", creationflags=subprocess.CREATE_NO_WINDOW,
                           env=env, check=True, timeout=25)
            return read_scene()

        def open_canvas(*args):
            return visit(*args, expand=True)

        prior_id = old_scene = None
        if baseline:
            origin = baseline / "Aieyra OS.exe"
            expected = digest(origin)
            tag = BASELINES.get(expected)
            if not tag:
                raise RuntimeError("unverified baseline binary")
            old = root / "before" / "Aieyra OS.exe"
            shutil.copytree(baseline, old.parent)
            if digest(old) != expected:
                raise RuntimeError("baseline copy differs")
            report["baselineVersion"] = tag
            report["baselineSHA256"] = expected
            report["baseline"] = launch(old, env, output, 3, open_canvas if tag in ("0.3.2", "0.3.3") else None)
            prior_id = identity()
            if tag in ("0.3.2", "0.3.3"):
                # Exercise the old compiled reader AND its matching store. No
                # production app data or unverified third-party fixture involved.
                old_scene = seed(old.parent, "seed")

        first = launch(exe, env, output, 1, visit if old_scene else open_canvas)
        report["runs"].append(first)
        identity_one = identity()
        if prior_id and identity_one != prior_id:
            raise RuntimeError("upgrade replaced the old profile")
        if old_scene:
            check_scene(old_scene, "upgrade")
            report["upgradePreserved"] = True
        expected_scene = seed(ROOT, "revise" if old_scene else "seed")
        second = launch(exe, env, output, 2, visit)
        report["runs"].append(second)
        after = check_scene(expected_scene, "restart")
        if identity_one != identity() or digest(exe) != report["binary"]:
            raise RuntimeError("profile or executable changed")
        if first["workspace"][-1]["sha256"] == second["workspace"][0]["sha256"]:
            raise RuntimeError("fixture was not displayed")
        artifact, = after["artifacts"].values()
        if old_scene:
            report["rollback"] = launch(old, env, output, 4, visit)
            check_scene(expected_scene, "rollback")
            if identity_one != identity() or digest(old) != report["baselineSHA256"]:
                raise RuntimeError("rollback changed profile or installation")
            report["rollbackPreserved"] = True
        report.update(preservedProfile=True, project=after["projectId"], camera=after["camera"],
                      expanded=after["expert"]["open"], versions=len(artifact["versions"]),
                      draftPreserved="artist-default/generate" in after["drafts"],
                      selected=after["placements"][0]["activeVersionId"], adopted=artifact["adoptedVersionId"])
    (output / "report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report), flush=True)


if __name__ == "__main__":
    if not ctypes.windll.user32.SetThreadDpiAwarenessContext(ctypes.c_void_p(-4)):
        raise RuntimeError("could not select physical pixel coordinates")
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--candidate", action="store_true")
    args = parser.parse_args()
    target = ROOT / ("Aieyra OS-R2-verify.exe" if args.candidate else "Aieyra OS.exe")
    out = Path(os.environ["LOCALAPPDATA"]) / "AieyraOS-PublicSource" / "AIDEBUG" / "workspace-startup" / uuid.uuid4().hex
    out.mkdir(parents=True)
    print(out, flush=True)
    run(target, out, args.baseline)

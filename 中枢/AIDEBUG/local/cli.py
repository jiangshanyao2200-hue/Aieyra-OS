"""Explicit local training entry. Desktop startup never imports the trainer."""
import argparse
import hashlib
import json
import math
import re
from datetime import datetime, timezone
import os
from pathlib import Path
import subprocess
import time
import uuid
import atlas
import catalog
import subconscious

STREAMS = {
    'walks': ('walk', 'desktop-walk', 'same-instance-native-input'),
    'hub-profile': ('hub', 'hub-profile', 'same-instance-native-input'),
    'contact-lab': ('contacts', 'contact-lab', 'same-instance-isolated-dom'),
}
SAFE_ID_RE = re.compile(r'^[a-z0-9._-]{1,48}$')


def ingest_receipts(db, directory, streams):
    """Observations retain their origin and verdict; only reviewed examples teach outcomes."""
    subconscious.setup(db)
    results = {stream: ingest_stream(db, directory / stream, stream) for stream in streams}
    return {**{key: sum(r[key] for r in results.values()) for key in ('seen','added','skipped')},
            'examplesCreated':0, 'streams':results}


def _extract_replay_frame_stats(checks, actions=None):
    max_frame = 0.0
    long_frames = 0
    total_dur = 0.0
    max_dur = 0.0
    durations = []
    for chk in checks:
        if not isinstance(chk, dict):
            continue
        dur = chk.get('durationMs')
        if type(dur) in (int, float) and math.isfinite(dur) and dur >= 0:
            total_dur += float(dur)
            max_dur = max(max_dur, float(dur))
            durations.append(float(dur))
        phase = chk.get('phase')
        if isinstance(phase, dict):
            pm = phase.get('metrics')
            if isinstance(pm, dict):
                mf = pm.get('max')
                lf = pm.get('long')
                if type(mf) in (int, float) and math.isfinite(mf) and mf >= 0:
                    max_frame = max(max_frame, float(mf))
                if type(lf) in (int, float) and math.isfinite(lf) and lf >= 0:
                    long_frames += int(lf)
        val = chk.get('value')
        if isinstance(val, dict):
            wt = val.get('wheelTiming')
            if isinstance(wt, dict):
                wmax = wt.get('max')
                wover = wt.get('over33')
                if type(wmax) in (int, float) and math.isfinite(wmax) and wmax >= 0:
                    max_frame = max(max_frame, float(wmax))
                if type(wover) in (int, float) and math.isfinite(wover) and wover >= 0:
                    long_frames += int(wover)
            samples = val.get('samples')
            if isinstance(samples, list):
                for smp in samples:
                    sm = smp.get('metrics') if isinstance(smp, dict) else None
                    if isinstance(sm, dict):
                        smf = sm.get('max')
                        slf = sm.get('long')
                        if type(smf) in (int, float) and math.isfinite(smf) and smf >= 0:
                            max_frame = max(max_frame, float(smf))
                        if type(slf) in (int, float) and math.isfinite(slf) and slf >= 0:
                            long_frames += int(slf)
    act_latencies = sorted(
        float(a['elapsedMs'])
        for a in (actions or [])
        if isinstance(a, dict) and type(a.get('elapsedMs')) in (int, float) and math.isfinite(a['elapsedMs']) and a['elapsedMs'] >= 0
    )
    action_p95 = act_latencies[min(len(act_latencies) - 1, int(len(act_latencies) * 0.95))] if act_latencies else 0.0
    mean_dur = (total_dur / len(durations)) if durations else 0.0
    return round(total_dur, 2), round(max_dur, 2), round(mean_dur, 2), round(max_frame, 2), long_frames, round(action_p95, 2)


def _scene_expected_checks():
    net_file = Path(__file__).resolve().parents[1] / 'network.json'
    counts = {}
    if net_file.is_file():
        net = subconscious._read_json_unlinked(net_file, {}, max_bytes=16 * 1024 * 1024, base_root=net_file.parent)
        if isinstance(net, dict):
            try:
                by_scene = {}
                for edge in net.get('edges', []):
                    if not isinstance(edge, dict):
                        continue
                    # A chain may span multiple scenarios. Each AI-CHECK belongs
                    # only to the scenario named by its own prefix.
                    scenes = edge.get('scenes') or []
                    for cid in edge.get('checks') or []:
                        if isinstance(cid, str) and '.' in cid:
                            prefix = cid.split('.', 1)[0]
                            if prefix in scenes:
                                by_scene.setdefault(prefix, set()).add(cid)
                all_ids = set()
                for node in net.get('nodes', []):
                    if isinstance(node, dict):
                        all_ids.update(node.get('checkIds') or node.get('checks') or [])
                for cid in all_ids:
                    if isinstance(cid, str) and '.' in cid:
                        prefix = cid.split('.')[0]
                        if prefix and prefix not in ('map', 'edition'):
                            by_scene.setdefault(prefix, set()).add(cid)
                counts = {sc: len(cids) for sc, cids in by_scene.items() if cids}
            except (OSError, ValueError, TypeError):
                pass
    return counts


def _replay_decision(replays, scene, passed):
    """Separate assertion outcomes from interrupted or incomplete probes."""
    if len(replays) != 1 or not isinstance(replays[0], dict) or replays[0].get('scene') != scene:
        return 'unknown'
    replay = replays[0]
    states = {}
    for check in replay.get('checks') or []:
        if not isinstance(check, dict):
            return 'unknown'
        cid, state = check.get('id'), check.get('status')
        if (not isinstance(cid, str) or not cid.startswith(scene + '.') or cid in states
                or state not in ('pass', 'fail', 'blocked', 'na')):
            return 'unknown'
        states[cid] = state
    first = next((cid for cid, state in states.items() if state in ('fail', 'blocked')), None)
    if replay.get('firstBreak') != first:
        return 'unknown'
    if passed:
        return 'pass' if first is None and 'pass' in states.values() else 'unknown'
    return states.get(first, 'unknown')


def ingest_replays(db, directory, refresh=False, require_seal=False):
    """Ingest cryptographically verified isolated AIDEBUG replay receipts as observations only."""
    subconscious.setup(db)
    expected_by_scene = _scene_expected_checks()
    runs_folder = directory / 'runs'
    seen = added = skipped = 0
    if not runs_folder.is_dir() or not catalog.unlinked(runs_folder):
        return {'seen': 0, 'added': 0, 'skipped': 0, 'examplesCreated': 0}
    for obs_file in sorted(runs_folder.glob('*/observation.json')):
        try:
            folder = obs_file.parent
            if not catalog.unlinked_within(folder, runs_folder):
                raise ValueError('invalid observation folder')
            raw = subconscious._read_bounded_unlinked(obs_file, 8_000_000, base_root=runs_folder)
            trace_file = folder / 'trace.jsonl'
            if not trace_file.exists():
                trace_file = folder / 'trace.json'
            trace_raw = subconscious._read_bounded_unlinked(trace_file, 24_000_000, base_root=runs_folder)
            run = json.loads(raw)
            expected_trace = run.get('traceSHA256')
            binary_sha = run.get('binarySHA256')
            passed_flag = run.get('passed')
            report = run.get('report')
            if (not isinstance(expected_trace, str) or not re.fullmatch(r'[0-9a-f]{64}', expected_trace)
                    or not isinstance(binary_sha, str) or not re.fullmatch(r'[0-9a-f]{64}', binary_sha)
                    or type(passed_flag) is not bool or not isinstance(report, dict)):
                raise ValueError('unattested replay receipt')
            actual_trace = hashlib.sha256(trace_raw).hexdigest()
            if actual_trace != expected_trace:
                raise ValueError('trace digest mismatch')
            build_id = binary_sha[:32]
            revision = hashlib.sha256(raw).hexdigest()
            now_ts = time.time()
            at = float(obs_file.stat().st_mtime)
            scene_id = 'settings-controls'
            ident_scene = None
            sealed = False
            id_file = folder / 'identity.json'
            if require_seal and not id_file.exists():
                raise ValueError('unsealed replay missing identity.json')
            if id_file.exists():
                ident = json.loads(subconscious._read_bounded_unlinked(id_file, 256_000, base_root=runs_folder))
                if ident.get('schema') != 'aieyra.hub.evidence/1' or ident.get('frozen') is not True:
                    raise ValueError('unfrozen evidence')
                if ident.get('fault') is not None or ident.get('binarySHA') != binary_sha:
                    raise ValueError('fault or binary mismatch')
                if ident.get('receiptSHA') != revision:
                    raise ValueError('receipt digest mismatch')
                if ident.get('probeExit') != (0 if passed_flag else 1):
                    raise ValueError('probe exit mismatch')
                b_meta = ident.get('build') if isinstance(ident.get('build'), dict) else {}
                bid = b_meta.get('build_id')
                if not isinstance(bid, str) or not re.fullmatch(r'[0-9a-f]{32}', bid):
                    raise ValueError('missing build_id')
                build_id = bid
                isc = ident.get('scene')
                if isinstance(isc, str) and SAFE_ID_RE.fullmatch(isc):
                    scene_id = isc
                    ident_scene = isc
                fin = ident.get('finished')
                if not isinstance(fin, str) or not fin.strip():
                    raise ValueError('missing finished timestamp')
                parsed_fin = datetime.fromisoformat(fin.replace('Z', '+00:00'))
                if parsed_fin.tzinfo is None:
                    raise ValueError('naive finished timestamp')
                at = parsed_fin.timestamp()
                sealed = True
            if not math.isfinite(at) or at <= 0.0 or at > now_ts + 60.0:
                raise ValueError('invalid or future replay timestamp')
            replays = report.get('replays') if isinstance(report.get('replays'), list) else []
            if any(isinstance(item, dict) and item.get('fault') for item in replays):
                raise ValueError('fault-injected run excluded')
            checks = []
            replay_scenes = set()
            for item in replays:
                if isinstance(item, dict):
                    sc = item.get('scene')
                    if isinstance(sc, str) and SAFE_ID_RE.fullmatch(sc):
                        scene_id = sc
                        replay_scenes.add(sc)
                    if isinstance(item.get('checks'), list):
                        checks.extend(item['checks'])
            if ident_scene and replay_scenes and ident_scene not in replay_scenes:
                raise ValueError('scene mismatch between identity and report')
            if passed_flag and not checks:
                raise ValueError('zero-check pass verdict')
            if passed_flag and any(isinstance(c, dict) and c.get('status') not in (None, 'pass', 'na') for c in checks):
                raise ValueError('inconsistent pass verdict with non-passing checks')
            verdict = _replay_decision(replays, scene_id, passed_flag)
            eligible = sealed and ident_scene == scene_id and verdict in ('pass', 'fail')
            part = run.get('part')
            part_id = part if isinstance(part, str) and SAFE_ID_RE.fullmatch(part) else 'probe'
            steps = report.get('steps') if isinstance(report.get('steps'), list) else []
            actions = report.get('actions') if isinstance(report.get('actions'), list) else []
            panels = report.get('panels') if isinstance(report.get('panels'), list) else []
            raw_files = run.get('files')
            if isinstance(raw_files, dict):
                capture_count = sum(
                    1 for v in raw_files.values()
                    if (isinstance(v, str) and v.strip()) or (isinstance(v, dict) and v)
                )
            elif isinstance(raw_files, list):
                capture_count = sum(
                    1 for v in raw_files
                    if (isinstance(v, str) and v.strip()) or (isinstance(v, dict) and v)
                )
            else:
                capture_count = 0
            loaded = report.get('loadedSources')
            source_count = len(loaded) if isinstance(loaded, (dict, list)) else 0
            total_dur, max_dur, mean_dur, max_frame, long_frames, action_p95 = _extract_replay_frame_stats(checks, actions)
            expected_checks = expected_by_scene.get(scene_id, max(1, len(checks)))
            completion_ratio = round(min(2.0, len(checks) / max(1, expected_checks)), 4)
            actions_per_expected = round(len(actions) / max(1, expected_checks), 2)
            revision = hashlib.sha256(raw).hexdigest()
            metrics = {
                '_build': build_id,
                'replay_scene': scene_id,
                'part': part_id,
                'check_count': len(checks),
                'expected_checks': expected_checks,
                'check_completion_ratio': completion_ratio,
                'actions_per_expected_check': actions_per_expected,
                'step_count': len(steps),
                'action_count': len(actions),
                'action_p95_ms': action_p95,
                'panel_count': len(panels),
                'capture_count': capture_count,
                'source_count': source_count,
                'total_duration_ms': total_dur,
                'max_check_duration_ms': max_dur,
                'mean_check_duration_ms': mean_dur,
                'max_frame_ms': max_frame,
                'long_frames': long_frames,
                'status': verdict,
            }
            origin = {
                'mode': 'local',
                'receiptSHA256': revision,
                'traceSHA256': expected_trace,
                'binarySHA256': binary_sha,
                'source': 'isolated-replay',
                'scenario': scene_id,
                'sealed': sealed,
                'verifiedDecision': eligible,
                'attribution': 'verified-replay-receipt',
            }
            with db:
                sql = 'insert or replace into sc_observations values(?,?,?,?,?,?,?,?)' if refresh else 'insert or ignore into sc_observations values(?,?,?,?,?,?,?,?)'
                count = db.execute(
                    sql,
                    ('replay-' + revision, 'aidebug-replay', 'aidebug', at, build_id,
                     json.dumps(metrics, sort_keys=True), json.dumps(origin, sort_keys=True), 1.0 if eligible else 0.0),
                ).rowcount
            added += count
            seen += 1
        except (OSError, ValueError, KeyError, TypeError, AttributeError, OverflowError):
            skipped += 1
    return {'seen': seen, 'added': added, 'skipped': skipped, 'examplesCreated': 0}


def curate_replay_examples(db, refresh=False):
    """Explicitly materialize verified replay observations into leak-free supervised examples."""
    subconscious.setup(db)
    rows = db.execute(
        "select id, at, payload, provenance from sc_observations "
        "where kind='aidebug-replay' and source='aidebug' and quality>=1.0 order by at, id"
    ).fetchall()
    created = updated = skipped = 0
    source = 'aidebug:verified-replay'
    with db:
        db.execute('begin immediate')
        for row in rows:
            obs_id = row['id']
            # Older imports could assign quality=1 to a blocked or unsealed
            # attempt. Keep the history readable; only a checked re-import
            # can establish an assertion verdict for new supervision.
            origin = subconscious._loads(row['provenance'], {})
            if (not isinstance(origin, dict) or origin.get('sealed') is not True
                    or origin.get('verifiedDecision') is not True):
                skipped += 1
                continue
            exists = db.execute(
                'select id from sc_examples where observation_id=? and source=? limit 1',
                (obs_id, source),
            ).fetchone()
            if exists and not refresh:
                skipped += 1
                continue
            payload = json.loads(row['payload'])
            verdict = payload.get('status')
            if verdict not in ('pass', 'fail'):
                skipped += 1
                continue
            # Strip verdict from features to guarantee zero target leakage.
            features = {k: v for k, v in payload.items() if k != 'status'}
            degraded = verdict == 'fail'
            target = {
                'state': 'degraded' if degraded else 'nominal',
                'tone': 'alert' if degraded else 'calm',
                'program': 'investigate' if degraded else 'continue',
            }
            if exists and refresh:
                db.execute(
                    'update sc_examples set features=?, target=? where id=?',
                    (json.dumps(features, sort_keys=True), json.dumps(target, sort_keys=True), exists['id']),
                )
                updated += 1
                continue
            ex_id = 'ex-replay-' + hashlib.sha256((obs_id + ':' + source).encode()).hexdigest()[:28]
            cur = db.execute(
                'insert or ignore into sc_examples values(?,?,?,?,?,?,?)',
                (ex_id, float(row['at']), json.dumps(features, sort_keys=True),
                 json.dumps(target, sort_keys=True), source, None, obs_id),
            )
            created += cur.rowcount if cur.rowcount and cur.rowcount > 0 else 0
    out = {'observations': len(rows), 'examplesCreated': created, 'alreadyCurated': skipped}
    if refresh:
        out['examplesUpdated'] = updated
    return out

def ingest_stream(db, folder, stream):
    prefix, kind, source = STREAMS[stream]
    allowed = {'frameCount', 'maxFrameMs', 'over32ms', 'longTasks', 'layoutShift'}
    added = seen = skipped = 0
    if not folder.is_dir() or not catalog.unlinked(folder):
        return {'seen': 0, 'added': 0, 'skipped': 0}
    for file in sorted(folder.glob('*.json')):
        try:
            raw = subconscious._read_bounded_unlinked(file, 2_000_000, base_root=folder)
            run = json.loads(raw)
            report = run['report']
            build = run['build']['build_id']
            status, steps = report['status'], report['steps']
            if run.get('online') is not True or report.get('source') != source or not re.fullmatch('[0-9a-f]{32}', build):
                raise ValueError('unattributed receipt')
            if run.get('scenario',stream) != stream or status not in ('pass','fail','blocked') or not isinstance(steps,list):
                raise ValueError('unexpected scenario or verdict')
            if source == 'same-instance-isolated-dom' and report.get('input') != 'synthetic-dom-events':
                raise ValueError('unknown input')
            parsed = datetime.fromisoformat(run['observedAt'].replace('Z', '+00:00'))
            if not parsed.tzinfo:
                raise ValueError('unknown timezone')
            at = parsed.timestamp()
            if not math.isfinite(at) or at > time.time() + 60.0:
                raise ValueError('future stream timestamp')
            revision = hashlib.sha256(raw).hexdigest()
            metrics = {k:v for k,v in (report.get('performance') or {}).items()
                       if k in allowed and type(v) in (int,float) and math.isfinite(v) and v >= 0}
            passed = sum(step['pass'] is True for step in steps)
            if any(type(step['pass']) is not bool for step in steps):
                raise ValueError('invalid assertion')
            if status=='pass' and (not steps or passed!=len(steps) or
                                   (source=='same-instance-native-input' and report.get('restored') is not True)):
                raise ValueError('inconsistent pass')
            metrics.update(_build=build, steps=len(steps), passed=passed, status=status)
            if type(report.get('restored')) is bool:
                metrics['restored'] = report['restored']
            origin = {'mode':'local', 'receiptSHA256':revision, 'source':source, 'scenario':stream,
                      'attribution':'receipt' if 'scenario' in run else 'legacy-directory'}
            if re.fullmatch('[0-9a-f]{64}', run.get('runtime') or ''):
                origin['runtime'] = run['runtime']
            with db:
                count = db.execute('insert or ignore into sc_observations values(?,?,?,?,?,?,?,?)',
                    (prefix+'-'+revision, kind, 'aidebug', at, build, json.dumps(metrics),
                     json.dumps(origin), 1)).rowcount
            added += count
            seen += 1
        except (OSError, ValueError, KeyError, TypeError, AttributeError, OverflowError):
            skipped += 1
    return {'seen':seen, 'added':added, 'skipped':skipped}

# Delegate release, loaded source and capture validation to the same verifier
# that publishes the desktop snapshot. Only the fields below leave the reader.
_REPLAY_READER = r"""
import fs from 'node:fs';
import path from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {buildGraph} from './hub.mjs';
import {diskBuild,resourceStatus} from './launch-status.mjs';
import {project,sourceIdentity} from './project-sources.mjs';
import {verifyEvidence} from './evidence.mjs';
const [scene,dir]=process.argv.slice(2);
const disk=diskBuild(project('Aieyra OS.exe'));
if(disk.state!=='pass')throw Error('release');
const current=sourceIdentity(),resources=resourceStatus(disk.build,current.runtime,disk);
const checks=Object.values(buildGraph().checks).filter(row=>row.scene===scene).map(row=>row.id).sort();
if(resources.state!=='match'||!checks.length)throw Error('scope');
const scope={build:disk.build.build_id,builtAt:disk.build.built_at,binarySHA:disk.binarySHA,...current,checks};
let run=null;
if(dir){
 const {meta,data,reasons}=verifyEvidence(dir,current,disk,resources);
 const report=data.report,rep=report.replays?.[0],step=report.steps?.[0];
 const trace=fs.readFileSync(path.join(dir,'trace.jsonl'),'utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line));
 const command=trace[0]?.command;
 if(reasons.length||meta.scene!==scene||meta.fault!==null||rep?.fault!=null||!rep||
    !Object.hasOwn(data.files,'matrix.json')||report.capture!=='renderer'||
    !isDeepStrictEqual(JSON.parse(fs.readFileSync(path.join(dir,'captures/matrix.json'),'utf8')),report)||
    (data.passed&&!isDeepStrictEqual(trace[0]?.value,rep))||
    data.scene!=='settings-controls'||report.part!=='ui-probe'||report.passed!==data.passed||
    report.steps?.length!==1||step.op!=='replay'||step.ok!==data.passed||report.shutdown?.error||
    trace.length!==2||command?.op!=='replay'||command.scene!==scene||command.fault!=null||
    trace[0].ok!==data.passed||trace[1].command?.op!=='end'||trace[1].ok!==true||
    meta.probeExit!==(data.passed?0:1))throw Error('replay');
 run={finished:meta.finished,receiptSHA:meta.receiptSHA,passed:data.passed,
      checks:rep.checks.map(c=>[c.id,c.status]),firstBreak:rep.firstBreak};
}
console.log(JSON.stringify({scope,run}));
"""


def _replay_identity(scene, folder=None):
    cmd = ['node', '--input-type=module', '-', scene]
    if folder:
        cmd.append(str(folder))
    try:
        result = subprocess.run(cmd, cwd=Path(__file__).resolve().parents[1], input=_REPLAY_READER,
                                capture_output=True, encoding='utf-8', timeout=60,
                                creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise ValueError('回放核验进程不可用或超时') from exc
    if result.returncode:
        raise ValueError('回放未通过当前构建、场景或实窗证据核验')
    try:
        return json.loads(result.stdout)
    except ValueError as exc:
        raise ValueError('回放核验输出格式无效') from exc


def _forecast_store(db):
    subconscious.setup(db)
    db.execute("""create table if not exists sc_replay_forecasts(
        id text primary key, build text not null, scene text not null, frozen text not null,
        receipt text unique, feedback text, unique(build,scene))""")


def _stamp(value):
    dt = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if not dt.tzinfo:
        raise ValueError('回放缺少时区')
    return dt.timestamp()


def forecast(db, scene, build=None):
    """One immutable prediction per release and scene, independent of the training corpus."""
    if not SAFE_ID_RE.fullmatch(scene):
        raise ValueError('场景编号无效')
    scope = _replay_identity(scene)['scope']
    if build is not None and build != scope['build']:
        raise ValueError('指定构建与磁盘版本不一致')
    build = scope['build']
    _forecast_store(db)
    existing = db.execute('select frozen from sc_replay_forecasts where build=? and scene=?', (build, scene)).fetchone()
    if existing:
        frozen = json.loads(existing[0])
        if frozen['scope'] != scope:
            raise ValueError('该构建的回放范围已变化')
        return frozen
    cutoff = min(time.time(), _stamp(scope['builtAt']))
    feedback = [json.loads(row[0]) for row in db.execute(
        'select feedback from sc_replay_forecasts where scene=? and build<>? and feedback is not null',
        (scene, build))]
    # Receipts can also enter via explicit ingest-replays. Count them once.
    feedback = [r for r in feedback if r['recordedAt'] < cutoff]
    ranking = subconscious.risk_ranking(db, build, before_build=cutoff, planned_checks={scene: len(scope['checks'])},
                                       exclude_receipts={'replay-' + r['receiptSHA'] for r in feedback})
    prior = next((s for s in ranking['scenes'] if s['scene'] == scene), {})
    runs, failures = prior.get('runs', 0), prior.get('failures', 0)
    model_p = prior.get('modelDegradedProb')
    # Same four prior observations as risk-ranking. With no usable model,
    # Beta(0.5, 3.5) is the fallback. No evidence still means no prediction.
    mass = failures + 4 * (model_p if model_p is not None else 0.125)
    samples = runs + len(feedback)
    probability = (mass + sum(r['outcome'] == 'fail' for r in feedback)) / (4 + samples) if samples else None
    frozen = {
        'schema': 'aieyra.central.forecast/1', 'id': uuid.uuid4().hex, 'build': build, 'scene': scene,
        'scope': scope, 'historyBefore': cutoff, 'historicalRuns': runs,
        'historicalFailures': failures, 'feedbackCount': len(feedback), 'modelVersion': ranking['modelVersion'],
        'modelProbability': model_p, 'reviewPriority': prior.get('riskScore') if runs else None,
        'probability': round(probability, 6) if probability is not None else None, 'examplesCreated': 0,
    }
    with db:
        db.execute('begin immediate')
        frozen['frozenAt'] = time.time()
        db.execute('insert or ignore into sc_replay_forecasts(id,build,scene,frozen) values(?,?,?,?)',
                   (frozen['id'], build, scene, json.dumps(frozen)))
        saved = json.loads(db.execute('select frozen from sc_replay_forecasts where build=? and scene=?',
                                      (build, scene)).fetchone()[0])
        if saved['scope'] != scope:
            raise ValueError('该构建的回放范围已变化')
        return saved


def _next_run(directory, frozen):
    # Hub stamps the default directory before launching. A finish timestamp
    # alone would allow scoring a run already underway when we froze.
    scene = frozen['scene']
    deferred = 0
    pattern = re.compile(r'(\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.\d{3}Z)-' + re.escape(scene) + r'-[a-zA-Z0-9]{6}')
    for path in sorted((directory / 'runs').glob('*-' + scene + '-??????')):
        match = pattern.fullmatch(path.name)
        if not match:
            continue
        start = datetime.strptime(match[1], '%Y-%m-%dT%H-%M-%S.%fZ').replace(tzinfo=timezone.utc).timestamp()
        if start <= frozen['frozenAt']:
            continue
        if not catalog.unlinked(path) or not path.is_dir() or path.resolve().parent != (directory / 'runs').resolve():
            raise ValueError('回放目录无效')
        if not (path / 'identity.json').is_file():
            deferred += 1
            continue
        proof = _replay_identity(scene, path)
        run = proof['run']
        finished = _stamp(run['finished'])
        if proof['scope'] != frozen['scope'] or not start <= finished <= time.time():
            raise ValueError('回放构建、来源或时间不匹配')
        checks, expected = dict(run['checks']), set(frozen['scope']['checks'])
        if not checks or len(checks) != len(run['checks']) or not checks.keys() <= expected:
            raise ValueError('实测检查归属不明')
        if run['passed']:
            if checks.keys() != expected or set(checks.values()) != {'pass'}:
                raise ValueError('通过记录缺少完整实测')
        elif checks.get(run.get('firstBreak')) == 'blocked' and 'fail' not in checks.values():
            deferred += 1
            continue
        elif checks.get(run.get('firstBreak')) != 'fail':
            raise ValueError('没有可核验的失败断点')
        # Select the first decision, even when a subsequent rerun passes.
        return run, start, finished, deferred
    raise ValueError('回放未封存或受阻，请在同版重测' if deferred else '未找到预测后启动的同场景默认隔离回放')


def feedback(db, directory, forecast_id):
    _forecast_store(db)
    row = db.execute('select frozen,feedback from sc_replay_forecasts where id=?', (forecast_id,)).fetchone()
    if not row:
        raise ValueError('未找到该预测')
    if row['feedback']:
        return json.loads(row['feedback'])
    frozen = json.loads(row['frozen'])
    run, start, finished, deferred = _next_run(directory, frozen)
    p = frozen['probability']
    result = {
        'schema': 'aieyra.central.feedback/1', 'id': forecast_id, 'build': frozen['build'], 'scene': frozen['scene'],
        'receiptSHA': run['receiptSHA'], 'startedAt': start, 'finishedAt': finished, 'recordedAt': time.time(),
        'deferred': deferred, 'firstBreak': run.get('firstBreak'),
        'outcome': 'pass' if run['passed'] else 'fail', 'probability': p, 'examplesCreated': 0,
        'brierScore': round((p - int(not run['passed'])) ** 2, 8) if p is not None else None,
    }
    with db:
        db.execute('begin immediate')
        if db.execute('select 1 from sc_replay_forecasts where receipt=? and id<>?',
                      (run['receiptSHA'], forecast_id)).fetchone():
            raise ValueError('该实窗收据已用于另一条预测')
        db.execute('update sc_replay_forecasts set receipt=?,feedback=? where id=? and feedback is null',
                   (run['receiptSHA'], json.dumps(result), forecast_id))
        return json.loads(db.execute('select feedback from sc_replay_forecasts where id=?', (forecast_id,)).fetchone()[0])


def distill_growth_memories(db):
    """Explicitly distill verified, sanitized growth baselines from local DB facts into sc_memories."""
    subconscious.setup(db)
    pulse = growth_pulse(db)
    candidates = []

    active = pulse.get('activeModel')
    if isinstance(active, dict) and active.get('version'):
        acc = active.get('validationAccuracy')
        f1 = active.get('validationMacroF1')
        brier = active.get('validationBrier')
        ece = active.get('validationEce')
        candidates.append((
            'growth.model.active',
            {
                'summary': (
                    f"本地潜意识现役模型 {active['version']} 校准基线："
                    f"留出集准确率 {round((acc or 0) * 100, 2)}%，macroF1 {f1}，Brier {brier}，ECE {ece}"
                ),
                'version': active['version'],
                'algorithm': active.get('algorithm'),
                'trainSamples': active.get('trainSamples'),
                'validationSamples': active.get('validationSamples'),
                'validationAccuracy': acc,
                'validationMacroF1': f1,
                'validationBrier': brier,
                'validationEce': ece,
                'inferenceP95Ms': pulse.get('inferenceP95Ms'),
            },
            0.95,
        ))

    learning = pulse.get('learning') or {}
    if learning.get('withFeedback', 0) > 0:
        candidates.append((
            'growth.forecast.calibration',
            {
                'summary': (
                    f"前瞻回放预测校准记录：{learning.get('forecasts', 0)} 条预测，"
                    f"{learning.get('forecastScored', 0)} 条已评 Brier {learning.get('forecastBrier')}，"
                    f"历史失败率 {learning.get('forecastFailRate')}"
                ),
                'forecasts': learning.get('forecasts', 0),
                'withFeedback': learning.get('withFeedback', 0),
                'forecastScored': learning.get('forecastScored', 0),
                'forecastBrier': learning.get('forecastBrier'),
                'forecastFailRate': learning.get('forecastFailRate'),
                'latestRunState': learning.get('latest'),
            },
            0.95,
        ))

    rr_full = subconscious.risk_ranking(db)
    observed_risk = [
        {
            'scene': s.get('scene'),
            'riskScore': s.get('riskScore'),
            'historicalFailRate': s.get('historicalFailRate'),
            'runs': s.get('runs'),
            'failures': s.get('failures'),
        }
        for s in (rr_full.get('scenes') or [])
        if (s.get('runs') or 0) > 0
    ][:5]
    if observed_risk:
        names = '、'.join(f"{s['scene']}({s['failures']}/{s['runs']})" for s in observed_risk[:4])
        candidates.append((
            'growth.risk.top-scenes',
            {
                'summary': f"高风险回放场景优先级基线：{names}",
                'modelVersion': rr_full.get('modelVersion'),
                'scenes': observed_risk,
            },
            0.9,
        ))

    flaky_scenes = [
        {
            'scene': s.get('scene'),
            'flakyBuilds': s.get('flakyBuilds'),
            'runs': s.get('runs'),
            'failures': s.get('failures'),
        }
        for s in (rr_full.get('scenes') or [])
        if s.get('sameBuildFlaky')
    ][:5]
    if flaky_scenes:
        flaky_names = '、'.join(f"{s['scene']}({s['flakyBuilds']}版抖动)" for s in flaky_scenes[:4])
        candidates.append((
            'growth.risk.flaky-scenes',
            {
                'summary': f"同版非确定性抖动回放场景：{flaky_names}",
                'scenes': flaky_scenes,
            },
            0.9,
        ))

    eq = pulse.get('engineeringQuality') or {}
    if eq.get('nodes'):
        replays = eq.get('observedReplays') or {}
        replay_note = f"，累计实窗回放 {replays.get('pass', 0)} 通过 / {replays.get('fail', 0)} 失败" if replays else ""
        candidates.append((
            'growth.engineering.topology',
            {
                'summary': f"工程拓扑生长基线：{eq.get('nodes')} 个节点，{eq.get('edges', 0)} 条链路{replay_note}",
                'state': eq.get('state'),
                'nodes': eq.get('nodes'),
                'edges': eq.get('edges'),
                'observedReplays': replays,
            },
            0.95,
        ))

    latest_runtime = db.execute(
        "select at, payload from sc_observations where kind='os-runtime' order by at desc, rowid desc limit 1"
    ).fetchone()
    if latest_runtime is not None:
        rt_payload = subconscious._loads(latest_runtime['payload'], {})
        rt_health = rt_payload.get('health') if isinstance(rt_payload, dict) else {}
        rt_metrics = rt_health.get('metrics') if isinstance(rt_health, dict) else {}
        safe_metrics = {
            k: round(float(v), 2)
            for k, v in (rt_metrics or {}).items()
            if k in ('cpu_percent', 'memory_percent', 'disk_free_percent', 'app_processes')
            and type(v) in (int, float) and math.isfinite(v)
        }
        if safe_metrics:
            candidates.append((
                'growth.runtime.host-baseline',
                {
                    'summary': (
                        f"本机运行态遥测基线（状态 {rt_payload.get('status', 'unknown')}）："
                        f"CPU {safe_metrics.get('cpu_percent', '—')}% · 内存 {safe_metrics.get('memory_percent', '—')}% · "
                        f"磁盘可用 {safe_metrics.get('disk_free_percent', '—')}% · 进程 "
                        f"{int(safe_metrics['app_processes']) if 'app_processes' in safe_metrics else '—'}"
                    ),
                    'buildId': rt_health.get('buildId'),
                    'status': rt_payload.get('status'),
                    'metrics': safe_metrics,
                },
                0.85,
            ))

    created = updated = unchanged = 0
    written_keys = []
    for key, value, confidence in candidates:
        encoded = subconscious._json(value)
        action, _ = subconscious.upsert_memory(
            db,
            key,
            value,
            kind='fact',
            confidence=confidence,
            source='aidebug:growth-distill',
        )
        if action == 'unchanged':
            unchanged += 1
        elif action == 'updated':
            updated += 1
        else:
            created += 1
        written_keys.append(key)

    total_active = db.execute('select count(*) from sc_memories where active=1').fetchone()[0]
    return {
        'schema': 'aieyra.central.growth-memories/1',
        'created': created,
        'updated': updated,
        'unchanged': unchanged,
        'totalActive': total_active,
        'keys': written_keys,
        'examplesCreated': 0,
    }


def growth_pulse(db):
    """Read-only sanitized summary of local subconscious health, model calibration and top replay risk."""
    subconscious.setup(db)
    h = subconscious.health(db)
    ts = subconscious.training_status(db)
    rr = subconscious.risk_ranking(db)
    active = next((m for m in ts.get('models', []) if m.get('state') == 'active'), None)
    val = (active or {}).get('metrics', {}).get('validation', {}) if isinstance(active, dict) else {}
    split = (active or {}).get('metrics', {}).get('split', {}) if isinstance(active, dict) else {}
    sit = h.get('situation') if isinstance(h.get('situation'), dict) else {}
    edge_rev, edge_current = atlas.edge_index_state(db)
    indexed_files = db.execute('select count(*) from files').fetchone()[0] if db.execute("select 1 from sqlite_master where type='table' and name='files'").fetchone() else 0
    indexed_edges = db.execute('select count(*) from source_edges').fetchone()[0] if db.execute("select 1 from sqlite_master where type='table' and name='source_edges'").fetchone() else 0
    return {
        'schema': 'aieyra.central.growth-pulse/1',
        'observedAt': h.get('at'),
        'observations': h.get('observations', 0),
        'memories': h.get('memories', 0),
        'examples': ts.get('examples', 0),
        'sourceIndex': {
            'state': 'indexed' if edge_current else 'unindexed',
            'revision': edge_rev,
            'files': indexed_files,
            'edges': indexed_edges,
        },
        'situation': {
            'state': sit.get('state', 'unknown'),
            'freshness': sit.get('freshness', 'unknown'),
            'ageSeconds': sit.get('ageSeconds'),
            'program': sit.get('program'),
            'modelState': (sit.get('model') or {}).get('state') if isinstance(sit.get('model'), dict) else None,
            'modelVersion': (sit.get('model') or {}).get('version') if isinstance(sit.get('model'), dict) else None,
        },
        'learning': h.get('learning', {}),
        'engineeringQuality': h.get('engineeringQuality', {}),
        'activeModel': {
            'version': active.get('version'),
            'algorithm': active.get('algorithm'),
            'trainedAt': active.get('trained_at'),
            'trainSamples': split.get('train'),
            'validationSamples': split.get('validation'),
            'validationAccuracy': val.get('accuracy'),
            'validationMacroF1': val.get('macroF1'),
            'validationBrier': val.get('brierScore'),
            'validationEce': val.get('ece'),
        } if active else None,
        'inferenceP95Ms': ts.get('inferenceP95Ms'),
        'riskSummary': {
            'modelVersion': rr.get('modelVersion'),
            'sceneCount': rr.get('sceneCount', 0),
            'topScenes': [
                {
                    'scene': row.get('scene'),
                    'riskScore': row.get('riskScore'),
                    'historicalFailRate': row.get('historicalFailRate'),
                    'runs': row.get('runs'),
                    'failures': row.get('failures'),
                }
                for row in (rr.get('scenes') or [])[:6]
            ],
        },
    }


# AI-NODE: hub.local | 本地观测 | def main() | foundation.local
def main():
    parser = argparse.ArgumentParser()
    project = Path(__file__).resolve().parents[3]
    layout = json.loads((project / '中枢' / 'Core' / 'profile.json').read_text(encoding='utf-8'))
    if layout != {'schema':1,'installation':'AieyraOS-PublicSource','profile':'CoreData','diagnostics':'AIDEBUG'}:
        parser.error('不支持的研发资料布局')
    local_appdata = os.environ.get('LOCALAPPDATA')
    directory = Path(local_appdata) / layout['installation'] / layout['diagnostics'] if local_appdata else None
    core_data = Path(local_appdata) / layout['installation'] / layout['profile'] if local_appdata else None
    parser.add_argument('--state', type=Path, default=(directory / 'local-model') if directory else None)
    commands = parser.add_subparsers(dest='command', required=True)
    subconscious.commands(commands)
    commands.add_parser('ingest-walks')
    commands.add_parser('ingest-receipts')
    p_ing = commands.add_parser('ingest-replays')
    p_ing.add_argument('--refresh', action='store_true')
    p_ing.add_argument('--require-seal', action='store_true')
    p_cur = commands.add_parser('curate-replays')
    p_cur.add_argument('--refresh', action='store_true')
    commands.add_parser('distill-memories', help='将已验证的潜意识模型、前瞻校准、风险场景与工程拓扑基线显式蒸馏到结构化记忆')
    p_scan = commands.add_parser('scan', help='增量扫描工程源码静态导入与符号索引，供 context-tail 源码上下文召回')
    p_scan.add_argument('--full', action='store_true')
    commands.add_parser('growth-pulse', help='只读输出本地潜意识健康、模型校准与高风险场景汇总')
    p_forecast = commands.add_parser('forecast', help='在默认隔离回放前冻结当前构建的场景失败概率')
    p_forecast.add_argument('--scene', dest='replay_scene', required=True)
    p_forecast.add_argument('--build')
    commands.add_parser('feedback', help='核对预测后首份可判定的同场景隔离回放并记录反馈').add_argument('--id', required=True)
    args = parser.parse_args()
    if args.command not in {'health','growth-pulse','distill-memories','scan','observe-os','forecast','feedback','ingest-walks','ingest-receipts','ingest-replays','curate-replays','training-status','example','train','train-loop','evaluate','checkpoint','resume','memory','context-tail','observe','dream','risk-ranking'} or getattr(args,'scene',None):
        parser.error('仅支持本地结构化训练与潜意识操作')
    if args.state is None:
        parser.error('缺少 LOCALAPPDATA 环境变量，请显式传入 --state 目录')
    if args.command == 'scan':
        result = atlas.scan(project, args.state, full=args.full)
        print(json.dumps(result, ensure_ascii=False))
        return
    db = atlas.connect(args.state, project)
    try:
        if args.command in ('ingest-walks','ingest-receipts'):
            if directory is None:
                parser.error('缺少 LOCALAPPDATA 环境变量，无法定位诊断回执目录')
            result = ingest_receipts(db,directory,STREAMS if args.command=='ingest-receipts' else ('walks',))
        elif args.command == 'ingest-replays':
            if directory is None:
                parser.error('缺少 LOCALAPPDATA 环境变量，无法定位隔离回放目录')
            result = ingest_replays(db, directory, refresh=args.refresh, require_seal=args.require_seal)
        elif args.command == 'curate-replays':
            result = curate_replay_examples(db, refresh=args.refresh)
        elif args.command == 'distill-memories':
            result = distill_growth_memories(db)
        elif args.command == 'observe-os':
            data_root = args.data_root if getattr(args, 'data_root', None) else (str(core_data) if core_data else None)
            if not data_root:
                parser.error('缺少 LOCALAPPDATA 环境变量，请显式传入 --data-root')
            result = subconscious.observe_os(db, root=project, telemetry=args.telemetry, data_root=data_root, learn=args.learn)
        elif args.command == 'growth-pulse':
            result = growth_pulse(db)
        elif args.command in ('forecast', 'feedback'):
            try:
                if args.command == 'feedback' and directory is None:
                    parser.error('缺少 LOCALAPPDATA 环境变量，无法定位隔离回放目录')
                result = forecast(db, args.replay_scene, args.build) if args.command == 'forecast' else feedback(db, directory, args.id)
            except ValueError as exc:
                parser.error(str(exc))
        else:
            result = subconscious.execute(db,args)
        print(json.dumps(result, ensure_ascii=False))
    finally:
        db.close()

if __name__ == '__main__':
    main()

"""Prospective risk uses prior observations, never this run's telemetry."""
from datetime import datetime, timezone
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import atlas
import cli
import subconscious


def stamp(second):
    return datetime.fromtimestamp(second, timezone.utc).isoformat()


class ForecastTests(unittest.TestCase):
    def test_learning_summary_distinguishes_validation_from_failures(self):
        empty = subconscious.learning_summary(self.db)
        self.assertEqual((empty["recent"], empty["forecasts"], empty["withFeedback"]), (0, 0, 0))
        for i, state in enumerate(["failed", "rejected"]):
            self.db.execute("insert into sc_training_runs values(?,?,?,?,?,?,?,?,?)",
                            (str(i), i, i, state, None, None, '{"reasons":["no-holdout-improvement"]}', "{}", "private detail"))
        summary = subconscious.learning_summary(self.db)
        self.assertEqual(summary["states"], {"failed": 1, "rejected": 1})
        self.assertEqual(summary["latest"], "rejected")
        self.assertIn("保留原模型", summary["outcome"])
        self.assertNotIn("private", str(summary))
        self.assertEqual((summary["forecastScored"], summary["forecastBrier"], summary["forecastFailRate"]), (0, None, None))
        # Verify prospective Brier and fail-rate aggregation from verified sc_replay_forecasts
        cli._forecast_store(self.db)
        self.db.execute(
            "insert into sc_replay_forecasts values(?,?,?,?,?,?)",
            ("f1", "a" * 32, "center", "{}", "r1", json.dumps({"outcome": "pass", "brierScore": 0.04})),
        )
        self.db.execute(
            "insert into sc_replay_forecasts values(?,?,?,?,?,?)",
            ("f2", "b" * 32, "center", "{}", "r2", json.dumps({"outcome": "fail", "brierScore": 0.16})),
        )
        with_fb = subconscious.learning_summary(self.db)
        self.assertEqual(with_fb["withFeedback"], 2)
        self.assertEqual(with_fb["forecastScored"], 2)
        self.assertAlmostEqual(with_fb["forecastBrier"], 0.1)
        self.assertAlmostEqual(with_fb["forecastFailRate"], 0.5)

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.db = atlas.connect(self.root / 'model', self.root)
        self.addCleanup(self.db.close)
        subconscious.setup(self.db)
        self.scope = dict(build='a' * 32, builtAt=stamp(90), binarySHA='2' * 64,
                          runtime='3' * 64, scenario='4' * 64, checks=['reading.idle', 'reading.anchor'])
        self.run = dict(receiptSHA='5' * 64, finished=stamp(103), passed=True,
                        checks=[['reading.idle', 'pass'], ['reading.anchor', 'pass']])
        reader = patch.object(cli, '_replay_identity', return_value=dict(scope=self.scope, run=self.run))
        self.reader = reader.start()
        self.addCleanup(reader.stop)
        clock = patch.object(cli, 'time')
        self.clock = clock.start()
        self.addCleanup(clock.stop)
        self.clock.time.return_value = 100

    def history(self, digest, build='b', at=80, status='pass'):
        origin = dict(source='isolated-replay', receiptSHA256=digest)
        payload = dict(_build=build * 32, replay_scene='reading', status=status,
                       total_duration_ms=9876, action_count=80, text='PRIVATE')
        with self.db:
            self.db.execute('insert into sc_observations values(?,?,?,?,?,?,?,?)',
                            ('replay-' + digest, 'aidebug-replay', 'aidebug', at, build * 32,
                             json.dumps(payload), json.dumps(origin), 1.0))

    def folder(self, start=101, suffix='aBC321'):
        prefix = datetime.fromtimestamp(start, timezone.utc).strftime('%Y-%m-%dT%H-%M-%S.000Z')
        path = self.root / 'runs' / (prefix + '-reading-' + suffix)
        path.mkdir(parents=True)
        (path / "identity.json").touch()
        self.clock.time.return_value = 105
        return path

    def test_preflight_filters_target_and_future_features_and_is_immutable(self):
        self.history('1' * 64)
        self.history('2' * 64, build='a', status='fail')
        self.history('3' * 64, at=96, status='fail')
        rows = [dict(features=json.dumps(dict(_build='b' * 32, replay_scene=sc)),
                     target=json.dumps(dict(state=state)), at=80 + i)
                for i, (sc, state) in enumerate([('reading', 'nominal'), ('eyra', 'degraded')])]
        with self.db:
            doc = subconscious._fit(rows)
            self.db.execute('insert into sc_models values(?,?,?,?,?,?,?)',
                            ('m1', doc['algorithm'], 85, json.dumps(doc), '{}', 'active', None))
        with patch.object(subconscious, '_predict', wraps=subconscious._predict) as predict:
            frozen = cli.forecast(self.db, 'reading', self.scope['build'])
            self.assertEqual(predict.call_args.args[1], dict(_build='a' * 32, replay_scene='reading',
                                                            part='ui-probe', expected_checks=2))
        self.assertEqual((frozen['historicalRuns'], frozen['historicalFailures']), (1, 0))
        self.assertIsNotNone(frozen['modelProbability'])
        self.assertNotIn('PRIVATE', str(frozen))
        self.history('4' * 64, status='fail')
        self.assertEqual(cli.forecast(self.db, 'reading'), frozen)
        self.scope['scenario'] = '0' * 64
        with self.assertRaises(ValueError):
            cli.forecast(self.db, 'reading')

    def test_scores_first_failure_once_and_reuses_the_result_without_training(self):
        self.history('1' * 64)
        frozen = cli.forecast(self.db, 'reading')
        self.assertEqual(frozen['probability'], 0.1)
        self.folder(99)  # started before the forecast, even if it finished after
        self.folder(101, 'injection-aBC321')
        with self.assertRaises(ValueError):
            cli.feedback(self.db, self.root, frozen['id'])
        first = self.folder()
        self.folder(102)
        self.run.update(passed=False, checks=[['reading.idle', 'fail']], firstBreak='reading.idle')
        result = cli.feedback(self.db, self.root, frozen['id'])
        self.reader.assert_called_with('reading', first)
        self.assertEqual((result['outcome'], result['brierScore']), ('fail', 0.81))
        self.assertEqual(cli.feedback(self.db, self.root, frozen['id']), result)
        self.history(result['receiptSHA'], build='a', at=103, status='fail')
        self.clock.time.return_value = 120
        self.scope.update(build='c' * 32, builtAt=stamp(115))
        subsequent = cli.forecast(self.db, 'reading')
        self.assertEqual((subsequent['historicalRuns'], subsequent['feedbackCount']), (1, 1))
        self.assertEqual(subsequent['probability'], 0.25)
        for table in ('sc_examples', 'sc_training_runs', 'sc_models'):
            self.assertEqual(self.db.execute('select count(*) from ' + table).fetchone()[0], 0)

    def test_abstention_and_bad_evidence_remain_unscored(self):
        with self.assertRaises(ValueError):
            cli.forecast(self.db, 'reading', 'b' * 32)
        frozen = cli.forecast(self.db, 'reading')
        self.assertIsNone(frozen['probability'])
        self.folder()
        for field, wrong in [('build', 'b' * 32), ('scenario', 'f' * 64), ('binarySHA', '9' * 64)]:
            with self.subTest(field=field), patch.dict(self.scope, {field: wrong}), self.assertRaises(ValueError):
                cli.feedback(self.db, self.root, frozen['id'])
        for wrong in (dict(finished=stamp(100)), dict(finished=stamp(109)),
                      dict(checks=[['reading.idle', 'pass']]), dict(checks=[['eyra.model', 'pass']]),
                      dict(checks=[['reading.idle', 'blocked'], ['reading.idle', 'pass'], ['reading.anchor', 'pass']]),
                      dict(passed=False, checks=[['reading.idle', 'blocked']], firstBreak='reading.idle'),
                      dict(passed=False, checks=[['reading.idle', 'fail']])):
            with self.subTest(wrong=wrong), patch.dict(self.run, wrong), self.assertRaises(ValueError):
                cli.feedback(self.db, self.root, frozen['id'])
        self.assertIsNone(self.db.execute('select feedback from sc_replay_forecasts').fetchone()[0])
        result = cli.feedback(self.db, self.root, frozen['id'])
        self.assertEqual(result['outcome'], 'pass')
        self.assertIsNone(result['brierScore'])

    def test_cold_feedback_teaches_next_build_but_cannot_be_reused(self):
        cold = cli.forecast(self.db, 'reading')
        self.folder()
        proof = cli.feedback(self.db, self.root, cold['id'])
        self.assertIsNone(proof['brierScore'])
        self.clock.time.return_value = 120
        self.scope.update(build='c' * 32, builtAt=stamp(115))
        later = cli.forecast(self.db, 'reading')
        self.assertEqual((later['feedbackCount'], later['probability']), (1, 0.1))
        self.folder(121)
        self.clock.time.return_value = 130
        self.run.update(finished=stamp(125))
        with self.assertRaisesRegex(ValueError, '另一条预测'):
            cli.feedback(self.db, self.root, later['id'])
        self.assertEqual(self.db.execute('select count(receipt) from sc_replay_forecasts').fetchone()[0], 1)

    def test_interruption_and_blocked_do_not_train_or_hide_first_real_failure(self):
        self.history('1' * 64)
        frozen = cli.forecast(self.db, 'reading')
        (self.folder(101) / 'identity.json').unlink()
        self.folder(102)
        self.folder(103)
        self.folder(104)
        self.reader.side_effect = [
            dict(scope=self.scope, run=dict(self.run, passed=False, checks=[['reading.idle', 'blocked']],
                                            firstBreak='reading.idle')),
            dict(scope=self.scope, run=dict(self.run, passed=False, checks=[['reading.idle', 'fail']],
                                            firstBreak='reading.idle')),
            dict(scope=self.scope, run=self.run),
        ]
        result = cli.feedback(self.db, self.root, frozen['id'])
        self.assertEqual((result['outcome'], result['deferred'], result['startedAt']), ('fail', 2, 103))

    def test_replay_identity_maps_timeout_and_bad_json_to_value_error_and_rejects_linked_run(self):
        import subprocess
        # ForecastTests.setUp patches cli._replay_identity; call the unpatched original directly via __wrapped__ or patch.stopall.
        frozen = cli.forecast(self.db, self.scope['checks'][0].split('.')[0])
        self.folder(101)
        with patch.object(cli.catalog, 'unlinked', return_value=False):
            with self.assertRaisesRegex(ValueError, '回放目录无效'):
                cli.feedback(self.db, self.root, frozen['id'])
        patch.stopall()
        with patch.object(cli.subprocess, 'run', side_effect=subprocess.TimeoutExpired(['node'], 60)):
            with self.assertRaisesRegex(ValueError, '超时'):
                cli._replay_identity('reading')
        fake_res = type('R', (), {'returncode': 0, 'stdout': '{not-json'})()
        with patch.object(cli.subprocess, 'run', return_value=fake_res):
            with self.assertRaisesRegex(ValueError, '格式无效'):
                cli._replay_identity('reading')

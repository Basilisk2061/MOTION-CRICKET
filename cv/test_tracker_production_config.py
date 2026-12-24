"""Production launcher wiring without opening a webcam or network connection."""
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from tracker_launcher import Launcher, PUBLIC_GAME, PUBLIC_RELAY


class TrackerProductionConfigTests(unittest.TestCase):
    def test_current_production_defaults(self):
        self.assertEqual(PUBLIC_GAME, 'https://play.basilisk2061.workers.dev')
        self.assertEqual(PUBLIC_RELAY, 'wss://play.basilisk2061.workers.dev/relay')

    def test_launcher_passes_current_relay_and_same_session_to_cv(self):
        calls = []
        app = SimpleNamespace(stop=object(), calibrate=object(),
                              update_status=lambda text: None, latest_status='')
        with patch.dict(sys.modules, {'main': SimpleNamespace(main=lambda **kwargs: calls.append(kwargs))}):
            Launcher.run_tracker(app, 'TPJY8Y', 0)
        self.assertEqual(len(calls), 1)
        self.assertEqual(calls[0]['bridge'].relay_url, PUBLIC_RELAY)
        self.assertEqual(calls[0]['bridge'].session, 'TPJY8Y')
        self.assertIs(calls[0]['calibrate_event'], app.calibrate)
        self.assertEqual(calls[0]['camera_index'], 0)


if __name__ == '__main__':
    unittest.main()

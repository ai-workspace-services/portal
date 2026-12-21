import os
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[3]
SCRIPT = ROOT / 'scripts/github-actions/build-and-push-frontend-image.sh'


class ImageBuildEventTest(unittest.TestCase):
    def run_build(self, event):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            docker = directory / 'docker'
            docker.write_text('#!/bin/sh\nprintf "%s\\n" "$@" > "$DOCKER_TEST_ARGS"\n')
            docker.chmod(0o755)
            args_path = directory / 'args'
            env = dict(os.environ, PATH=f'{directory}:{os.environ["PATH"]}',
                       DOCKER_TEST_ARGS=str(args_path), GITHUB_EVENT_NAME=event,
                       IMAGE_REF='ghcr.io/example/console:sha-1234567',
                       IMAGE_LATEST_REF='ghcr.io/example/console:latest',
                       CANONICAL_DOMAIN='console.example.test', PUSH_LATEST='true')
            env.pop('WEBSITE_CONTENT_REPOSITORY', None)
            env.pop('REQUIRE_EXTERNAL_WEBSITE_CONTENT', None)
            subprocess.run(['bash', str(SCRIPT)], env=env, check=True, capture_output=True, text=True)
            return args_path.read_text().splitlines()

    def test_pull_request_build_loads_without_publishing(self):
        args = self.run_build('pull_request')
        self.assertIn('--load', args)
        self.assertNotIn('--push', args)
        self.assertNotIn('ghcr.io/example/console:latest', args)

    def test_release_event_keeps_push_and_latest_tag(self):
        args = self.run_build('push')
        self.assertIn('--push', args)
        self.assertNotIn('--load', args)
        self.assertIn('ghcr.io/example/console:latest', args)


if __name__ == '__main__':
    unittest.main()

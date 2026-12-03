#!/usr/bin/env python3
"""Write the build's source, content and image identities without credentials."""
import json
import os
from pathlib import Path
import re
import subprocess

sha = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
content_sha = Path(os.environ['CONTENT_RESOLVED_SHA_FILE']).read_text().strip()
metadata = json.loads(Path(os.environ['IMAGE_METADATA_FILE']).read_text())
digest = metadata.get('containerimage.digest', '')
image_ref = os.environ['IMAGE_REF']
repository = os.environ['GITHUB_REPOSITORY']
environment = os.environ['NEXT_PUBLIC_RUNTIME_ENVIRONMENT']
build_profile = os.environ.get('PORTAL_BUILD_PROFILE', 'generic')
if not all(re.fullmatch(r'[0-9a-f]{40}', value) for value in (sha, content_sha)):
    raise SystemExit('Invalid source or content commit identity')
if not re.fullmatch(r'sha256:[0-9a-f]{64}', digest):
    raise SystemExit('Missing image digest from build metadata')
image_repository = image_ref.rsplit(':', 1)[0]
if image_repository != 'ghcr.io/ai-workspace-services/console' or repository != 'ai-workspace-services/portal':
    raise SystemExit('Unexpected image or source repository')
if environment not in ('sit', 'uat', 'prod'):
    raise SystemExit('Invalid build environment')
if build_profile not in ('generic', 'xconnect'):
    raise SystemExit('Invalid Portal build profile')
image_tag = image_ref.rsplit(':', 1)[-1]
if (build_profile == 'xconnect') != image_tag.startswith('xconnect-'):
    raise SystemExit('Image tag does not match Portal build profile')
result = {'schema': 1, 'repository': repository, 'source_sha': sha,
          'website_content_sha': content_sha, 'environment': environment,
          'build_profile': build_profile, 'image_tag': image_tag,
          'image': image_repository + '@' + digest}
if os.environ.get('FEATURE_SIT') == 'true':
    hostname = os.environ.get('SIT_HOSTNAME', '')
    expected_sha = os.environ.get('SIT_CONTENT_SHA', '')
    content_url = os.environ.get('WEBSITE_CONTENT_REPOSITORY', '')
    match = re.fullmatch(r'https://github\.com/([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+?)(?:\.git)?', content_url)
    if (environment != 'sit' or expected_sha != content_sha or
            hostname != os.environ.get('CANONICAL_DOMAIN') or
            match is None or
            not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*-sit\.onwalk\.net', hostname)):
        raise SystemExit('Feature SIT build inputs do not match provenance')
    result.update(candidate_hostname=hostname, build_mode='feature-sit', website_content_repository=match.group(1))
Path(os.environ['BUILD_PROVENANCE_FILE']).write_text(json.dumps(result, sort_keys=True) + '\n')

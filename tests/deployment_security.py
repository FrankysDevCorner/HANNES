"""Offline checks for the exact Bash steps in itchio-deployment.yml (Linux)."""
import hashlib
import pathlib
import re
import subprocess
import tempfile
import textwrap
import unittest
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
WORKFLOW = (ROOT / '.github/workflows/itchio-deployment.yml').read_text()
UPLOAD = WORKFLOW.split('\n  upload:\n', 1)[1]
INSTALL, PUSH = UPLOAD.split('      - name: Upload verified distribution',1)
INSTALL_SH, PUSH_SH = [textwrap.dedent(part.split('        run: |\n',1)[1]) for part in (INSTALL,PUSH)]
VERSION = re.search(r"BUTLER_VERSION: '([0-9.]+)'", INSTALL)[1]
PIN = re.search(r"BUTLER_SHA256: '([a-f0-9]{64})'", INSTALL)[1]

class DeploymentSecurity(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix='hannes test ')
        self.addCleanup(temp.cleanup)
        self.root = pathlib.Path(temp.name)
        self.output = self.root / 'out'
        self.trace = self.root / 'calls'
        self.trace.touch()
        self.archive = self.root / 'fixture.zip'
        with zipfile.ZipFile(self.archive,'w') as z:
            z.writestr('linux-amd64/butler', '''#!/bin/bash
set -eu
if [[ "$1" == version ]]; then
  [[ -z "${BUTLER_API_KEY+x}" ]]
  echo version >> "$TRACE"
  echo "v$ACTUAL, built for offline tests"
elif [[ "$1" == push ]]; then
  [[ "$BUTLER_API_KEY" == dummy ]]
  echo "$*" >> "$TRACE"
else
  exit 1
fi
''')
            for name in ['7z.so','libc7zip.so']:
                z.writestr('linux-amd64/'+name,b'fixture')
        self.stub('curl','''echo download >> "$TRACE"
[[ "$*" == *"https://github.com/itchio/butler/releases/download/v$BUTLER_VERSION/butler-linux-amd64.zip"* ]]
cp "$FIXTURE" butler.zip
''')
        self.stub('unzip','''echo unzip >> "$TRACE"
exec /usr/bin/unzip "$@"
''')
        self.env = dict(PATH=f'{self.root}:/usr/bin:/bin', TRACE=str(self.trace), FIXTURE=str(self.archive),
                        RUNNER_TEMP=str(self.root), GITHUB_OUTPUT=str(self.output), BUTLER_VERSION=VERSION,
                        BUTLER_SHA256=self.digest(), ACTUAL=VERSION)

    def stub(self, name, body):
        path=self.root/name
        path.write_text('#!/bin/bash\nset -eu\n'+body)
        path.chmod(0o700)

    def digest(self):
        return hashlib.sha256(self.archive.read_bytes()).hexdigest()

    def shell(self, step, **env):
        return subprocess.run(['bash','-c',step],cwd=self.root,env={**self.env,**env},
                              capture_output=True,text=True,timeout=10)

    def blocked(self, calls):
        result=self.shell(INSTALL_SH)
        self.assertNotEqual(result.returncode,0)
        self.assertFalse(self.output.exists())
        self.assertEqual(self.trace.read_text().splitlines(),calls)

    def test_pins_and_upload_gate(self):
        self.assertEqual(VERSION,'15.32.0')
        self.assertEqual(PIN,'5db7b053fc9b578b86ffaf3520a12b952eb95c9225171cc5720dfbc9fe4574b3')
        self.assertNotIn('LATEST',UPLOAD)
        self.assertNotIn('BUTLER_API_KEY',INSTALL)
        self.assertIn('if: ${{ inputs.upload_to_itch == true }}',INSTALL)
        self.assertIn('needs: package',INSTALL)
        self.assertIn('BUTLER_CLI: ${{ steps.butler.outputs.cli }}',PUSH)
        self.assertRegex(WORKFLOW,r'upload_to_itch:\s+description: [^\n]+\s+required: true\s+default: false')
        self.assertNotIn('continue-on-error',UPLOAD)

    def test_changed_byte(self):
        data=bytearray(self.archive.read_bytes())
        data[64]^=1
        self.archive.write_bytes(data)
        self.blocked(['download'])

    def test_missing_hash(self):
        del self.env['BUTLER_SHA256']
        self.blocked([])

    def test_invalid_hash(self):
        self.env['BUTLER_SHA256']='not-a-digest'
        self.blocked([])

    def test_failed_download(self):
        self.stub('curl','echo download >> "$TRACE"; exit 22')
        self.blocked(['download'])

    def test_invalid_zip_with_matching_hash(self):
        self.archive.write_bytes(b'bad archive')
        self.env['BUTLER_SHA256']=self.digest()
        self.blocked(['download','unzip'])

    def test_version_mismatch(self):
        self.env['ACTUAL']=VERSION+'0'
        self.blocked(['download','unzip','version'])

    def test_gated_local_push(self):
        result=self.shell(INSTALL_SH)
        self.assertEqual(result.returncode,0,result.stderr)
        cli=self.output.read_text().strip().removeprefix('cli=')
        self.assertTrue(pathlib.Path(cli).is_relative_to(self.root))
        env=dict(BUTLER_CLI=cli,RELEASE_TAG='v1.5.2')
        self.assertNotEqual(self.shell(PUSH_SH,**env).returncode,0)
        self.assertEqual(self.shell(PUSH_SH,**env,BUTLER_API_KEY='dummy').returncode,0)
        self.assertEqual(self.trace.read_text().splitlines(),['download','unzip','version',
                         'push dist/HANNES-HTML5.zip frankysdevcorner/hannes:html5 --userversion v1.5.2'])

if __name__=='__main__':
    unittest.main()

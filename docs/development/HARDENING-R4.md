# Private review · Butler deployment security R4

R4 changes only the developer package. The application, project format, existing user ZIP and release labels remain at the R3 review state. No publication or changes to remote services.

## D1 · Pinned Linux x86-64 tool

The optional upload job in .github/workflows/itchio-deployment.yml downloads Butler 15.32.0 from the official GitHub release. The version and complete ZIP checksum are fixed in the reviewed workflow. The job accepts only HTTPS, including redirects. It checks the SHA-256 before extraction, extracts only the three required entries in a new runner temporary directory, then checks the exact version token. Only a successful step exports the path to the executable. The API key remains scoped to the subsequent upload step. The workflow retains its explicit manual upload switch, default false.

- [Release](https://github.com/itchio/butler/releases/tag/v15.32.0)
- [Release metadata](https://api.github.com/repos/itchio/butler/releases/tags/v15.32.0)
- [Pinned asset](https://github.com/itchio/butler/releases/download/v15.32.0/butler-linux-amd64.zip)
- [Version-specific broth package](https://broth.itch.zone/butler/linux-amd64/15.32.0/archive/default)

GitHub asset 614453267, 10,599,491 bytes. The local SHA-256 matched the GitHub API digest. The version-specific itch.io archive uses a different ZIP layout. The application and both shared libraries from the two distribution channels were compared directly and matched byte for byte. These are two channels of the same upstream publisher. No separate publisher signature was verified. The GitHub release is not marked immutable. Replacing the archive with different bytes will block the job.

| File | SHA-256 |
| --- | --- |
| GitHub ZIP | 5db7b053fc9b578b86ffaf3520a12b952eb95c9225171cc5720dfbc9fe4574b3 |
| broth ZIP | 2335971394ef6596f95ded0833e85ee28755e13761716ef4c91d6b11f69162f5 |
| butler | 85ee65c71b59412a83d83bf332faab62c2c38f0ed569c9b13dadadf9823c7129 |
| 7z.so | 065a965d84b5ad753298062e5a5b1f44eab61974060208032a9c806c7ba1b41a |
| libc7zip.so | e440d665638cb5294a2c3edbbbbe191ecbd4cf26f361b57abc6de5026c10d892 |

## Local deployment validation

- Ran the real workflow installation block with a temporary home and no itch.io credentials. A first run without the required local proxy stopped at name resolution. The retry with the environment proxy passed download, SHA-256, selective extraction and version validation. Butler reported v15.32.0, ref 336f95416289de8fd17589000d48de5526c1a8f2. Only the version command ran on the real binary.
- Both workflows passed actionlint 1.7.7. The local HTML5 staging block passed with 983 entries including directories and 748 files. ZIP integrity passed.
- Eight local deployment tests passed. They cover pin and gate checks, one modified byte, missing and malformed hashes, download failure, invalid ZIP, mismatched version and a simulated upload with missing and dummy credentials. No actual push was executed.
- GitHub Actions, hosted rendering, authentication, live upload and downstream service behavior remain unverified. The test suite is available locally. No new remote workflow triggers were introduced.

## Future updates

Review a specific official release and its platform asset. Compare its digest with release metadata and check the unpacked files against a second trusted distribution channel before execution. Update both constants and the test expectations together. Recheck the archive layout, version output and all negative cases. Do not fetch a replacement pin automatically after a mismatch. A missing release asset or digest mismatch must stop deployment. Review changes to the workflow and tests together, since the pin does not protect against modification of the workflow itself.

## Regression results

Local Linux, Node 24.24.0, Python Playwright and headless Chromium 158.0.8127.0. All 145 tests passed. The application code is identical to R3.

| Test suite | Passed |
| --- | ---: |
| Engine and naming | 97/97 |
| Browser smoke | 17/17 |
| Migration | 2/2 |
| Script approval and graph dispatch | 12/12 |
| Isolation and timeout policy | 9/9 |
| Deployment checks | 8/8 |

The unchanged HANNES-Hardening-R3-User.zip has SHA-256 c3e7e980dc0d2547a741ad04f88a5dde66e8b776bd4823768dc771b62bda29dd.

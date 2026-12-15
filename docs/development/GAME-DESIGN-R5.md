# Game Design R5 | Local review

This work builds on the Connected Tools R4 snapshot. Version 1.5.3 and build 42.1.0.37 identify the baseline. R5 is an unpublished working build. Save experimental projects under separate filenames. The public 1.5.3 build cannot evaluate River Path and does not interpret the Degrees setting.

## Try it in Academy

Open **River Bends and Gentle Ground** under Terrain Workshops. Use **Insert nodes** in a blank graph for each example.

- **River Bend** — Select River Path, choose Edit river in 3D View, then drag a bend. In an expanded view there is more room for insertion handles. The first point is the source. Add the next point downstream, use + to insert, and choose Done to inspect the result. The selection list in Properties identifies the source and mouth. Enter coordinates there for exact placement.
- **Gentle Ground** — Select Slope Mask. In 3D View choose **Material → Channel: Albedo**. White shows the selected interval, blue the remaining ground. The terrain itself comes from the original hills. Increase Height span from 40 to 80 m while keeping the horizontal size at 100 × 100 m. Fewer cells meet the 15° limit. Undo restores the previous mask.

## Scope and limits

**Slope Mask.** Relative remains the default. Older format 3 nodes can omit all seven new fields. Degrees uses the arctangent of the gradient magnitude. Width and length span the first through last grid samples. Height span is the physical separation of normalized heights 0 and 1. Interior differences use two sample intervals, boundary differences one. Supply the intended engine dimensions explicitly. Camera, material, and display-height controls do not set them. Reverse the angle interval for its complement. Sampling, quantization and extra detail can change the selected fraction at different resolutions. A slope mask alone cannot verify navigation, clearance or collisions.

**River Path.** The node uses the existing path handles, tile index and curve subdivision. A straight longitudinal grade follows cumulative length in sample-grid space. The bed cuts only. A two-pass fit first limits the requested drop by available height above zero, then sets the highest source that respects the sampled depth. A low valley can deepen upstream cuts or reduce the effective drop to zero. The requested drop is expressed in normalized height units. The bank transition uses a smooth cubic blend. The mask describes the footprint including the banks, even where ground is already below the bed.

Keep bends separated. Nearest-segment selection, crossings, subpixel widths, pre-existing depressions and the finite sampling grid can cause local discontinuities. The measured downhill result below applies to the example centreline. There is no flow simulation, water mesh, erosion or routing guarantee.

**Compatibility.** The existing format 3 boundary, sandbox and release metadata remain in place. No new dependencies. The developer tree retains the seven historical format 2 showcase sources from R4. These are excluded from the user and web packages and still rejected by the loader.

## Reproduce

From the developer root with Node 22, Python and the project's Chromium test environment, run the following commands. QuickJS verification requires npm access or a populated cache.

```sh
python -B tests/quality_gate.py engine
python -B tests/quality_gate.py deployment
python -B tests/quality_gate.py browser
python -B tests/quality_gate.py smoke
python -B tests/distribution_test.py
node docs/development/performance/game-design-r5.mjs
```

The benchmark uses the two included recipes. It measures the individual node call in Node.js after one warm-up, then reports the median of five runs. It checks repeatability, input preservation, cut-only behavior and mask bounds. The river check samples the raster bilinearly at intervals no greater than one cell along each flattened segment. Shared endpoints are counted on each segment. It flags rises above 0.0000001 and a total drop error above 0.001.

| Grid | River Path | Slope Mask in degrees | Selected area | Centreline samples | Rises | Observed drop |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 256² | 9.1 ms | 16.6 ms | 30.426% | 673 | 0 | 0.24992 |
| 512² | 25.6 ms | 58.3 ms | 30.523% | 1,161 | 0 | 0.24992 |
| 1024² | 58.1 ms | 237.7 ms | 30.563% | 2,144 | 0 | 0.24997 |

These are local observations with Node 22.16.0 while other tests were running. They exclude graph scheduling, worker transfer, rendering and export. The sample requests a drop of 0.25.

## Additional comparisons

The 77 existing template structures passed validation and matched R4 after accounting for the new default slope fields. The two R4 study projects loaded and reproduced their output arrays. Selected straight and smooth road configurations and relative slope masks matched R4 at 256², 512² and 1024². These comparisons used the separate R4 source tree. No hosted CI or public deployment was triggered.

## Local verification on 15 December 2026

| Gate | Passed |
| --- | ---: |
| Engine, naming, pad and path | 125 / 125 |
| Deployment | 8 / 8 |
| Chromium isolation, permission and migration tests | 23 / 23 |
| Full Chromium editor smoke suite | 31 / 31 |
| Total | 187 / 187 |

The final smoke suite took 344.3 seconds. Coverage includes repeated group instances, 3D handles, drag cancellation, undo and redo, worker execution, recovery, snapshots, PNG16, RAW16 and GLB. QuickJS rebuilt byte-for-byte from its locked dependencies. The separate distribution check passed. The two new Chromium scenarios also passed on each extracted package, outside the counts above. The local user package has 808 files. The compact web package has 773 files and 886 entries including folders.

While developing the tests, a template count assertion still expected three entries. It now checks five. A version assertion was corrected to read the serialized document. An exploratory check expected all insertion handles in a small viewport. The existing overlay suppresses crowded handles. The expanded view displayed all seven points and six insertion handles. Other browsers, the native Windows launcher and public hosts were not tested in this round.

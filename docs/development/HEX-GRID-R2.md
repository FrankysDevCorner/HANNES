# Hex Grid R2 · script example maintenance

The regular native Hex Grid Generator and both showcase templates are unchanged from R1.
The existing **Hexagonal Cells** Script Node example (example-14) now uses the squared-distance comparison of the two staggered centres, followed by one square root, rather than evaluating two hypot calls per pixel. The new source is mathematically equivalent; a regression test compares its Float32 output against the previous source using the actual QuickJS worker entrypoint.

Measured in the execution environment, using the shipped isolated QuickJS runtime: 1024², 1491 ms → 1052 ms; 2048², 5943 ms → 4421 ms. The two measured rasters were sample-identical. These are local timings, not browser guarantees; cold startup, host hardware and script resolution can still cause timeouts. Use a smaller script resolution or the native Hex Grid Generator for large maps. The timeout policy, isolation and resource budgets have not been relaxed. Existing saved scripts are not silently changed: choose Hexagonal Cells again or replace the source manually.

No GitHub or itch.io release has been changed. Browser-based practical acceptance remains pending.

# HANNES 1.9.0 — UX Polish R3 Escape correction (private review)

This revision is based on the private UX Polish R3 Developer package. It
incorporates the independent reviewer's `HANNES-R3-Esc-Korrektur.patch`:

- Graph context menus and their submenus paint above the nonmodal Handbook
  (z-index 11500 and 11501). Escape follows the actual visual order.
- Protected native dialogs explicitly handle Escape keydown in addition to
  the browser's cancel event. Repeating keys do not request dismissal;
  composing keys are not intercepted. Existing dirty-draft and busy
  guards remain in effect.

## Additional integration safeguard

A real Chromium test of the unmodified reviewer patch passed the overlap
and Escape ordering assertions, but failed when opening the Library using
the keyboard: the graph context menu remained visible above the Library.
The graph context menu is now registered as transient and dismissed without
restoring focus when a registered blocking window or protected native
dialog opens. Opening a graph context menu while a blocking window is open
is guarded. The Handbook and Academy retain their nonmodal behavior.

The new context-menu test uses a real right-click, verifies the painted
order at an overlapping point with hit testing, checks successive Escape
presses, and opens Library by keyboard. The new native-dialog test sends
an explicit keydown without a browser-generated cancel event, checks
composition/repeat handling, verifies the single discard confirmation
and restores focus when cancelling, then checks real Escape and discard.

No new features, engine changes, dependency changes, format changes,
version bump, GitHub release or itch.io deployment are included.

## Verification

### Rapid repeat after cancelling a discard confirmation

In the first combined Chromium run, the existing Asset Editor draft test
timed out waiting for a second discard confirmation; its isolated rerun
passed. Investigation found that an explicit Cancel closed the confirmation
visually, but its result was only resolved on the queued native close event.
An immediate keydown on the original draft could therefore be ignored while
the previous confirmation was still pending.

A targeted browser test now reproduces that ordering by cancelling,
allowing promise microtasks to run, and sending the next Escape before the
queued close event. It failed before the additional correction. Explicit
Cancel, Submit and native Cancel actions now close and settle the shared
form synchronously, with the native close event retained as an idempotent
fallback. This keeps the prior draft guard intact while removing the race.

### Test results

- Final source: 7/7 selected Chromium smoke tests passed in one run:
  appearance/Wizard, focused Studio drafts, group naming/creation, modal
  focus/project guard, native asset drafts, native Escape fallback including
  the rapid Cancel/Escape ordering, and overlapping Handbook/Studio order.
- Before the shared form confirmation race correction, the new context-menu
  ordering test, learning windows and existing nonmodal Escape/focus tests
  passed. They do not invoke the shared form affected by that correction.
- Exact inventory: 64 browser smoke test names.
- Distribution test passed against the final source for both user and itch
  packages, including staged asset comparison and relocated graph execution.
- Modified JavaScript syntax checked.

Full smoke, engine, deployment and isolation gates have not been rerun on
this private revision. Firefox is unavailable in this environment; browser
verification was limited to Chromium. No release or publication.

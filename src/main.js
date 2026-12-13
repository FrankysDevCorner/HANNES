import { migrateSettings } from "./shared/storage-migration.js";
import { initializeWindowResize } from "./shared/window-resize.js";
import { applyUiScale, readUiScale } from "./shared/ui-scale.js";
migrateSettings();
applyUiScale(readUiScale(), false);
import { initializeWelcome } from './startup/welcome.js';

// The editor is intentionally not initialized until the user enters it.
initializeWelcome(async startupStep => {
  await startupStep(1, "Loading workspace panels");
  const [{mountEditorFragments}, {mountWorkspacePanels}] = await Promise.all([
    import('./editor/app/editor-fragments.js'), import('./editor/app/panels/workspace-panels.js'),
  ]);
  const workspaceReady = mountWorkspacePanels();
  const [panels] = await Promise.all([workspaceReady, mountEditorFragments(workspaceReady)]);
  // Load editor modules after the workspace is mounted.
  const { startEditor } = await import('./start-editor.js');
  await startEditor(panels, startupStep);
  initializeWindowResize();
});

import { openAssetStore, prepareTexture } from "./asset-store.js";
import { makeThumbnail } from "./asset-visual.js";
import { showTextureGenerator } from "./texture-generator-dialog.js";
import { editPbr } from "./dialogs/pbr-asset-dialog.js";

export function bindAssetIntake() {
  const textureButton = document.getElementById("assets-add-textures");
  const pbrButton = document.getElementById("assets-add-pbr");
  const generate = document.getElementById("assets-add-generate");
  const files = document.getElementById("assets-add-files");
  const status = document.getElementById("assets-add-status");
  const libraryActions = document.getElementById("assets-library-actions");
  const setStatus = text => {
    status.textContent = text;
    status.hidden = libraryActions.hidden || !text;
  };
  if (!textureButton || !pbrButton || !generate) return;
  textureButton.onclick = () => files.click();
  files.onchange = async () => {
    const selected = Array.from(files.files || []);
    files.value = "";
    if (!selected.length) return;
    textureButton.disabled = true;
    setStatus("Importing textures…");
    let db, added = 0, duplicates = 0;
    const errors = [];
    try {
      db = await openAssetStore();
      for (const file of selected) {
        try {
          const asset = await prepareTexture(file);
          try { asset.thumbnail = await makeThumbnail(asset.blob); } catch { }
          if (await db.add(asset)) added++;
          else duplicates++;
        } catch (error) {
          errors.push(`${file.name}: ${error.message}`);
        }
      }
      setStatus(`${added} textures added${duplicates ? ` · ${duplicates} duplicates skipped` : ""}${errors.length ? ` · ${errors.length} failed: ${errors.join("; ")}` : ""}.`);
    } catch (error) {
      setStatus(`Import failed: ${error.message}`);
    } finally {
      db?.close();
      textureButton.disabled = false;
      if (added) document.dispatchEvent(new CustomEvent("hannes-assets-changed", { detail: { kind: "texture", imported: true } }));
    }
  };
  pbrButton.onclick = async () => {
    setStatus("");
    pbrButton.disabled = true;
    let db;
    try {
      db = await openAssetStore();
      const record = await editPbr(db);
      if (record) document.dispatchEvent(new CustomEvent("hannes-assets-changed", { detail: { kind: "pbr" } }));
    } catch (error) {
      setStatus(error.message);
    } finally {
      db?.close();
      pbrButton.disabled = false;
    }
  };
  generate.onclick = () => {
    setStatus("");
    showTextureGenerator();
  };
}

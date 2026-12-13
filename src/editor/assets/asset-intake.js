import { addWindowClose } from '../shared/dialogs/window-close.js';
import { openAssetStore, prepareTexture } from "./asset-store.js";
import { makeThumbnail } from "./asset-visual.js";
import { editPbr } from "./dialogs/pbr-asset-dialog.js";
const el = (tag, text) => { const n = document.createElement(tag); if (text)
    n.textContent = text; return n; };
export function bindAssetIntake() {
    const launch = document.getElementById("assets-add-open");
    if (!launch)
        return;
    launch.onclick = () => {
        const dialog = el("dialog");
        dialog.className = "asset-detail asset-intake";
        dialog.setAttribute("aria-label", "Add assets");
        const title = el("h2", "Add Assets");
        const intro = el("p", "Import image files as textures, or assemble a PBR Set from textures in the Library.");
        const textureButton = el("button", "Import Textures");
        textureButton.type = "button";
        const pbrButton = el("button", "Assemble PBR Set");
        pbrButton.type = "button";
        const status = el("p", "Choose PNG, JPEG, or WebP files.");
        status.setAttribute("role", "status");
        const files = el("input");
        files.type = "file";
        files.multiple = true;
        files.accept = "image/png,image/jpeg,image/webp";
        files.hidden = true;
        const close = el("button", "Close");
        close.type = "button";
        close.onclick = () => dialog.close();
        textureButton.onclick = () => files.click();
        files.onchange = async () => { const selected = Array.from(files.files || []); files.value = ""; if (!selected.length)
            return; textureButton.disabled = true; let db, added = 0, duplicates = 0; const errors = []; try {
            db = await openAssetStore();
            for (const file of selected) {
                try {
                    const asset = await prepareTexture(file);
                    try {
                        asset.thumbnail = await makeThumbnail(asset.blob);
                    }
                    catch { }
                    if (await db.add(asset))
                        added++;
                    else
                        duplicates++;
                }
                catch (error) {
                    errors.push(`${file.name}: ${error.message}`);
                }
            }
            status.textContent = `${added} textures added${duplicates ? ` · ${duplicates} duplicates skipped` : ""}${errors.length ? ` · ${errors.length} failed: ${errors.join("; ")}` : ""}.`;
        }
        catch (error) {
            status.textContent = `Import failed: ${error.message}`;
        }
        finally {
            db?.close();
            textureButton.disabled = false;
        } };
        pbrButton.onclick = async () => { let db; try {
            db = await openAssetStore();
            dialog.close();
            const record = await editPbr(db);
            if (record)
                document.dispatchEvent(new CustomEvent("hannes-assets-changed", { detail: { kind: "pbr" } }));
        }
        catch (error) {
            status.textContent = error.message;
        }
        finally {
            db?.close();
        } };
        const actions = el("footer");
        actions.className = "hannes-dialog-actions";
        actions.append(close);
        dialog.append(title, intro, textureButton, files, pbrButton, status, actions);
        addWindowClose(title, close);
        document.body.append(dialog);
        dialog.addEventListener("close", () => dialog.remove(), { once: true });
        dialog.showModal();
    };
}

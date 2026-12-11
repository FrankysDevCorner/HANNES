import { openMaterialAssets } from "../../library/dialogs/library-dialog.js";
import { resolveAsset } from "../../assets/asset-resolver.js";
export function assetBrowse(anchor, commit) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = "Browse Assets";
    b.onclick = () => openMaterialAssets({ initialKind: 'texture', includePbr: false, includePresets: false, commit: async (record, active) => { const data = await resolveAsset(record, "data-url"); if (!active() || !anchor.isConnected)
            throw Error("Material target changed."); commit(data, record); } });
    return b;
}

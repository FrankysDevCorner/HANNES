/** Sculpt Layer painter in the Properties panel. */
import { expandGroups } from "../../../engine/groups/groups.js";
import { editorState } from "../../app/state.js";
import { evaluate } from "../../evaluation/evaluate.js";
import { setMessage } from "../../graph/model.js";
import { commitGroupEdit } from "../../groups/boundary.js";
import { captureHistory, commitHistory } from "../../project/history-controller.js";
export function renderSculptPainter(node, pane) {
    const isField = node.type === "field-painter";
    const isMask = node.type === "mask-painter" || (isField && !["height", "scalar"].includes(node.parameters.fieldMode ?? "mask"));
    const title = document.createElement("p");
    title.textContent = isField ? (isMask ? "Paint grayscale values (black = 0, white = 1). Mask and material-weight are control fields, not terrain heights. Strokes saved in project." : "Paint height/scalar field · strokes saved in project") : isMask ? "Paint mask · strokes are saved with the project" : "Paint on this layer · strokes are saved with the project";
    title.style.cssText = "font-size:var(--tf-font-small);color:#a8b9c7;margin:8px 0";
    pane.append(title);
    const controls = document.createElement("div");
    controls.className = "property-editor-grid";
    const mode = document.createElement("select");
    for (const name of (isMask ? ["paint", "erase", "smooth"] : ["raise", "lower", "flatten", "smooth"])) {
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name[0].toUpperCase() + name.slice(1);
        mode.append(option);
    }
    mode.title = "Brush mode";
    controls.append(mode);
    const radius = document.createElement("input");
    radius.type = "number";
    radius.min = "0.005";
    radius.max = "0.5";
    radius.step = "0.005";
    radius.value = "0.055";
    radius.title = "Radius (fraction of terrain width)";
    controls.append(radius);
    const strength = document.createElement("input");
    strength.type = "number";
    strength.min = "0.001";
    strength.max = "1";
    strength.step = "0.005";
    strength.value = isMask ? "0.5" : "0.045";
    strength.title = "Strength per stamp";
    controls.append(strength);
    const hint = document.createElement("span");
    hint.textContent = "Radius / Strength";
    hint.style.cssText = "font-size:var(--tf-font-small);color:#a8b9c7;align-self:center";
    controls.append(hint);
    pane.append(controls);
    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = 240;
    canvas.className = "property-editor-surface property-editor-square";
    pane.append(canvas);
    const ctx = canvas.getContext("2d");
    function paint() {
        ctx.clearRect(0, 0, 240, 240);
        ctx.fillStyle = "#17212b";
        ctx.fillRect(0, 0, 240, 240);
        ctx.strokeStyle = "#293e4c";
        ctx.lineWidth = 1;
        for (let i = 0; i <= 8; i++) {
            ctx.beginPath();
            ctx.moveTo(i * 30, 0);
            ctx.lineTo(i * 30, 240);
            ctx.moveTo(0, i * 30);
            ctx.lineTo(240, i * 30);
            ctx.stroke();
        }
        for (const st of node.parameters.strokes ?? []) {
            if (isField && !(isMask
                ? ["paint", "erase", "smooth"].includes(st.mode ?? "paint")
                : ["raise", "lower", "flatten", "smooth"].includes(st.mode ?? "raise")))
                continue;
            const r = st.radius * 240;
            const g = ctx.createRadialGradient(st.x * 240, st.y * 240, 0, st.x * 240, st.y * 240, r);
            const color = isMask ? (st.mode === "erase" ? "239,137,114" : st.mode === "smooth" ? "153,180,220" : "245,245,245") :
                st.mode === "lower"
                    ? "239,137,114"
                    : st.mode === "smooth"
                        ? "153,180,220"
                        : st.mode === "flatten"
                            ? "235,192,105"
                            : "105,211,157";
            g.addColorStop(0, `rgba(${color},0.5)`);
            g.addColorStop(1, `rgba(${color},0)`);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(st.x * 240, st.y * 240, r, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    paint();
    const row = document.createElement("div");
    row.className = "property-editor-actions";
    function mutate(change) {
        const before = captureHistory();
        if (editorState.activeGroupId) {
            const ok = commitGroupEdit(change);
            if (ok === false)
                return false;
        }
        else {
            change();
            commitHistory(before);
        }
        paint();
        evaluate();
        return true;
    }
    for (const [label, action] of [
        [
            "Undo stroke",
            () => {
                if ((node.parameters.strokes ?? []).length)
                    mutate(() => node.parameters.strokes.pop());
            },
        ],
        [
            "Clear layer",
            () => {
                if ((node.parameters.strokes ?? []).length)
                    mutate(() => {
                        node.parameters.strokes = [];
                    });
            },
        ],
    ]) {
        const button = document.createElement("button");
        button.textContent = label;
        button.style.flex = "1";
        button.addEventListener("click", action);
        row.append(button);
    }
    pane.append(row);
    let drawing = false, previous = null, before = null, added = 0;
    function point(event) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
            y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
        };
    }
    function stamp(p) {
        const r = Math.max(0.005, Math.min(0.5, Number(radius.value) || 0.055));
        const power = Math.max(0.001, Math.min(1, Number(strength.value) || 0.045));
        const st = { x: p.x, y: p.y, radius: r, strength: power, mode: mode.value };
        (node.parameters.strokes ??= []).push(st);
        added++;
    }
    canvas.addEventListener("pointerdown", (event) => {
        if (event.button !== 0)
            return;
        event.stopPropagation();
        event.preventDefault();
        drawing = true;
        previous = point(event);
        before = captureHistory();
        added = 0;
        canvas.setPointerCapture(event.pointerId);
        stamp(previous);
        paint();
    });
    canvas.addEventListener("pointermove", (event) => {
        if (!drawing)
            return;
        event.stopPropagation();
        const next = point(event), spacing = Math.max(0.003, (Number(radius.value) || 0.055) * 0.35);
        const dist = Math.hypot(next.x - previous.x, next.y - previous.y);
        const steps = Math.min(200, Math.floor(dist / spacing));
        for (let i = 1; i <= steps; i++)
            stamp({
                x: previous.x + ((next.x - previous.x) * i) / steps,
                y: previous.y + ((next.y - previous.y) * i) / steps,
            });
        if (steps)
            previous = next;
        paint();
    });
    function finish() {
        if (!drawing)
            return;
        drawing = false;
        if (!added)
            return;
        if (editorState.activeGroupId) {
            try {
                expandGroups(editorState.graph, editorState.groups);
            }
            catch (error) {
                setMessage(error.message, true);
            }
        }
        commitHistory(before);
        evaluate();
    }
    canvas.addEventListener("pointerup", finish);
    canvas.addEventListener("pointercancel", finish);
}

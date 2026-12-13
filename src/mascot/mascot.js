import { readSetting } from "../shared/storage-migration.js";
import { updatesEnabled } from "../shared/update-check.js";
import { clientToLayout, uiScale } from "../shared/ui-scale.js";
import { bindMascotPosition, intersects } from "./ui/positioning.js";
import { bindSuggestions } from "./ui/suggestions.js";
import { createMascotView } from "./ui/mascot-view.js";
import { walkingEnabled, walkingPlan, WALK_KEY } from './walking.js';
import { personality } from './personality.js';
import { hannesVoice } from './voice.js';
/** Optional, isolated HANNES companion. No graph mutations or external dependencies. */
import { diagnosticPort, approachNode, facingTarget, pointerFacing, localGazeX } from './body-language.js';
import { openLibrary } from '../editor/library/dialogs/library-dialog.js';
import { editorState, defs } from '../editor/app/state.js';
import { defAt, nodeAt, isBoundaryId } from '../editor/graph/model.js';
import { MASCOT_KEY as KEY, mascotEnabled } from './preferences.js';
const HELP_MODE_KEY = 'hannes-node-help-mode-v1';
const WORKSPACE_VISIBLE_KEY = 'hannes-mascot-workspace-visible-v1';
const tips = [
    'A small graph is easier to debug than a heroic one.',
    'A node can be useful even if it looks completely innocent.',
    'Try changing one parameter at a time. The terrain will survive.',
    'Save your graph before trying something spectacular. Just saying.'
];
export function initializeMascot() {
    if (document.getElementById('hannes-mascot'))
        return;
    const root = createMascotView();
    const walkingToggle = document.getElementById('hannes-walking-enabled');
    if (walkingToggle) {
        walkingToggle.checked = walkingEnabled();
        walkingToggle.addEventListener('change', () => { try {
            localStorage.setItem(WALK_KEY, String(walkingToggle.checked));
        }
        catch { } cancelTravel(); });
    }
    const wantsWalking = () => walkingToggle?.checked ?? walkingEnabled();
    document.body.append(root);
    const panel = root.querySelector('.hannes-panel');
    const character = root.querySelector('.hannes-character');
    const reopen = root.querySelector('.hannes-reopen');
    const message = root.querySelector('.hannes-message');
    const commentBubble = document.createElement('div');
    commentBubble.className = 'hannes-comment';
    commentBubble.hidden = true;
    commentBubble.setAttribute('role', 'status');
    root.append(commentBubble);
    const updateBubble = document.createElement('section');
    updateBubble.className = 'hannes-update';
    updateBubble.hidden = true;
    updateBubble.setAttribute('aria-label', 'HANNES update available');
    const updateText = document.createElement('p');
    updateText.setAttribute('role', 'status');
    const later = document.createElement('button');
    later.type = 'button';
    later.textContent = 'Later';
    const view = document.createElement('a');
    view.textContent = 'View Release';
    view.target = '_blank';
    view.rel = 'noopener noreferrer';
    updateBubble.append(updateText, later, view);
    root.append(updateBubble);
    let pendingUpdate = null;
    function syncUpdate() { updateBubble.hidden = !pendingUpdate || !visible || !updatesEnabled(); }
    function dismissUpdate() { pendingUpdate = null; syncUpdate(); document.dispatchEvent(new Event("hannes:update-dismissed")); }
    document.addEventListener("hannes:update-dismissed", () => { pendingUpdate = null; syncUpdate(); });
    later.addEventListener('click', dismissUpdate);
    view.addEventListener('click', dismissUpdate);
    document.addEventListener('hannes:update-available', event => {
        pendingUpdate = event.detail;
        updateText.textContent = `Good news! HANNES ${pendingUpdate.version} is available.`;
        view.href = pendingUpdate.url;
        syncUpdate();
    });
    document.addEventListener('hannes:update-preference-changed', syncUpdate);
    let commentTimer = 0;
    function clearComment() { clearTimeout(commentTimer); if (!commentBubble.hidden) {
        commentBubble.hidden = true;
        hannesVoice.stop();
    } }
    function comment(action) {
        if (!updateBubble.hidden || document.querySelector('.parameter-help-mascot') || !visible || document.hidden || isDragging() || sleeping || !alarm.hidden || !panel.hidden || !helpBubble.hidden || hannesVoice.speaking)
            return;
        const text = personality.comment(action);
        if (!text)
            return;
        clearComment();
        commentBubble.textContent = text;
        commentBubble.hidden = false;
        say(text);
        commentTimer = setTimeout(() => { commentBubble.hidden = true; }, 10000);
    }
    document.addEventListener('hannes-personality-changed', clearComment);
    const helpBubble = root.querySelector('.hannes-help-bubble');
    let enabledPreference = mascotEnabled();
    let workspaceVisible = true;
    try {
        workspaceVisible = readSetting(localStorage, WORKSPACE_VISIBLE_KEY) !== 'false';
    }
    catch { /* storage unavailable */ }
    // Local-only A/B preference; no project schema changes.
    let helpMode = 'manual';
    try {
        helpMode = readSetting(localStorage, HELP_MODE_KEY) === 'auto' ? 'auto' : 'manual';
    }
    catch { }
    document.addEventListener('hannes-node-help-mode-changed', event => {
        helpMode = event.detail?.mode === 'auto' ? 'auto' : 'manual';
        if (helpMode === 'auto' && visible && editorState.selected)
            explainSelected(true);
        else
            helpBubble.hidden = true;
    });
    document.addEventListener('hannes:parameter-help-opened', () => { clearComment(); showPanel(false); helpBubble.hidden = true; });
    function explainSelected(automatic = false) {
        clearComment();
        const node = editorState.selected ? nodeAt(editorState.selected) : null;
        const def = node || (editorState.activeGroupId && editorState.selected && isBoundaryId(editorState.selected)) ? defAt(editorState.selected) : null;
        const group = node?.type === 'group' ? editorState.groups.find(g => g.id === node.groupId) : null;
        const label = node?.title || group?.name || def?.label || def?.name || node?.type;
        const description = group?.description || def?.description || (group ? 'Reusable node group. Open it to inspect its internal nodes.' : 'This node is part of your terrain graph. Its parameters are in Properties.');
        const summary = def ? `${label || 'Node'}: ${description}` : 'Select a node first.';
        if (!automatic)
            showPanel(false);
        message.textContent = summary;
        helpBubble.textContent = summary;
        if (node && defs.has(node.type))
            helpBubble.append(readMore);
        helpBubble.hidden = !visible || !panel.hidden || (automatic && !def);
        say(summary, 1800);
    }
    // Read more is a separate action: automatic help remains compact.
    const readMore = document.createElement('button');
    readMore.type = 'button';
    readMore.className = 'hannes-read-more';
    readMore.textContent = 'Read more';
    readMore.addEventListener('click', () => { document.dispatchEvent(new CustomEvent('hannes:open-node-handbook')); helpBubble.hidden = true; });
    helpBubble.addEventListener('click', e => { if (e.target === readMore)
        e.stopPropagation(); });
    document.addEventListener('hannes:node-selection-changed', () => {
        if (helpMode === 'auto' && visible && alarm.hidden)
            explainSelected(true);
    });
    let visible = enabledPreference;
    const workspaceToggle = document.getElementById('toggle-hannes');
    function syncVisibility() {
        visible = enabledPreference && workspaceVisible;
        syncUpdate();
        character.hidden = !visible;
        document.dispatchEvent(new Event("hannes:mascot-presentation-changed"));
        if (!visible) {
            clearComment();
            hannesVoice.stop();
            showPanel(false);
            helpBubble.hidden = true;
            restoreFromMenu();
            dismissAlarm();
            hand.hidden = true;
            root.getAnimations?.().forEach(animation => animation.cancel());
            character.classList.remove("hannes-error-alarm");
        }
        reopen.hidden = true;
        if (workspaceToggle) {
            workspaceToggle.hidden = !enabledPreference;
            workspaceToggle.setAttribute('aria-pressed', String(workspaceVisible));
        }
    }
    function showPanel(open) {
        panel.hidden = !open;
        if (open) {
            clearComment();
            helpBubble.hidden = true;
        }
        character.setAttribute('aria-expanded', String(open));
        if (!open) {
            root.querySelector('.hannes-suggestions').hidden = true;
            root.querySelector('.hannes-suggestions').replaceChildren();
            root.querySelector('.hannes-message').textContent = 'On duty. Quietly, for once.';
        }
    }
    function setEnabled(value) {
        enabledPreference = value;
        try {
            localStorage.setItem(KEY, String(value));
        }
        catch { /* storage unavailable */ }
        syncVisibility();
        document.dispatchEvent(new CustomEvent('hannes-mascot-visibility-changed', { detail: { enabled: value } }));
    }
    if (workspaceToggle)
        workspaceToggle.addEventListener('click', () => {
            workspaceVisible = !workspaceVisible;
            try {
                localStorage.setItem(WORKSPACE_VISIBLE_KEY, String(workspaceVisible));
            }
            catch { }
            syncVisibility();
        });
    document.addEventListener('hannes:reset-workspace', () => {
        workspaceVisible = true;
        try {
            localStorage.setItem(WORKSPACE_VISIBLE_KEY, 'true');
        }
        catch { }
        syncVisibility();
    });
    const { activeObstacles, restoreFromMenu, isDragging } = bindMascotPosition(root, character, panel, {
        isVisible: () => visible,
        isAlarmFlying: () => Boolean(alarmFlight),
        dismissAlarm,
        onDragComplete: () => react('drag'),
        setSleeping,
        showPanel,
    });
    document.addEventListener('hannes-mascot-set-enabled', event => setEnabled(Boolean(event.detail?.enabled)));
    // Capture outside clicks even when graph controls stop event propagation.
    document.addEventListener('pointerdown', event => {
        if (!panel.hidden && !root.contains(event.target))
            showPanel(false);
        if (!helpBubble.contains(event.target))
            helpBubble.hidden = true;
    }, true);
    root.querySelector('.hannes-close').addEventListener('click', () => showPanel(false));
    reopen.addEventListener('click', () => { setEnabled(true); });
    const handbookAction = document.createElement('button');
    handbookAction.type = 'button';
    handbookAction.textContent = '▤ Node Handbook';
    handbookAction.addEventListener('click', () => { showPanel(false); document.dispatchEvent(new CustomEvent('hannes:open-node-handbook')); });
    root.querySelector('.hannes-actions').append(handbookAction);
    root.querySelector('[data-action="library"]').addEventListener('click', () => { showPanel(false); openLibrary(); });
    root.querySelector('[data-action="tip"]').addEventListener('click', () => { message.textContent = tips[Math.floor(Math.random() * tips.length)]; say(message.textContent); });
    root.querySelector('[data-action="explain"]').addEventListener('click', () => explainSelected());
    bindSuggestions(root, message, { isVisible: () => visible, showPanel });
    const pupils = root.querySelector('.hannes-pupils');
    const lids = root.querySelector('.hannes-eyelids');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    // Look towards the pointer without intercepting editor input.
    let pointer = null;
    let pointerSeen = performance.now();
    const SLEEP_AFTER_MS = 45000;
    let sleeping = false;
    let yawned = false;
    let animationFrame = 0;
    const canAnimate = () => visible && !document.hidden && !reduceMotion.matches && !sleeping;
    function startAnimation() {
        if (canAnimate() && !animationFrame)
            animationFrame = requestAnimationFrame(tick);
    }
    function stopAnimation() {
        if (animationFrame)
            cancelAnimationFrame(animationFrame);
        animationFrame = 0;
    }
    function updateAnimationState() {
        if (!visible || document.hidden || reduceMotion.matches) {
            stopAnimation();
            stopTalking();
            if (!visible || document.hidden)
                hannesVoice.stop();
        }
        else {
            startAnimation();
        }
    }
    function setSleeping(value) {
        if (sleeping === value)
            return;
        sleeping = value;
        character.classList.toggle('hannes-sleeping', value);
        if (value) {
            clearComment();
            look(0, 0);
            stopTalking();
            hannesVoice.stop();
        }
        else
            blink();
        updateAnimationState();
    }
    document.addEventListener('pointermove', event => {
        if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
            pointer = { x: event.clientX, y: event.clientY };
            pointerSeen = performance.now();
            yawned = false;
            const wasSleeping = sleeping;
            setSleeping(false);
            if (wasSleeping)
                react('wake');
            startAnimation();
        }
    }, { passive: true });
    let lastSelection = editorState.selected;
    let lastBlink = 0;
    let nextLook = performance.now() + 1300;
    let gazeReset = 0;
    let mouthTimer = 0;
    let nextMurmur = performance.now() + 10000;
    function stopTalking() { clearTimeout(mouthTimer); character.classList.remove('hannes-talking'); }
    function say(text, duration = 1100) {
        if (!visible || document.hidden)
            return;
        if (!hannesVoice.speak(text, { start: () => { stopTalking(); if (!reduceMotion.matches)
                character.classList.add("hannes-talking"); }, end: stopTalking }))
            talk(duration);
    }
    function talk(duration = 1100) {
        if (hannesVoice.speaking)
            return;
        if (!visible || document.hidden || reduceMotion.matches || sleeping)
            return;
        stopTalking();
        character.classList.add('hannes-talking');
        mouthTimer = setTimeout(stopTalking, duration);
    }
    function look(x, y) { if (pupils)
        pupils.style.transform = `translate(${x}px, ${y}px)`; }
    function blink() {
        if (!lids || reduceMotion.matches)
            return;
        lids.classList.remove('hannes-blink');
        void lids.getBoundingClientRect();
        lids.classList.add('hannes-blink');
    }
    // Lightweight idle loop; never changes graph state and pauses when hidden.
    function tick(now) {
        animationFrame = 0;
        if (!canAnimate())
            return;
        // Mouse inactivity means rest; moving the mouse wakes Hannes without a click.
        setSleeping(!travelling && alarm.hidden && now - pointerSeen >= SLEEP_AFTER_MS && panel.hidden && !isDragging());
        if (!alarm.hidden || travelling) {
            startAnimation();
            return;
        }
        if (now >= nextMurmur && panel.hidden && !isDragging()) {
            if (personality.settings.enabled && personality.settings.frequency !== "quiet")
                talk(700);
            nextMurmur = now + 12000 + Math.random() * 18000;
        }
        if (sleeping)
            return;
        if (now - pointerSeen > SLEEP_AFTER_MS - 2000 && !yawned && panel.hidden && !isDragging()) {
            yawned = true;
            react('yawn');
            comment('idle');
        }
        const selected = editorState.selected;
        if (selected !== lastSelection) {
            lastSelection = selected;
            if (selected) {
                look(-2.5, -1);
                gazeReset = now + 1150;
            }
        }
        if (panel.hidden && pointer && now - pointerSeen < 9000 && !isDragging()) {
            const r = character.getBoundingClientRect();
            const facing = pointerFacing(r, pointer.x, character.dataset.facing || 'right');
            if (character.dataset.facing !== facing)
                character.dataset.facing = facing;
            const dx = pointer.x - (r.left + r.width * .5);
            const dy = pointer.y - (r.top + r.height * .49);
            const distance = Math.hypot(dx, dy);
            if (distance > 12)
                look(localGazeX(3 * dx / distance, facing), 2.2 * dy / distance);
            gazeReset = 0;
            nextLook = now + 1800;
        }
        else if (gazeReset && now >= gazeReset) {
            gazeReset = 0;
            look(0, 0);
            nextLook = now + 1700;
        }
        if (!gazeReset && now >= nextLook) {
            const poses = [[0, 0], [-2.5, 0], [2.5, 0], [0, -2], [-1.5, 1.5]];
            const pose = poses[Math.floor(Math.random() * poses.length)];
            look(...pose);
            nextLook = now + 2000 + Math.random() * 3500;
        }
        if (now - lastBlink > 3500 + Math.random() * 2500) {
            blink();
            lastBlink = now;
        }
        startAnimation();
    }
    // v30.1: event-driven personality. No graph writes and no background polling.
    // Integrations can dispatch hannes:mascot-action with detail.action:
    // "export", "save", "group", "calculate", "error".
    const reactions = Object.freeze({
        export: ['hannes-dance', 'Export complete. Nice work!'],
        save: ['hannes-nod', 'Project saved. Safely tucked away.'],
        complete: ['hannes-celebrate', 'Terrain ready!'],
        recovered: ['hannes-relief', 'All clear!'],
        waiting: ['hannes-impatient', 'Still working'],
        wake: ['hannes-startled', 'Oh! Back to work.'],
        yawn: ['hannes-yawn', 'Time for a little rest.'],
        node: ['hannes-curious', 'What does this one do?'],
        group: ['hannes-curious', 'A new tool in the toolbox!'],
        calculate: ['hannes-thinking', 'Crunching terrain'],
        error: ['hannes-confused', 'Hmm. Let us check that connection.'],
        hello: ['hannes-wave', 'Hey! I am keeping an eye on things.'],
        drag: ['hannes-drag-dizzy', 'Whoa! Where did you put me?']
    });
    let reactionTimeout = 0;
    let lastReaction = 0;
    let lastCalculationReaction = -Infinity;
    const reactionClasses = Object.values(reactions).map(item => item[0]);
    let alarmTimer = 0;
    let alarmFlight = null;
    let travelling = false, travelOffset = { x: 0, y: 0 };
    function cancelTravel() {
        alarmFlight?.cancel();
        alarmFlight = null;
        travelling = false;
        travelOffset = { x: 0, y: 0 };
        character.classList.remove('hannes-walking', 'hannes-running');
    }
    function travelTo(x, y, returning = false) {
        const from = alarmFlight ? root.getBoundingClientRect() : null;
        alarmFlight?.cancel();
        const home = root.getBoundingClientRect();
        const start = from ? { x: from.left - home.left, y: from.top - home.top } : { x: 0, y: 0 };
        const plan = walkingPlan(x - start.x, y - start.y, returning);
        const walking = wantsWalking();
        if (reduceMotion.matches || !root.animate) {
            cancelTravel();
            return;
        }
        travelling = true;
        travelOffset = { x, y };
        character.dataset.facing = plan.facing;
        character.classList.toggle('hannes-walking', walking);
        character.classList.toggle('hannes-running', walking && !returning);
        const animation = root.animate([{ transform: `translate(${clientToLayout(start.x)}px,${clientToLayout(start.y)}px)` }, { transform: `translate(${clientToLayout(x)}px,${clientToLayout(y)}px)` }], { duration: walking ? plan.duration : 750, easing: walking ? 'linear' : 'ease-in-out', fill: 'forwards' });
        alarmFlight = animation;
        animation.onfinish = () => { if (alarmFlight !== animation)
            return; travelling = false; character.classList.remove('hannes-walking', 'hannes-running'); if (returning)
            cancelTravel(); };
    }
    const alarm = document.createElement("div");
    alarm.className = "hannes-alarm";
    alarm.hidden = true;
    alarm.setAttribute("role", "alert");
    root.append(alarm);
    const hand = document.createElement('div');
    hand.className = 'hannes-hand';
    hand.hidden = true;
    hand.setAttribute('aria-hidden', 'true');
    root.append(hand);
    const glove = '<svg viewBox="0 0 64 48"><path d="M5 19H32V10Q32 4 38 5Q43 5 43 11V19H55Q61 19 61 24Q61 29 55 29H42V34Q42 42 34 42H18L5 34Z" fill="#fff5df" stroke="#263747" stroke-width="2.5" stroke-linejoin="round"/><path d="M5 19V34H13V19Z" fill="#49a9df" stroke="#263747" stroke-width="2"/></svg>';
    let handFrame = 0, handTimer = 0, alarmTarget = null;
    function dismissAlarm(returnHome = true) {
        hannesVoice.stop();
        clearTimeout(alarmTimer);
        if (returnHome && visible && !document.hidden && wantsWalking() && alarmFlight && (travelOffset.x || travelOffset.y))
            travelTo(0, 0, true);
        else
            cancelTravel();
        cancelAnimationFrame(handFrame);
        clearTimeout(handTimer);
        alarm.hidden = true;
        hand.hidden = true;
        alarmTarget = null;
        character.classList.remove('hannes-error-alarm');
        if (!travelling)
            character.removeAttribute('data-facing');
        stopTalking();
        look(0, 0);
    }
    function trackHand() {
        if (alarm.hidden || !visible) {
            hand.hidden = true;
            return;
        }
        if (travelling) {
            hand.hidden = true;
            handFrame = requestAnimationFrame(trackHand);
            return;
        }
        const target = [...document.querySelectorAll('#nodes-layer [data-id]')].find(el => el.dataset.id === alarmTarget?.nodeId);
        const stage = document.getElementById('graph-stage')?.getBoundingClientRect();
        const port = target && alarmTarget.portId && [...target.querySelectorAll(`[data-side="${alarmTarget.side}"][data-port]`)].find(el => el.dataset.port === `${alarmTarget.nodeId}:${alarmTarget.portId}`);
        const r = (port || target)?.getBoundingClientRect();
        if (r && stage && intersects(r, stage) && !activeObstacles().length) {
            if (hand.dataset.pose !== 'point') {
                hand.innerHTML = glove;
                hand.dataset.pose = 'point';
            }
            const c = character.getBoundingClientRect();
            character.dataset.facing = facingTarget(c, r);
            look(2.5, 0);
            const x = r.left + r.width / 2, y = r.top + r.height / 2;
            const dx = x - (c.left + c.width / 2), dy = y - (c.top + c.height / 2);
            const angle = Math.atan2(dy, dx);
            const base = root.getBoundingClientRect();
            hand.style.left = `${clientToLayout(x - base.left) - Math.cos(angle) * 32 - 32}px`;
            hand.style.top = `${clientToLayout(y - base.top) - Math.sin(angle) * 32 - 24}px`;
            hand.style.transform = `rotate(${angle}rad)`;
            hand.hidden = false;
        }
        else if (!target && !activeObstacles().length) {
            character.removeAttribute('data-facing');
            if (hand.dataset.pose !== 'shrug') {
                hand.dataset.pose = 'shrug';
                hand.innerHTML = '<svg viewBox="0 0 64 48"><path d="M3 25l8 3 4-9 6 2-3 13-9 3zM61 25l-8 3-4-9-6 2 3 13 9 3z" fill="#fff5df" stroke="#263747" stroke-width="2"/></svg>';
            }
            hand.style.left = '12px';
            hand.style.top = '55px';
            hand.style.transform = 'none';
            hand.hidden = false;
        }
        else
            hand.hidden = true;
        handFrame = requestAnimationFrame(trackHand);
    }
    function scheduleAlarmDismiss() { clearTimeout(alarmTimer); alarmTimer = setTimeout(dismissAlarm, 12000); }
    alarm.addEventListener('pointerenter', () => clearTimeout(alarmTimer));
    alarm.addEventListener('pointerleave', () => { if (!alarm.hidden)
        scheduleAlarmDismiss(); });
    function alertError(detail) {
        if (!visible || document.hidden || isDragging())
            return;
        clearComment();
        dismissAlarm(false);
        setSleeping(false);
        character.classList.remove(...reactionClasses);
        alarm.textContent = `! ${detail.message || "Evaluation failed"}`;
        alarm.hidden = false;
        character.classList.add("hannes-error-alarm");
        const target = [...document.querySelectorAll("#nodes-layer [data-id]")].find(el => el.dataset.id === detail.nodeId);
        const stage = document.getElementById("graph-stage")?.getBoundingClientRect();
        // Resolve only explicit input/output diagnostics.
        const { side, portId } = diagnosticPort(detail.message);
        alarmTarget = { nodeId: detail.nodeId, side, portId };
        say(detail.message || "Evaluation failed", 3200);
        hand.innerHTML = glove;
        hand.dataset.pose = 'point';
        hand.classList.remove('hannes-thumb');
        if (target && stage && !activeObstacles().length) {
            const r = target.getBoundingClientRect(), c = character.getBoundingClientRect();
            if (intersects(r, stage)) {
                const destination = approachNode(r, stage, c, side);
                const x = destination.x - c.left;
                const y = destination.y - c.top;
                if (!reduceMotion.matches && wantsWalking())
                    travelTo(x, y);
            }
            else
                alarm.textContent += " · Node outside current view";
        }
        alarm.style.top = 'auto';
        alarm.style.bottom = '100%';
        if (target && target.getBoundingClientRect().top < (alarm.offsetHeight + 12) * uiScale()) {
            alarm.style.top = '100%';
            alarm.style.bottom = 'auto';
        }
        trackHand();
        scheduleAlarmDismiss();
    }
    function showThumb() {
        if (!visible || document.hidden)
            return;
        hand.innerHTML = '<svg viewBox="0 0 64 48"><path d="M10 20H21L29 7Q34 1 38 7L36 18H51Q58 18 57 25L53 38Q52 43 45 43H21L10 38Z" fill="#fff5df" stroke="#263747" stroke-width="2.5"/><path d="M5 20H18V43H5Z" fill="#49a9df" stroke="#263747" stroke-width="2"/></svg>';
        hand.classList.add('hannes-thumb');
        hand.style.left = '-24px';
        hand.style.top = '36px';
        hand.style.transform = 'none';
        hand.hidden = false;
        handTimer = setTimeout(() => { hand.hidden = true; }, 2200);
    }
    function react(action) {
        if (!visible || document.hidden || reduceMotion.matches || isDragging() || !alarm.hidden)
            return;
        const reaction = reactions[action];
        if (!reaction)
            return;
        const now = performance.now();
        if (action === 'calculate' && now - lastCalculationReaction < 12000)
            return;
        if (!['hello', 'drag', 'wake', 'recovered'].includes(action) && now - lastReaction < 900)
            return;
        if (action === 'calculate')
            lastCalculationReaction = now;
        lastReaction = now;
        setSleeping(false);
        character.classList.remove(...reactionClasses);
        void character.offsetWidth;
        character.classList.add(reaction[0]);
        clearTimeout(reactionTimeout);
        reactionTimeout = window.setTimeout(() => character.classList.remove(...reactionClasses), 1150);
        if (!panel.hidden) {
            message.textContent = reaction[1];
            say(reaction[1]);
        }
        else if (personality.settings.enabled && personality.settings.frequency !== "quiet")
            talk();
        if (action === 'hello') {
            look(0, -1);
            blink();
        }
        if (action === 'drag') {
            look(2.5, -1.5);
            blink();
        }
    }
    let waitingTimer = 0, calculationStart = 0, hadError = false;
    document.addEventListener('hannes:mascot-action', event => {
        const action = event.detail?.action;
        if (action === 'error') {
            clearTimeout(waitingTimer);
            alertError(event.detail);
            return;
        }
        if (action === 'calculate') {
            if (!calculationStart) {
                calculationStart = performance.now();
                clearTimeout(waitingTimer);
                waitingTimer = setTimeout(() => { react('waiting'); comment('waiting'); }, 3500);
            }
        }
        if (action === 'complete' || action === 'failed') {
            clearTimeout(waitingTimer);
            const elapsed = performance.now() - calculationStart;
            calculationStart = 0;
            if (action === 'failed') {
                hadError = true;
                return;
            }
            if (hadError) {
                hadError = false;
                dismissAlarm();
                react('recovered');
                showThumb();
                comment('recovered');
            }
            else if (elapsed > 1200) {
                react('complete');
                comment('complete');
            }
            return;
        }
        react(action);
        comment(action);
    });
    character.addEventListener('dblclick', () => {
        const choices = ['export', 'save', 'wake', 'recovered', 'hello'];
        lastReaction = -Infinity;
        react(choices[Math.floor(Math.random() * choices.length)]);
    });
    character.addEventListener('click', () => { look(0, 0); blink(); react('hello'); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) {
        clearComment();
        dismissAlarm(false);
    } updateAnimationState(); });
    reduceMotion.addEventListener('change', () => { if (reduceMotion.matches)
        dismissAlarm(false); updateAnimationState(); });
    document.addEventListener('hannes-mascot-visibility-changed', () => { updateAnimationState(); if (!visible)
        dismissAlarm(); });
    setEnabled(visible);
    // A click wakes Hannes via the existing click handler and resumes the loop.
    updateAnimationState();
}

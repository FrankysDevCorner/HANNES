import { addWindowClose } from './window-close.js';
// Shared in-app form, using the browser's modal focus management, not prompt().
export function libraryDialog(title, fields = [], action = 'Save', message = '') {
    return new Promise(resolve => {
        const dialog = document.createElement('dialog');
        dialog.className = 'hannes-library-dialog hannes-template-dialog library-form-dialog';
        const header = document.createElement('header');
        header.textContent = title;
        dialog.setAttribute('aria-label', title);
        const form = document.createElement('form');
        form.className = 'hannes-template-form';
        if (message) {
            const p = document.createElement('p');
            p.textContent = message;
            form.append(p);
        }
        const controls = {};
        for (const field of fields) {
            const label = document.createElement('label');
            label.textContent = field.label;
            const input = document.createElement(field.options ? 'select' : field.multiline ? 'textarea' : 'input');
            if (field.options)
                for (const option of field.options)
                    input.add(new Option(option.label, option.value));
            input.value = field.value ?? '';
            input.required = !!field.required;
            input.maxLength = field.maxLength ?? 500;
            label.append(input);
            form.append(label);
            controls[field.key] = input;
            if (field.options?.some(option => option.preview)) {
                const preview = document.createElement('figure');
                preview.style.cssText = 'margin:0;display:grid;place-items:center;gap:8px;';
                const image = document.createElement('img');
                image.style.cssText = 'width:100%;max-width:256px;aspect-ratio:1;object-fit:contain;border-radius:6px;';
                const caption = document.createElement('figcaption');
                caption.style.cssText = 'font-size:12px;text-align:center;';
                image.onerror = () => { image.hidden = true; caption.textContent = 'Preview unavailable.'; };
                preview.append(image, caption);
                form.append(preview);
                const update = () => {
                    const option = field.options.find(item => item.value === input.value);
                    image.hidden = !option?.preview;
                    if (option?.preview) {
                        image.alt = `Preview of ${option.label}`;
                        image.src = option.preview;
                    }
                    else
                        image.removeAttribute('src');
                    caption.textContent = option?.preview ? 'Template preview' : 'Start with an empty node graph.';
                };
                input.addEventListener('change', update);
                update();
            }
        }
        const actions = document.createElement('div');
        actions.className = 'hannes-template-actions';
        const cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.textContent = 'Cancel';
        if (!fields.length && action !== "OK") cancel.autofocus = true;
        cancel.onclick = () => close();
        addWindowClose(header, cancel);
        const save = document.createElement('button');
        save.type = 'submit';
        save.textContent = action;
        if (!fields.length && action === "OK") save.autofocus = true;
        save.className = /^(delete|remove|discard|reset|replace|restore|replace source)$/i.test(action) ? 'hannes-action-danger' : 'hannes-action-primary';
        if (!(fields.length === 0 && action === "OK")) actions.append(cancel);
        actions.append(save);
        form.append(actions);
        dialog.append(header, form);
        let result = null, settled = false;
        const settle = () => {
            if (settled) return;
            settled = true;
            dialog.remove();
            resolve(result);
        };
        // Explicit actions have completed as soon as the modal closes. Do
        // not wait for the queued native close event: the next Escape may
        // reach the underlying draft before that event clears its guard.
        const close = () => { dialog.close(); settle(); };
        form.onsubmit = e => { e.preventDefault(); result = Object.fromEntries(Object.entries(controls).map(([k, v]) => [k, v.value.trim()])); close(); };
        dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
        dialog.addEventListener('close', settle, { once: true });
        dialog.addEventListener('keydown', e => e.stopPropagation());
        document.body.append(dialog);
        try { dialog.showModal(); } catch (error) { dialog.remove(); throw error; }
    });
}
export async function libraryConfirm(title, message, action = 'Confirm') { return (await libraryDialog(title, [], action, message)) !== null; }

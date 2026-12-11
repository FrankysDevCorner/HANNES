import { lessons, escapeText } from './academy-content.js';
const paths = [
    { title: 'Getting Started', description: 'Find your feet and create your first terrain.', image: 'emerald-valley', match: l => l.section === 'Getting Started' },
    { title: 'Create & Explore', description: 'Shape landscapes and discover new creative techniques.', image: 'painted-canyon', match: l => l.section === 'Terrain Workshops' && l.level !== 'Advanced' },
    { title: 'Behind the Algorithms', description: 'Explore the ideas that make procedural terrain possible.', image: 'river-mouth', match: l => l.section === 'Behind the Algorithms' },
    { title: 'Advanced Techniques', description: 'Build worlds, reusable nodes and surface maps.', image: 'terraced-kingdom', match: l => l.section === 'Terrain Workshops' && l.level === 'Advanced' }
];
export function renderHome(current, completed = new Set()) {
    return `<section class="academy-hero"><div class="academy-hero-copy"><p class="academy-eyebrow">HANNES ACADEMY</p><h2>Every landscape starts with curiosity.</h2><p>Discover how terrain comes to life. Explore new techniques, understand the algorithms, and turn your ideas into landscapes.</p><button type="button" data-open-lesson="${current}">Continue exploring →</button></div></section>
    <h3 class="academy-path-heading">Find your next adventure.</h3>
    <div class="academy-paths">${paths.map(path => `<details class="academy-path"><summary><img src="./assets/startup-showcase/${path.image}.webp" alt="" loading="lazy"><div><h4>${path.title}</h4><p>${path.description}</p><span>Explore lessons ↓</span></div></summary><div class="academy-path-lessons">${lessons.map((lesson, index) => path.match(lesson) ? `<button type="button" data-open-lesson="${index}"><span class="academy-lesson-title">${completed.has(lesson.id) ? '<span class="academy-completed-mark" aria-label="Completed">✓ </span>' : ''}${escapeText(lesson.title)}${lesson.fieldNote ? '<small class="academy-note-label">Field note</small>' : ''}</span><span aria-hidden="true">→</span></button>` : '').join('')}</div></details>`).join('')}</div>
    <p class="academy-home-signoff">Create. Learn. Explore.</p>`;
}

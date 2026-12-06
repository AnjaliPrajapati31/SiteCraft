import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { ComponentStyle, ComponentStyles, Snapshot } from '@/types/sitecraft';

type Target = { id: string; label: string; surface?: boolean };
function targetsFor(site: Snapshot): Target[] {
    const items: Target[] = [
        { id: 'brand', label: 'Business name' }, { id: 'nav', label: 'Navigation' },
    ];
    for (const section of site.sections) {
        const id = section.section_type;
        const title = id[0].toUpperCase() + id.slice(1);
        const add = (part: string, label: string, surface = false) =>
            items.push({ id: id + (part ? '_' + part : ''), label: title + ' / ' + label, surface });
        add('label', 'Small label');
        add('heading', 'Heading');
        add('body', 'Description');
        if (id === 'hero') { add('button', 'Button'); add('image', 'Image frame', true); }
        if (id === 'products' || id === 'contact') {
            for (const fact of site.facts.filter(f => section.content_json.fact_ids.includes(f.id))) {
                add((id === 'products' ? 'card_' : 'entry_') + fact.id, fact.value.slice(0, 64));
            }
        }
        if (id === 'gallery') {
            for (const image of site.images.filter(i => section.content_json.image_ids.includes(i.id))) {
                add('photo_' + image.id, image.original_name, true);
            }
        }
    }
    return [...items, { id: 'footer', label: 'Footer' }];
}

export default function ComponentAppearance({ site, value, onChange, activeSection }: {
    activeSection: string; site: Snapshot; value: ComponentStyles; onChange: (next: ComponentStyles) => void;
}) {
    const sections = ['header', ...site.sections.map(s => s.section_type), 'footer'];
    const [sectionChoice, setSectionChoice] = useState(activeSection);
    const section = sections.includes(sectionChoice) ? sectionChoice : 'header';
    const targets = targetsFor(site).filter(t => section === 'header' ? ['brand','nav'].includes(t.id) : t.id === section || t.id.startsWith(section + '_'));
    const [selected, setSelected] = useState('hero_heading');
    const target = targets.find(t => t.id === selected) || targets[0];
    const current = value[target.id] || {};
    function change(patch: Partial<ComponentStyle>, key = target.id) {
        const next = { ...value, [key]: { ...value[key], ...patch } };
        if (key === section && patch.background) {
            // Earlier versions saved background picks directly on text nodes.
            const textKeys = section === 'header' ? ['brand', 'nav'] :
                ['heading', 'label', 'body'].map(part => section + '_' + part);
            for (const id of textKeys) {
                if (!next[id]?.background) continue;
                next[id] = { ...next[id] };
                delete next[id].background;
            }
        }
        onChange(next);
    }
    return <fieldset className="appearance-controls">
        <legend>Section colours</legend>
        <label>Section<select value={section} onChange={e => setSectionChoice(e.target.value)}>
            {sections.map(id => <option key={id} value={id}>{id[0].toUpperCase() + id.slice(1)}</option>)}
        </select></label>
        {(['background','color'] as const).map(key =>
            <label key={key}>{key === 'background' ? 'Entire section background' : 'Section text colour'}
                <span className="color-field"><input type="color" value={value[section]?.[key] || (key === 'color' ? '#191824' : '#ffffff')}
                    onChange={e => change({ [key]: e.target.value }, section)} />
                    <span>{value[section]?.[key] || 'Template default'}</span></span>
            </label>)}
        <Button type="button" variant="outline" disabled={!value[section]?.background && !value[section]?.color} onClick={() => {
            const next = { ...value, [section]: { ...value[section] } };
            delete next[section].color; delete next[section].background; onChange(next);
        }}>Reset section colours</Button>
        <h3>Individual component</h3>
        <label>Component<select value={target.id} onChange={e => setSelected(e.target.value)}>
            {targets.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select></label>
        {(target.surface ? ['background'] as const : /_button$|_card_|_entry_/.test(target.id) ? ['background', 'color'] as const : ['color'] as const).map(key =>
            <label key={key}>{key === 'color' ? 'Text colour' : 'Component fill colour'}
                <span className="color-field"><input type="color" value={current[key] || (key === 'color' ? '#191824' : '#ffffff')}
                    onChange={e => change({ [key]: e.target.value })} />
                    <span>{current[key] || 'Template default'}</span></span>
            </label>)}
        {!target.surface && <>
            <label>Text size (px)<input type="number" min="10" max="100" placeholder="Template default"
                key={target.id + ':' + (current.size === undefined)} defaultValue={current.size}
                onBlur={e => { const n = e.target.valueAsNumber;
                    if (!e.target.value) change({ size: undefined });
                    else if (Number.isInteger(n) && n >= 10 && n <= 100) change({ size: n });
                    else e.target.value = String(current.size || '');
                }} /></label>
            <label>Typeface<select value={current.font || ''} onChange={e => change({ font: (e.target.value || undefined) as ComponentStyle['font'] })}>
                <option value="">Template default</option><option value="sans">Sans serif</option><option value="serif">Serif</option><option value="mono">Monospace</option>
            </select></label>
            <label>Weight<select value={current.weight || ''} onChange={e => change({ weight: e.target.value || undefined })}>
                <option value="">Template default</option><option value="400">Regular</option><option value="500">Medium</option><option value="600">Semibold</option><option value="700">Bold</option><option value="800">Extra bold</option>
            </select></label>
            <label>Text style<select value={current.italic === undefined ? '' : String(current.italic)} onChange={e => change({ italic: e.target.value === '' ? undefined : e.target.value === 'true' })}>
                <option value="">Template default</option><option value="false">Upright</option><option value="true">Italic</option>
            </select></label>
        </>}
        <Button variant="outline" type="button" disabled={!value[target.id]} onClick={() => {
            const next = { ...value }; delete next[target.id]; onChange(next);
        }}>Reset this component</Button>
    </fieldset>;
}

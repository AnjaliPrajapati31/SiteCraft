import type { Snapshot } from '@/types/sitecraft';

const marks = [
    {
        match: /\b(baker(?:y|ies|s)?|baking|cakes?|cupcakes?|patisserie|pastries|confectionery)\b/i,
        drawing: '<path d="M6 23v-9h20v9M5 24h22M6 16q2 5 5 1 2 4 5 0 3 4 5 0 3 4 5-1M10 14v-3h12v3M16 11V8"/><path d="M16 5q-2 2 0 3 2-1 0-3Z"/>',
    },
    {
        match: /\b(restaurants?|caf[eé]s?|bistros?|kitchens?|catering|diners?|pizzerias?|eater(?:y|ies)|food)\b/i,
        drawing: '<path d="M8 6v7a4 4 0 0 0 8 0V6m-4 0v20m12 0V6q-5 4-5 12h5"/>',
    },
    {
        match: /\b(clinics?|clinical|medical|doctors?|healthcare|health|hospitals?|physiotherapy|physicians?|dental|dentists?)\b/i,
        drawing: '<path d="M7 7H5v5a6 6 0 0 0 12 0V7h-2m-4 11v2a6 6 0 0 0 12 0v-3"/><circle cx="23" cy="14" r="3"/><path d="M7 6v3m8-3v3"/>',
    },
    {
        match: /\b(salons?|barbers?(?:hops?)?|hair(?:cuts?|dressers?|styling)?|beauty|parlours?|parlors?|spas?)\b/i,
        drawing: '<circle cx="7.5" cy="21.5" r="2.5"/><circle cx="14.5" cy="24" r="2.5"/><path d="m9 20 8-11m-4 13L7 10m11 7 6-11 3 2-6 11m1-10 3 2m-4 0 3 2m-4 0 3 2"/>',
    },
];

export function businessLogo(site: Pick<Snapshot, 'name' | 'category' | 'facts' | 'accent'>): string {
    const evidence = site.facts.filter(f => ['description', 'service', 'product'].includes(f.fact_key)).map(f => f.value).join(' ');
    const mark = [site.category || '', site.name, evidence].map(text => marks.find(item => item.match.test(text))).find(Boolean);
    // Only letters and digits can enter the SVG text node.
    const initials = (site.name.match(/[\p{L}\p{N}]+/gu) || []).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase() || 'S';
    const background = /^#[a-f\d]{6}$/i.test(site.accent) ? site.accent : '#633db5';
    const channels = [1, 3, 5].map(i => parseInt(background.slice(i, i + 2), 16) / 255)
        .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const ink = (0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]) > 0.179 ? '#111111' : '#ffffff';
    const symbol = mark ? '<g fill="none" stroke="' + ink + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + mark.drawing + '</g>'
        : '<text x="16" y="21" text-anchor="middle" fill="' + ink + '" font-family="sans-serif" font-weight="700" font-size="15">' + initials + '</text>';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="' + background + '"/>' + symbol + '</svg>';
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

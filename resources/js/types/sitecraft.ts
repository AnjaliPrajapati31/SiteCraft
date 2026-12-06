export type Fact = {
    id: number;
    fact_key: string;
    value: string;
    status: 'pending' | 'confirmed' | 'rejected';
    source_id: number | null;
    evidence: string | null;
    confirmed_at: string | null;
};
export type Source = {
    id: number;
    type: string;
    title: string;
    url: string | null;
    status: string;
    extracted_text: string | null;
    visual_note?: string | null;
    error: string | null;
    retrieved_at: string | null;
};
export type Media = {
    id: number;
    source_id?: number;
    mime: string;
    original_name: string;
    visual_kind?: string | null;
    url: string | null;
};
export type Content = {
    heading: string;
    description: string;
    button_text: string;
    fact_ids: number[];
    image_ids: number[];
};
export type Section = {
    id?: number;
    section_type: string;
    content_json: Content;
    visible: boolean;
    sort_order: number;
};
export type ComponentStyle = {
    background?: string;
    color?: string;
    size?: number;
    font?: 'sans' | 'serif' | 'mono';
    weight?: string;
    italic?: boolean;
};
export type ComponentStyles = Record<string, ComponentStyle>;
export type Website = {
    id: number;
    slug: string;
    theme: string;
    accent: string;
    component_styles?: ComponentStyles;
    status: string;
    revision: number;
    reviewed_revision: number | null;
    generation_status: string;
    generation_error: string | null;
    sections: Section[];
    versions: { id: number; version_number: number; published_at: string }[];
};
export type Business = {
    id: number;
    name: string;
    city: string | null;
    category: string;
    updated_at: string;
    sources: Source[];
    facts: Fact[];
    files: Media[];
    website: Website;
};
export type Snapshot = {
    name: string;
    category?: string;
    theme: string;
    accent: string;
    component_styles?: ComponentStyles;
    sections: Section[];
    facts: Fact[];
    images: Media[];
    revision: number;
};
export type WorkspaceData = {
    businesses: Business[];
    integrations: { gemini: boolean; tavily: boolean };
};
export const sectionTypes = ['hero', 'about', 'products', 'gallery', 'contact'];
export const emptyContent = (type: string): Content => ({
    heading:
        (
            {
                hero: 'Welcome to our world.',
                about: 'Our story',
                products: 'Our collection',
                gallery: 'A closer look',
                contact: 'Let’s connect',
            } as Record<string, string>
        )[type] || type,
    description: '',
    button_text: type === 'hero' ? 'Explore our collection' : '',
    fact_ids: [],
    image_ids: [],
});
export function snapshotOf(
    b: Business,
    sections = b.website.sections,
): Snapshot {
    return {
        name:
            b.facts.find(
                (f) => f.fact_key === 'name' && f.status === 'confirmed',
            )?.value || b.name,
        category: b.category,
        theme: b.website.theme,
        accent: b.website.accent,
        component_styles: b.website.component_styles,
        sections,
        facts: b.facts.filter((f) => f.status === 'confirmed'),
        images: b.files.filter((f) => f.mime.startsWith('image/')),
        revision: b.website.revision,
    };
}

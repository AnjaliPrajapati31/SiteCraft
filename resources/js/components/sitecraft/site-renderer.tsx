import { businessLogo } from './business-logo';
import { type CSSProperties } from 'react';
import {
    Flower2,
    MapPin,
    Sparkles,
    Wheat,
    BriefcaseBusiness,
} from 'lucide-react';
import type { Snapshot, Section } from '@/types/sitecraft';

export function BrandArt({ theme = 'bakery' }: { theme?: string }) {
    if (['signal', 'fiesta', 'folio', 'botanic', 'jelly', 'relay', 'prism'].includes(theme)) {
        return (
            <div className={`brand-art art-${theme}`} aria-hidden="true">
                <div className="template-motif"><i /><i /><i /></div>
            </div>
        );
    }
    return (
        <div className={`brand-art art-${theme}`} aria-hidden="true">
            <div className="art-orbit" />
            <div className="art-disc">
                {theme === 'bakery' ? (
                    <Wheat />
                ) : theme === 'salon' ? (
                    <Flower2 />
                ) : (
                    <BriefcaseBusiness />
                )}
            </div>
            <span className="art-word">
                {theme === 'bakery'
                    ? 'fresh perspectives'
                    : theme === 'salon'
                      ? 'a moment for you'
                      : 'ideas into impact'}
            </span>
            <Sparkles className="art-spark" />
        </div>
    );
}
export default function SiteRenderer({
    snapshot,
    onSelect,
    selected,
    compact = false,
}: {
    snapshot: Snapshot;
    onSelect?: (type: string) => void;
    selected?: string;
    compact?: boolean;
}) {
    const { name, theme, accent, facts, images } = snapshot;
    const sections = snapshot.sections
        .filter((s) => s.visible)
        .sort((a, b) => a.sort_order - b.sort_order);
    const style = (key: string): CSSProperties | undefined => {
        const value = snapshot.component_styles?.[key];
        const section = ['nav', 'brand'].includes(key) ? 'header' : key.split('_')[0];
        const color = value?.color ?? snapshot.component_styles?.[section]?.color;
        if (!value && !color) return;
        return {
            background: value?.background, color,
            fontSize: value?.size && `${value.size}px`, fontWeight: value?.weight,
            fontStyle: value?.italic === undefined ? undefined : value.italic ? 'italic' : 'normal',
            fontFamily: value?.font && { sans: "'Instrument Sans', sans-serif", serif: 'Georgia, serif', mono: 'ui-monospace, monospace' }[value.font],
        };
    };
    const sectionClass = (s: Section) =>
        `site-section site-${s.section_type} ${onSelect ? 'selectable' : ''} ${selected === s.section_type ? 'section-selected' : ''}`;
    const selectable = (s: Section) =>
        onSelect
            ? {
                  role: 'button' as const,
                  tabIndex: 0,
                  onClick: () => onSelect(s.section_type),
                  onKeyDown: (e: React.KeyboardEvent) => {
                      if (e.key === 'Enter') onSelect(s.section_type);
                  },
                  'aria-label': `Edit ${s.section_type} section`,
              }
            : {};
    return (
        <div
            className={`business-site theme-${theme} ${compact ? 'site-compact' : ''}`}
            style={{ '--site-accent': accent } as CSSProperties}
        >
            <header className="site-nav" style={style("header")}>
                <a href="#" className="site-brand" style={style("brand")}>
                    <img className="business-logo" src={businessLogo(snapshot)} alt="" width={32} height={32} />
                    {name}
                </a>
                <nav style={style("nav")}>
                    {sections
                        .filter((s) => s.section_type !== 'hero')
                        .map((s) => (
                            <a key={s.section_type} href={`#${s.section_type}`}>
                                {s.section_type === 'products'
                                    ? 'Collection'
                                    : s.section_type}
                            </a>
                        ))}
                </nav>
            </header>
            {!sections.length && (
                <div className="site-placeholder">
                    <Sparkles />
                    <h2>Your next chapter starts here.</h2>
                    <p>
                        Add a hero section or generate your website from
                        confirmed facts.
                    </p>
                </div>
            )}
            {sections.map((s) => {
                const c = s.content_json;
                const pickedImages = c.image_ids.flatMap(id => images.filter(image => image.id === id));
                const selectedFacts = facts.filter((f) =>
                    c.fact_ids.includes(f.id),
                );
                return (
                    <section
                        key={s.section_type}
                        id={s.section_type}
                        className={sectionClass(s)} style={style(s.section_type)}
                        {...selectable(s)}
                    >
                        {s.section_type === 'hero' ? (
                            <>
                                <div className="site-hero-copy">
                                    <span className="site-eyebrow" style={style(s.section_type + "_label")}>{name}</span>
                                    <h1 style={style("hero_heading")}>{c.heading}</h1>
                                    {c.description && <p style={style("hero_body")}>{c.description}</p>}
                                    {c.button_text && (
                                        <a
                                            className="site-cta" style={style("hero_button")}
                                            href={
                                                sections.some(
                                                    (x) =>
                                                        x.section_type ===
                                                        'products',
                                                )
                                                    ? '#products'
                                                    : '#contact'
                                            }
                                        >
                                            {c.button_text}
                                        </a>
                                    )}
                                </div>
                                <div className="site-hero-image" style={style("hero_image")}>
                                    {pickedImages[0]?.url ? (
                                        <>
                                            <img src={pickedImages[0].url} alt={pickedImages[0].original_name} />
                                            {pickedImages[0].visual_kind === 'illustration' && <small className="illustration-label">AI illustration</small>}
                                        </>
                                    ) : (
                                        <BrandArt theme={theme} />
                                    )}
                                </div>
                            </>
                        ) : (
                            <>
                                <span className="site-eyebrow" style={style(s.section_type + "_label")}>
                                    {s.section_type === 'products'
                                        ? 'THE COLLECTION'
                                        : s.section_type}
                                </span>
                                <h2 style={style(s.section_type + "_heading")}>{c.heading}</h2>
                                {c.description && (
                                    <p className="site-description" style={style(s.section_type + "_body")}>
                                        {c.description}
                                    </p>
                                )}
                                {s.section_type === 'products' && (
                                    <div className="site-products">
                                        {selectedFacts
                                            .filter((f) =>
                                                ['product', 'service'].includes(
                                                    f.fact_key,
                                                ),
                                            )
                                            .map((f, i) => (
                                                <article key={f.id} style={style("products_card_" + f.id)}>
                                                    <span className="product-symbol">
                                                        {theme === 'bakery' ? (
                                                            <Wheat />
                                                        ) : theme ===
                                                          'salon' ? (
                                                            <Flower2 />
                                                        ) : (
                                                            <Sparkles />
                                                        )}
                                                    </span>
                                                    <span className="product-index">
                                                        {String(i + 1).padStart(
                                                            2,
                                                            '0',
                                                        )}
                                                    </span>
                                                    <h3 style={style("products_card_" + f.id)}>{f.value}</h3>
                                                </article>
                                            ))}
                                    </div>
                                )}
                                {s.section_type === 'gallery' && (
                                    <div className="site-gallery">
                                        {pickedImages.map((i) => (
                                            <figure key={i.id} style={style("gallery_photo_" + i.id)}>
                                                <img src={i.url!} alt={i.original_name} />
                                                {i.visual_kind === 'illustration' && <figcaption>AI illustration</figcaption>}
                                            </figure>
                                        ))}
                                    </div>
                                )}
                                {s.section_type === 'contact' && (
                                    <div className="site-contact-grid">
                                        {selectedFacts
                                            .filter((f) =>
                                                [
                                                    'phone',
                                                    'email',
                                                    'address',
                                                    'city',
                                                    'opening_hours',
                                                    'website',
                                                    'social_profile',
                                                    'delivery',
                                                ].includes(f.fact_key),
                                            )
                                            .map((f) => (
                                                <div key={f.id} style={style("contact_entry_" + f.id)}>
                                                    <span>
                                                        {f.fact_key.replaceAll(
                                                            '_',
                                                            ' ',
                                                        )}
                                                    </span>
                                                    <p style={style("contact_entry_" + f.id)}>
                                                        {f.fact_key === 'social_profile' && /^https?:\/\//i.test(f.value) ? (
                                                            <a href={f.value} rel="noopener noreferrer" target="_blank" className="underline">{f.value}</a>
                                                        ) : f.value}
                                                    </p>
                                                </div>
                                            ))}
                                    </div>
                                )}
                            </>
                        )}
                    </section>
                );
            })}
            <footer className="site-footer" style={style("footer")}>
                <span>{name}</span>
                <span>
                    {facts.find((f) => f.fact_key === 'city') && (
                        <>
                            <MapPin size={14} />
                            {facts.find((f) => f.fact_key === 'city')?.value}
                        </>
                    )}
                </span>
                <span>Created with Sitecraft</span>
            </footer>
        </div>
    );
}

import ComponentAppearance from './component-appearance';
import { templates } from '@/components/sitecraft/templates';
import { useState } from 'react';
import {
    Monitor,
    Smartphone,
    Save,
    Sparkles,
    ExternalLink,
    Globe2,
    ShieldCheck,
    Check,
    Eye,
    Paintbrush,
    Layers,
    X,
    History,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import {
    emptyContent,
    sectionTypes,
    snapshotOf,
    type Business,
    type Content,
    type ComponentStyles,
    type Section,
} from '@/types/sitecraft';
import SiteRenderer from './site-renderer';
import { api } from './api';
import type { RunAction } from './evidence';

export default function Editor({
    business: b,
    run,
    busy,
    aiReady,
    onEvidence,
    onDirty,
    onDelete,
}: {
    business: Business;
    run: RunAction;
    busy: boolean;
    aiReady: boolean;
    onEvidence: () => void;
    onDirty: (dirty: boolean) => void;
    onDelete: () => void;
}) {
    const w = b.website;
    const [selected, setSelected] = useState('hero');
    const [device, setDevice] = useState('desktop');
    const [panel, setPanel] = useState('content');
    const [drafts, setDrafts] = useState<Record<string, Section>>({});
    const [theme, setTheme] = useState(w.theme);
    const [accent, setAccent] = useState(w.accent);
    const [styleEdits, setStyles] = useState<ComponentStyles | null>(null);
    const styles = styleEdits ?? { ...w.component_styles };
    const [instruction, setInstruction] = useState(
        'Make this section warm and welcoming.',
    );
    const [publishOpen, setPublishOpen] = useState(false);
    const [reviewed, setReviewed] = useState(false);
    const [historyOpen, setHistoryOpen] = useState(false);
    const sections = sectionTypes.flatMap((type, i) =>
        drafts[type]
            ? [drafts[type]]
            : w.sections.find((s) => s.section_type === type)
              ? [w.sections.find((s) => s.section_type === type)!]
              : [],
    );
    const current = drafts[selected] ||
        w.sections.find((s) => s.section_type === selected) || {
            section_type: selected,
            content_json: emptyContent(selected),
            sort_order: sectionTypes.indexOf(selected),
            visible: true,
        };
    const dirty =
        Object.keys(drafts).length > 0 ||
        theme !== w.theme ||
        accent !== w.accent || styleEdits !== null;
    const pending = b.facts.filter((f) => f.status === 'pending').length;
    const processing = b.sources.some((s) =>
        ['pending', 'processing', 'candidate'].includes(s.status),
    );
    const generating = w.generation_status === 'processing';
    function update(patch: Partial<Content>) {
        setDrafts((d) => ({
            ...d,
            [selected]: {
                ...current,
                content_json: { ...current.content_json, ...patch },
            },
        }));
        onDirty(true);
    }
    function setVisible(visible: boolean) {
        setDrafts((d) => ({ ...d, [selected]: { ...current, visible } }));
        onDirty(true);
    }
    async function save() {
        await run(async () => {
            await api(`/api/websites/${w.id}/draft`, 'PUT', {
                sections: Object.values(drafts),
                component_styles: styles,
                theme,
                accent,
                revision: w.revision,
            });
            setDrafts({});
            setStyles(null);
            onDirty(false);
            return {
                message: 'Draft saved. Your published website is unchanged.',
            };
        });
    }
    const snap = { ...snapshotOf(b, sections), theme, accent, component_styles: styles };
    const availableFacts = b.facts.filter(
        (f) =>
            f.status === 'confirmed' &&
            (selected === 'products'
                ? ['product', 'service'].includes(f.fact_key)
                : selected === 'contact'
                  ? [
                        'phone',
                        'email',
                        'city',
                        'address',
                        'website',
                        'social_profile',
                        'opening_hours',
                        'delivery',
                    ].includes(f.fact_key)
                  : ['description', 'service'].includes(f.fact_key)),
    );
    const invalidIds = current.content_json.fact_ids.filter(
        (id) => !b.facts.some((f) => f.id === id && f.status === 'confirmed'),
    );
    return (
        <>
            <div className="editor-heading">
                <div>
                    <span className="eyebrow">WEBSITE STUDIO</span>
                    <h1>
                        {b.name}{' '}
                        <span className="badge">
                            {dirty ? 'Unsaved changes' : 'Draft saved'}
                        </span>
                    </h1>
                </div>
                <div className="editor-actions">
                    <Button variant="outline" className="delete-site-action" disabled={busy} onClick={onDelete}>Delete website</Button>
                    <Button
                        variant="ghost"
                        onClick={() => setHistoryOpen(true)}
                        aria-label="Version history"
                    >
                        <History />
                    </Button>
                    <Button variant="outline" asChild>
                        <a
                            href={`/preview/${w.id}`}
                            target="_blank"
                            rel="noreferrer"
                        >
                            <ExternalLink />
                            Preview saved draft
                        </a>
                    </Button>
                    <Button
                        variant="outline"
                        disabled={busy || !dirty}
                        onClick={save}
                    >
                        <Save />
                        Save draft
                    </Button>
                    <Button
                        onClick={() => {
                            setReviewed(false);
                            setPublishOpen(true);
                        }}
                        disabled={dirty || generating}
                    >
                        <Globe2 />
                        Publish
                    </Button>
                </div>
            </div>
            {(pending > 0 || processing) && (
                <div className="info-box">
                    <ShieldCheck />
                    <span>
                        {pending > 0
                            ? `${pending} facts need review.`
                            : 'Sources are processing or business matches need a decision.'}{' '}
                        Resolve these before generating or publishing.
                    </span>
                    <button onClick={onEvidence}>Review sources</button>
                </div>
            )}
            {w.generation_error && (
                <div className="error-box" role="alert">
                    {w.generation_error}
                </div>
            )}
            <div className="editor-shell">
                <aside className="editor-panel">
                    <div className="editor-panel-tabs">
                        <button
                            className={panel === 'content' ? 'active' : ''}
                            onClick={() => setPanel('content')}
                        >
                            <Layers />
                            Content
                        </button>
                        <button
                            className={panel === 'design' ? 'active' : ''}
                            onClick={() => setPanel('design')}
                        >
                            <Paintbrush />
                            Design
                        </button>
                    </div>
                    {panel === 'content' ? (
                        <>
                            <div className="section-picker">
                                {sectionTypes.map((type) => (
                                    <button
                                        key={type}
                                        onClick={() => setSelected(type)}
                                        className={
                                            selected === type ? 'active' : ''
                                        }
                                    >
                                        <span>
                                            {type === 'products'
                                                ? 'Products & services'
                                                : type}
                                        </span>
                                        {sections.some(
                                            (s) => s.section_type === type,
                                        ) ? (
                                            <Check size={14} />
                                        ) : (
                                            <span className="muted">+</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                            <div className="editor-fields">
                                <div className="editor-field-heading">
                                    <h3 className="capitalize">
                                        {selected} section
                                    </h3>
                                    <label className="toggle-label">
                                        <input
                                            type="checkbox"
                                            checked={current.visible}
                                            onChange={(e) =>
                                                setVisible(e.target.checked)
                                            }
                                        />
                                        Visible
                                    </label>
                                </div>
                                <label>
                                    Heading
                                    <Input
                                        value={current.content_json.heading}
                                        maxLength={180}
                                        onChange={(e) =>
                                            update({ heading: e.target.value })
                                        }
                                    />
                                </label>
                                <label>
                                    Description
                                    <textarea
                                        value={current.content_json.description}
                                        rows={4}
                                        maxLength={3000}
                                        onChange={(e) =>
                                            update({
                                                description: e.target.value,
                                            })
                                        }
                                    />
                                </label>
                                {selected === 'hero' && (
                                    <label>
                                        Button text
                                        <Input
                                            value={
                                                current.content_json.button_text
                                            }
                                            maxLength={60}
                                            onChange={(e) =>
                                                update({
                                                    button_text: e.target.value,
                                                })
                                            }
                                        />
                                    </label>
                                )}
                                {invalidIds.length > 0 && (
                                    <div className="error-box">
                                        <span>
                                            Some linked facts have been
                                            rejected. Remove their references
                                            and review this section’s text.
                                        </span>
                                        <Button
                                            variant="outline"
                                            onClick={() =>
                                                update({
                                                    fact_ids:
                                                        current.content_json.fact_ids.filter(
                                                            (id) =>
                                                                !invalidIds.includes(
                                                                    id,
                                                                ),
                                                        ),
                                                })
                                            }
                                        >
                                            Remove stale references
                                        </Button>
                                    </div>
                                )}
                                {['products', 'contact'].includes(selected) && (
                                    <div className="fact-checkboxes">
                                        <label>
                                            Confirmed facts to display
                                        </label>
                                        {availableFacts.map((f) => (
                                            <label key={f.id}>
                                                <input
                                                    type="checkbox"
                                                    checked={current.content_json.fact_ids.includes(
                                                        f.id,
                                                    )}
                                                    onChange={(e) =>
                                                        update({
                                                            fact_ids: e.target
                                                                .checked
                                                                ? [
                                                                      ...current
                                                                          .content_json
                                                                          .fact_ids,
                                                                      f.id,
                                                                  ]
                                                                : current.content_json.fact_ids.filter(
                                                                      (id) =>
                                                                          id !==
                                                                          f.id,
                                                                  ),
                                                        })
                                                    }
                                                />
                                                <span>{f.value}</span>
                                            </label>
                                        ))}
                                        {!availableFacts.length && (
                                            <p className="field-help">
                                                Add and confirm facts in your
                                                business workspace first.
                                            </p>
                                        )}
                                    </div>
                                )}
                                {['hero', 'gallery'].includes(selected) && (
                                    <div className="image-choices">
                                        <label>Website images</label>
                                        {b.files
                                            .filter((f) =>
                                                f.mime.startsWith('image/'),
                                            )
                                            .map((f) => (
                                                <button
                                                    key={f.id}
                                                    aria-pressed={current.content_json.image_ids.includes(
                                                        f.id,
                                                    )}
                                                    onClick={() =>
                                                        update({
                                                            image_ids:
                                                                current.content_json.image_ids.includes(
                                                                    f.id,
                                                                )
                                                                    ? current.content_json.image_ids.filter(
                                                                          (
                                                                              id,
                                                                          ) =>
                                                                              id !==
                                                                              f.id,
                                                                      )
                                                                    : selected ===
                                                                        'hero'
                                                                      ? [f.id]
                                                                      : [
                                                                            ...current
                                                                                .content_json
                                                                                .image_ids,
                                                                            f.id,
                                                                        ],
                                                        })
                                                    }
                                                >
                                                    <img
                                                        src={f.url!}
                                                        alt={f.original_name}
                                                    />
                                                    {current.content_json.image_ids.includes(
                                                        f.id,
                                                    ) && <Check />}
                                                </button>
                                            ))}
                                        {!b.files.some((f) =>
                                            f.mime.startsWith('image/'),
                                        ) && (
                                            <p className="field-help">
                                                Upload photos under Sources.
                                                Until then, a decorative
                                                illustration is used.
                                            </p>
                                        )}
                                    </div>
                                )}
                                {!sections.some(
                                    (s) => s.section_type === selected,
                                ) && (
                                    <Button
                                        variant="outline"
                                        onClick={() => update({})}
                                    >
                                        Add this section
                                    </Button>
                                )}
                                <div className="regenerate-box">
                                    <h4>
                                        <Sparkles />A fresh take, just for this
                                        section
                                    </h4>
                                    <textarea
                                        aria-label="Regeneration instructions"
                                        value={instruction}
                                        onChange={(e) =>
                                            setInstruction(e.target.value)
                                        }
                                        maxLength={1000}
                                        rows={2}
                                    />
                                    <Button
                                        variant="outline"
                                        className="w-full"
                                        disabled={
                                            busy ||
                                            dirty ||
                                            pending > 0 ||
                                            processing ||
                                            generating ||
                                            !aiReady
                                        }
                                        onClick={() =>
                                            run(() =>
                                                api(
                                                    `/api/websites/${w.id}/sections/${selected}/regenerate`,
                                                    'POST',
                                                    { instruction },
                                                ),
                                            )
                                        }
                                    >
                                        <Sparkles />
                                        {generating
                                            ? 'Generating…'
                                            : 'Regenerate section'}
                                    </Button>
                                    <p>
                                        Uses confirmed facts. Other sections
                                        stay untouched.
                                    </p>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="editor-fields">
                            <ComponentAppearance activeSection={selected} site={snap} value={styles} onChange={next => { setStyles(next); onDirty(true); }} />
                            <h3>Choose a visual direction</h3>
                            <p className="muted">
                                Your content, with a different point of view.
                            </p>
                            {templates.map(([id, name, text]) => (
                                <button
                                    className={`theme-choice ${theme === id ? 'active' : ''}`}
                                    key={id}
                                    onClick={() => {
                                        setTheme(id);
                                        onDirty(true);
                                    }}
                                >
                                    <span
                                        className={`theme-swatch swatch-${id}`}
                                    />
                                    <span>
                                        <b>{name}</b>
                                        <small>{text}</small>
                                    </span>
                                    {theme === id && <Check size={16} />}
                                </button>
                            ))}
                            <label>
                                Accent colour
                                <div className="color-field">
                                    <input
                                        type="color"
                                        aria-label="Accent colour"
                                        value={accent}
                                        onChange={(e) => {
                                            setAccent(e.target.value);
                                            onDirty(true);
                                        }}
                                    />
                                    <span>{accent.toUpperCase()}</span>
                                </div>
                            </label>
                            <div className="quiet-note">
                                <ShieldCheck />
                                Design changes never change your facts.
                            </div>
                        </div>
                    )}
                </aside>
                <div className="editor-canvas">
                    <div className="canvas-toolbar">
                        <div className="device-switch">
                            <button
                                className={device === 'desktop' ? 'active' : ''}
                                aria-label="Desktop preview"
                                onClick={() => setDevice('desktop')}
                            >
                                <Monitor />
                            </button>
                            <button
                                className={device === 'mobile' ? 'active' : ''}
                                aria-label="Mobile preview"
                                onClick={() => setDevice('mobile')}
                            >
                                <Smartphone />
                            </button>
                        </div>
                        <span>
                            <Eye size={13} />
                            Live preview
                        </span>
                        <span className="preview-scale">
                            {device === 'desktop' ? 'Responsive' : '375 px'}
                        </span>
                    </div>
                    <div className={`preview-frame ${device}`}>
                        <SiteRenderer
                            snapshot={snap}
                            selected={selected}
                            onSelect={(type) => {
                                setSelected(type);
                                setPanel('content');
                            }}
                        />
                    </div>
                    <p className="canvas-tip">
                        Select a section in the preview to edit it.
                    </p>
                    {!w.sections.length && (
                        <div className="generate-callout">
                            <Sparkles />
                            <div>
                                <h3>A blank canvas. Endless possibilities.</h3>
                                <p>
                                    Generate a starting point from confirmed
                                    facts, or add sections yourself.
                                </p>
                            </div>
                            <Button
                                disabled={
                                    busy ||
                                    dirty ||
                                    pending > 0 ||
                                    processing ||
                                    generating ||
                                    !aiReady
                                }
                                onClick={() =>
                                    run(() =>
                                        api(
                                            `/api/websites/${w.id}/generate`,
                                            'POST',
                                            {},
                                        ),
                                    )
                                }
                            >
                                {generating
                                    ? 'Generating…'
                                    : 'Generate website'}
                            </Button>
                        </div>
                    )}
                </div>
            </div>
            {!aiReady && (
                <div className="integration-notice">
                    <Sparkles />
                    AI generation is not connected. Add GEMINI_API_KEY to .env;
                    manual editing and publishing are available now.
                </div>
            )}
            <Dialog open={publishOpen} onOpenChange={setPublishOpen}>
                <DialogContent className="sitecraft-dialog">
                    <DialogHeader>
                        <div className="icon-tile">
                            <Globe2 />
                        </div>
                        <DialogTitle>Ready for the world?</DialogTitle>
                        <DialogDescription>
                            Publish a snapshot of your saved draft. Future edits
                            stay private until you publish again.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="publish-checks">
                        <p>
                            <Check />{' '}
                            {
                                b.facts.filter((f) => f.status === 'confirmed')
                                    .length
                            }{' '}
                            confirmed facts
                        </p>
                        <p className={pending ? 'warning-text' : ''}>
                            {pending ? <X /> : <Check />}{' '}
                            {pending
                                ? `${pending} facts still need review`
                                : 'No unresolved facts'}
                        </p>
                        <p>
                            {processing ? <X /> : <Check />}{' '}
                            {processing
                                ? 'Sources need attention'
                                : 'Sources reviewed'}
                        </p>
                    </div>
                    <div className="publish-url">/sites/{w.slug}</div>
                    <label className="review-checkbox">
                        <input
                            type="checkbox"
                            checked={reviewed}
                            onChange={(e) => setReviewed(e.target.checked)}
                        />
                        <span>
                            I reviewed the website, including any text I edited,
                            and confirm the business information is accurate.
                        </span>
                    </label>
                    <Button
                        className="w-full"
                        disabled={
                            busy ||
                            !reviewed ||
                            pending > 0 ||
                            processing ||
                            dirty
                        }
                        onClick={() =>
                            run(async () => {
                                const result = await api(
                                    `/api/websites/${w.id}/publish`,
                                    'POST',
                                    { reviewed, revision: w.revision },
                                );
                                setPublishOpen(false);
                                return result;
                            })
                        }
                    >
                        <Globe2 />
                        Publish website
                    </Button>
                    {w.status === 'published' && (
                        <a
                            className="text-link"
                            target="_blank"
                            rel="noreferrer"
                            href={`/sites/${w.slug}`}
                        >
                            View current live website <ExternalLink size={14} />
                        </a>
                    )}
                </DialogContent>
            </Dialog>
            <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
                <DialogContent className="sitecraft-dialog">
                    <DialogHeader>
                        <DialogTitle>Publishing history</DialogTitle>
                        <DialogDescription>
                            Every publication creates an immutable snapshot.
                            Draft edits never modify previous versions.
                        </DialogDescription>
                    </DialogHeader>
                    {w.versions.length ? (
                        w.versions.map((v) => (
                            <div className="version-row" key={v.id}>
                                <div className="icon-tile">
                                    <History />
                                </div>
                                <div>
                                    <b>Version {v.version_number}</b>
                                    <p>
                                        {new Date(
                                            v.published_at,
                                        ).toLocaleString()}
                                    </p>
                                </div>
                            </div>
                        ))
                    ) : (
                        <p className="muted">No publications yet.</p>
                    )}
                    {w.status === 'published' && (
                        <>
                            <Button variant="outline" asChild>
                                <a
                                    href={`/sites/${w.slug}`}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    View live website
                                </a>
                            </Button>
                            <Button
                                variant="ghost"
                                disabled={busy}
                                onClick={() =>
                                    run(async () => {
                                        const result = await api(
                                            `/api/websites/${w.id}/unpublish`,
                                            'POST',
                                            {},
                                        );
                                        setHistoryOpen(false);
                                        return result;
                                    })
                                }
                            >
                                Unpublish website
                            </Button>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

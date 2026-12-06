import { useState, type FormEvent } from 'react';
import {
    Check,
    X,
    FileText,
    Globe2,
    Upload,
    Search,
    ShieldCheck,
    AlertTriangle,
    Plus,
    ExternalLink,
    RefreshCw,
    Image,
    ChevronDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Business, WorkspaceData } from '@/types/sitecraft';
import { api } from './api';
export type RunAction = (action: () => Promise<unknown>) => Promise<void>;
export default function Evidence({
    business: b,
    integrations,
    run,
    busy,
    onEdit,
    onRemoved,
}: {
    business: Business;
    integrations: WorkspaceData['integrations'];
    run: RunAction;
    busy: boolean;
    onEdit: () => void;
    onRemoved: () => void;
}) {
    const [tab, setTab] = useState('facts');
    const [addFact, setAddFact] = useState(false);
    const [sourceType, setSourceType] = useState('file');
    const [filter, setFilter] = useState('all');
    const pending = b.facts.filter((f) => f.status === 'pending');
    const confirmed = b.facts.filter((f) => f.status === 'confirmed');
    const candidateSources = b.sources.filter((s) => s.status === 'candidate');
    async function addSource(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        await run(async () => {
            const result = await api(
                `/api/businesses/${b.id}/sources`,
                'POST',
                data,
            );
            form.reset();
            return result;
        });
    }
    async function saveFact(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        await run(async () => {
            const result = await api(
                `/api/businesses/${b.id}/facts`,
                'POST',
                data,
            );
            setAddFact(false);
            return result;
        });
    }
    return (
        <>
            <div className="business-heading">
                <div>
                    <span className="eyebrow">BUSINESS WORKSPACE</span>
                    <h1>{b.name}</h1>
                    <p>
                        {b.city || 'City not provided'}{' '}
                        <span className="separator">/</span>{' '}
                        <span className="capitalize">{b.category}</span>
                    </p>
                </div>
                {b.website.sections.length > 0 && <div className="form-actions">
                    <Button asChild><a href={`/preview/${b.website.id}`} target="_blank" rel="noreferrer">Preview website</a></Button>
                    <Button variant="outline" onClick={onEdit}>Edit and publish</Button>
                </div>}
            </div>
            {!b.website.sections.length && <section className="panel draft-status" aria-live="polite">
                <h2>{b.website.generation_status === 'processing' ? 'Creating your website…' : 'Your first AI draft'}</h2>
                <p>{b.website.generation_error || (
                    !b.facts.some(f => f.fact_key === 'name' && f.status === 'confirmed') ? 'What is your business called? Add or confirm a name in Business facts.' :
                    candidateSources.length ? 'Open Business matches and select the listings that belong to you.' :
                    pending.length ? 'Confirm or reject the proposed facts below. Resolve conflicting details before generation.' :
                    b.sources.some(s => ['pending', 'processing'].includes(s.status)) ? 'Reading your sources and researching the business…' :
                    b.website.generation_status === 'needs_input' ? 'A source could not be read. Add the missing details in Sources, or generate using only the facts you confirmed.' :
                    b.website.generation_status === 'awaiting_review' ? 'Preparing the selected template…' :
                    b.website.generation_status === 'processing' ? 'The AI is arranging your confirmed details in the selected template.' :
                    'Generate a draft from your confirmed facts, then preview and edit it.'
                )}</p>
                {!['awaiting_review','processing'].includes(b.website.generation_status) && <Button disabled={busy || !integrations.gemini} onClick={() => run(() => api(`/api/websites/${b.website.id}/generate`,'POST'))}>Generate AI draft</Button>}
            </section>}
            {b.sources.some(s => s.status === 'failed') && <p className="quiet-note">Some sources could not be read. Open Sources to see why, retry, or supply the missing details.</p>}
            <details className="workspace-controls"><summary>Manage website</summary><div className="form-actions">
                <Button variant="outline" disabled={busy || !b.website.sections.length} onClick={() => {
                    if (window.confirm('Clear the saved draft? Your published version, facts and files will stay available.'))
                        void run(() => api(`/api/websites/${b.website.id}/draft`, 'DELETE', {revision: b.website.revision}));
                }}>Clear draft</Button>
                <Button variant="destructive" disabled={busy} onClick={() => {
                    if (window.confirm(`Permanently remove ${b.name}, including its public website, sources, uploads and versions?`))
                        void run(async () => { const result = await api(`/api/businesses/${b.id}`, 'DELETE'); onRemoved(); return result; });
                }}>Remove website</Button>
            </div></details>
            <div className="workspace-tabs">
                <button
                    className={tab === 'facts' ? 'active' : ''}
                    onClick={() => setTab('facts')}
                >
                    <ShieldCheck />
                    Business facts <span>{b.facts.length}</span>
                </button>
                <button
                    className={tab === 'sources' ? 'active' : ''}
                    onClick={() => setTab('sources')}
                >
                    <FileText />
                    Sources <span>{b.sources.length}</span>
                </button>
                <button
                    className={tab === 'matches' ? 'active' : ''}
                    onClick={() => setTab('matches')}
                >
                    <Search />
                    Business matches <span>{candidateSources.length}</span>
                </button>
            </div>
            {tab === 'facts' && (
                <>
                    <div
                        className={`verification-banner ${pending.length ? 'has-pending' : ''}`}
                    >
                        <div className="icon-tile">
                            {pending.length ? (
                                <AlertTriangle />
                            ) : (
                                <ShieldCheck />
                            )}
                        </div>
                        <div>
                            <h3>
                                {pending.length
                                    ? `${pending.length} ${pending.length === 1 ? 'fact needs' : 'facts need'} your confirmation`
                                    : 'Your confirmed facts are ready'}
                            </h3>
                            <p>
                                {pending.length
                                    ? 'Check the evidence below. Your decisions keep the website accurate.'
                                    : 'Only confirmed information is used to generate your website. Unknown details stay empty.'}
                            </p>
                        </div>
                        <span className="badge">
                            {confirmed.length} confirmed
                        </span>
                    </div>
                    <div className="section-heading">
                        <div className="filter-pills">
                            {['all', 'pending', 'confirmed', 'rejected'].map(
                                (f) => (
                                    <button
                                        className={filter === f ? 'active' : ''}
                                        key={f}
                                        onClick={() => setFilter(f)}
                                    >
                                        {f === 'all' ? 'All facts' : f}
                                    </button>
                                ),
                            )}
                        </div>
                        <Button
                            variant="outline"
                            onClick={() => setAddFact(!addFact)}
                        >
                            <Plus />
                            Add a fact
                        </Button>
                    </div>
                    {addFact && (
                        <form className="panel inline-form" onSubmit={saveFact}>
                            <h3>Add a business fact</h3>
                            <div className="two-fields">
                                <label>
                                    Fact type
                                    <select name="fact_key">
                                        {[
                                            'name',
                                            'city',
                                            'phone',
                                            'email',
                                            'address',
                                            'opening_hours',
                                            'product',
                                            'service',
                                            'description',
                                            'website',
                                            'delivery',
                                        ].map((k) => (
                                            <option key={k} value={k}>
                                                {k.replaceAll('_', ' ')}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label>
                                    Value
                                    <Input
                                        name="value"
                                        placeholder="Enter the exact information"
                                        required
                                        maxLength={2000}
                                    />
                                </label>
                            </div>
                            <p className="field-help">
                                For a product, include its name and price
                                together, e.g. Chocolate cake — ₹500.
                            </p>
                            <div className="form-actions">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => setAddFact(false)}
                                >
                                    Cancel
                                </Button>
                                <Button disabled={busy}>Add for review</Button>
                            </div>
                        </form>
                    )}
                    <div className="fact-list">
                        {b.facts
                            .filter(
                                (f) => filter === 'all' || f.status === filter,
                            )
                            .map((f) => {
                                const source = b.sources.find(
                                    (s) => s.id === f.source_id,
                                );
                                const conflict =
                                    b.facts.some(
                                        (other) =>
                                            other.id !== f.id &&
                                            other.fact_key === f.fact_key &&
                                            other.value !== f.value &&
                                            other.status !== 'rejected',
                                    ) &&
                                    ![
                                        'product',
                                        'service',
                                        'description', 'social_profile',
                                    ].includes(f.fact_key);
                                return (
                                    <article
                                        className={`fact-card ${f.status}`}
                                        key={f.id}
                                    >
                                        <div className="fact-main">
                                            <div className="fact-label">
                                                <span>
                                                    {f.fact_key.replaceAll(
                                                        '_',
                                                        ' ',
                                                    )}
                                                </span>
                                                <span
                                                    className={`badge badge-${f.status}`}
                                                >
                                                    {f.status}
                                                </span>
                                                {conflict &&
                                                    f.status !== 'rejected' && (
                                                        <span className="conflict-label">
                                                            <AlertTriangle
                                                                size={14}
                                                            />
                                                            Conflicting values
                                                        </span>
                                                    )}
                                            </div>
                                            <h3>{f.value}</h3>
                                            <div className="fact-source">
                                                <FileText size={14} />
                                                {source?.title ||
                                                    'Owner-provided'}
                                                {source?.retrieved_at && (
                                                    <span>
                                                        {' '}
                                                        ·{' '}
                                                        {new Date(
                                                            source.retrieved_at,
                                                        ).toLocaleDateString()}
                                                    </span>
                                                )}
                                            </div>
                                            {f.evidence && (
                                                <details>
                                                    <summary>
                                                        View supporting evidence{' '}
                                                        <ChevronDown
                                                            size={13}
                                                        />
                                                    </summary>
                                                    <blockquote>
                                                        {f.evidence}
                                                    </blockquote>
                                                </details>
                                            )}
                                        </div>
                                        <div className="fact-actions">
                                            {f.status !== 'confirmed' && (
                                                <Button
                                                    variant="outline"
                                                    disabled={busy}
                                                    onClick={() =>
                                                        run(() =>
                                                            api(
                                                                `/api/businesses/${b.id}/facts/${f.id}`,
                                                                'PATCH',
                                                                {
                                                                    status: 'confirmed',
                                                                },
                                                            ),
                                                        )
                                                    }
                                                >
                                                    <Check />
                                                    Confirm
                                                    {conflict
                                                        ? ' this value'
                                                        : ''}
                                                </Button>
                                            )}
                                            {f.status !== 'rejected' && (
                                                <Button
                                                    variant="ghost"
                                                    disabled={busy}
                                                    onClick={() =>
                                                        run(() =>
                                                            api(
                                                                `/api/businesses/${b.id}/facts/${f.id}`,
                                                                'PATCH',
                                                                {
                                                                    status: 'rejected',
                                                                },
                                                            ),
                                                        )
                                                    }
                                                >
                                                    <X />
                                                    Reject
                                                </Button>
                                            )}
                                        </div>
                                    </article>
                                );
                            })}
                    </div>
                    {!b.facts.filter(
                        (f) => filter === 'all' || f.status === filter,
                    ).length && (
                        <div className="empty-state">
                            <ShieldCheck />
                            <h3>
                                No {filter === 'all' ? '' : filter} facts here
                            </h3>
                            <p>
                                Add a fact manually or process a source to get
                                started.
                            </p>
                        </div>
                    )}
                </>
            )}
            {tab === 'sources' && (
                <div className="sources-grid">
                    <section>
                        <div className="section-heading">
                            <h2>Your source library</h2>
                            <span className="muted">
                                {b.sources.length} sources
                            </span>
                        </div>
                        {b.sources.map((s) => (
                            <article className="source-card panel" key={s.id}>
                                <div className="source-card-top">
                                    <div className="icon-tile">
                                        {s.type === 'image' ? (
                                            <Image />
                                        ) : s.url ? (
                                            <Globe2 />
                                        ) : (
                                            <FileText />
                                        )}
                                    </div>
                                    <div>
                                        <h3>{s.title}</h3>
                                        <span
                                            className={`badge badge-${s.status}`}
                                        >
                                            {s.status}
                                        </span>
                                    </div>
                                </div>
                                {s.type === 'image' && b.files.filter(f => f.source_id === s.id && f.url).map(f =>
                                    <a key={f.id} href={f.url!} target="_blank" rel="noreferrer">Open original photo to check the transcription</a>
                                )}
                                {s.url && (
                                    <a
                                        className="source-url"
                                        href={s.url}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        View original source{' '}
                                        <ExternalLink size={13} />
                                    </a>
                                )}
                                {s.visual_note && <p className="source-error">{s.visual_note}</p>}
                                {s.error && (
                                    <p className="source-error">{s.error}</p>
                                )}
                                {s.extracted_text && (
                                    <details>
                                        <summary>Read extracted text</summary>
                                        <pre>{s.extracted_text}</pre>
                                    </details>
                                )}
                                <div className="source-actions">
                                    {(s.status === 'failed' || (s.visual_note && s.status === 'ready')) && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            disabled={busy}
                                            onClick={() =>
                                                run(() =>
                                                    api(
                                                        `/api/businesses/${b.id}/sources/${s.id}`,
                                                        'POST',
                                                        { action: 'retry' },
                                                    ),
                                                )
                                            }
                                        >
                                            <RefreshCw />
                                            Retry
                                        </Button>
                                    )}
                                    {![
                                        'pending',
                                        'processing',
                                        'ignored',
                                    ].includes(s.status) &&
                                        s.type !== 'manual' && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                disabled={busy}
                                                onClick={() =>
                                                    run(() =>
                                                        api(
                                                            `/api/businesses/${b.id}/sources/${s.id}`,
                                                            'POST',
                                                            {
                                                                action: 'ignore',
                                                            },
                                                        ),
                                                    )
                                                }
                                            >
                                                Ignore source & its facts
                                            </Button>
                                        )}
                                </div>
                            </article>
                        ))}
                    </section>
                    <aside className="panel source-upload">
                        <h2>Add a source</h2>
                        <p className="muted">
                            More context. A more personal website.
                        </p>
                        <div className="filter-pills">
                            {['file', 'url', 'text'].map((t) => (
                                <button
                                    key={t}
                                    className={sourceType === t ? 'active' : ''}
                                    onClick={() => setSourceType(t)}
                                >
                                    {t === 'file'
                                        ? 'Upload'
                                        : t === 'url'
                                          ? 'Link'
                                          : 'Notes'}
                                </button>
                            ))}
                        </div>
                        <form onSubmit={addSource}>
                            {sourceType === 'file' ? (
                                <label className="upload-drop">
                                    <Upload />
                                    <b>Choose documents or photos</b>
                                    <span>PDF, JPG, PNG, TXT or CSV · up to 10 files, 10 MB each</span>
                                    <input
                                        type="file"
                                        name="files[]" multiple
                                        accept=".pdf,.jpg,.jpeg,.png,.txt,.csv"
                                        required
                                    />
                                </label>
                            ) : sourceType === 'url' ? (
                                <label>
                                    Business or social URL
                                    <Input
                                        type="url"
                                        name="url"
                                        placeholder="https://your-business.com"
                                        required
                                    />
                                    <span className="field-help">
                                        Restricted social pages may need manual
                                        input.
                                    </span>
                                </label>
                            ) : (
                                <label>
                                    Your business details
                                    <textarea
                                        name="text"
                                        rows={7}
                                        required
                                        placeholder="Paste menu items, contact details or your business story."
                                    />
                                </label>
                            )}
                            <Button className="w-full" disabled={busy}>
                                <Plus />
                                Add source
                            </Button>
                        </form>
                        <div className="quiet-note">
                            <ShieldCheck />
                            Extracted facts always need your confirmation.
                        </div>
                    </aside>
                </div>
            )}
            {tab === 'matches' && (
                <>
                    <div className="section-heading">
                        <div>
                            <h2>Find the right business</h2>
                            <p className="muted">
                                Search results are candidates. Select only pages
                                that belong to your business.
                            </p>
                        </div>
                        <Button
                            disabled={busy || !integrations.tavily}
                            onClick={() =>
                                run(() =>
                                    api(
                                        `/api/businesses/${b.id}/research`,
                                        'POST',
                                        {},
                                    ),
                                )
                            }
                        >
                            <Search />
                            Search the web
                        </Button>
                    </div>
                    {!integrations.tavily && (
                        <div className="info-box">
                            Web research is not connected yet. Add your Tavily
                            API key to the server’s .env file to enable search.
                        </div>
                    )}
                    <div className="match-grid">
                        {candidateSources.map((s) => (
                            <article className="panel match-card" key={s.id}>
                                <Globe2 />
                                <h3>{s.title}</h3>
                                <a
                                    href={s.url!}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    View source <ExternalLink size={13} />
                                </a>
                                <p>{s.extracted_text?.slice(0, 280)}</p>
                                <div className="form-actions">
                                    <Button
                                        variant="outline"
                                        disabled={busy}
                                        onClick={() =>
                                            run(() =>
                                                api(
                                                    `/api/businesses/${b.id}/sources/${s.id}`,
                                                    'POST',
                                                    { action: 'ignore' },
                                                ),
                                            )
                                        }
                                    >
                                        Not mine
                                    </Button>
                                    <Button
                                        disabled={busy}
                                        onClick={() =>
                                            run(() =>
                                                api(
                                                    `/api/businesses/${b.id}/sources/${s.id}`,
                                                    'POST',
                                                    { action: 'select' },
                                                ),
                                            )
                                        }
                                    >
                                        This is my business
                                    </Button>
                                </div>
                            </article>
                        ))}
                    </div>
                    {!candidateSources.length && (
                        <div className="empty-state">
                            <Search />
                            <h3>No business matches to review</h3>
                            <p>
                                Start a search or add a business link in
                                Sources.
                            </p>
                        </div>
                    )}
                </>
            )}
        </>
    );
}

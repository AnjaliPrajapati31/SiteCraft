import { businessLogo } from '@/components/sitecraft/business-logo';
import { templates } from '@/components/sitecraft/templates';
import { useCallback, useEffect, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import {
    LayoutDashboard,
    Globe2,
    PanelsTopLeft,
    ShieldCheck,
    Plus,
    Search,
    Sparkles,
    ChevronDown,
    SlidersHorizontal,
    ExternalLink,
    FileText,
    Check,
    Settings2,
    LogOut,
    X,
    Menu,
    BookOpen,
    CircleHelp,
    Clock3,
    Pencil,
    Layers,
    ArrowUpRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import NewBusiness from '@/components/sitecraft/new-business';
import Evidence from '@/components/sitecraft/evidence';
import Editor from '@/components/sitecraft/editor';
import { BrandArt } from '@/components/sitecraft/site-renderer';
import { api } from '@/components/sitecraft/api';
import type { Business, WorkspaceData } from '@/types/sitecraft';

export default function Workspace(props: WorkspaceData) {
    const [data, setData] = useState(props);
    const [newTemplate, setNewTemplate] = useState<string>();
    const [view, setView] = useState('overview');
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState('all');
    const [busy, setBusy] = useState(false);
    const [mobileNav, setMobileNav] = useState(false);
    const [help, setHelp] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<Business | null>(null);
    const [pendingNav, setPendingNav] = useState<null | (() => void)>(null);
    const user = (
        usePage().props.auth as { user: { name: string; email: string } }
    ).user;
    const refresh = useCallback(async () => {
        const next = await api('/api/workspace');
        setData(next);
    }, []);
    const needsPolling = data.businesses.some(
        (b) =>
            ['processing', 'awaiting_review'].includes(b.website.generation_status) ||
            b.sources.some((s) => ['pending', 'processing'].includes(s.status)),
    );
    useEffect(() => {
        if (!needsPolling) return;
        const timer = window.setInterval(() => {
            refresh().catch(() => {});
        }, 3500);
        return () => clearInterval(timer);
    }, [needsPolling, refresh]);
    useEffect(() => {
        const handler = (e: BeforeUnloadEvent) => {
            if (dirty) e.preventDefault();
        };
        window.addEventListener('beforeunload', handler);
        return () => window.removeEventListener('beforeunload', handler);
    }, [dirty]);
    async function run(action: () => Promise<unknown>) {
        setBusy(true);
        try {
            const result = (await action()) as { message?: string };
            await refresh();
            if (result?.message) toast.success(result.message);
        } catch (e) {
            toast.error((e as Error).message, { duration: 7000 });
        } finally {
            setBusy(false);
        }
    }
    function navigate(next: string, id: number | null = selectedId, template?: string) {
        const action = () => {
            if (next === 'new') setNewTemplate(template);
            setView(next);
            setSelectedId(id);
            setMobileNav(false);
            setDirty(false);
        };
        if (dirty) setPendingNav(() => action);
        else action();
    }
    const selected = data.businesses.find((b) => b.id === selectedId);
    const facts = data.businesses.flatMap((b) => b.facts);
    const pending = facts.filter((f) => f.status === 'pending').length;
    const published = data.businesses.filter(
        (b) => b.website.status === 'published',
    ).length;
    const projects = data.businesses.filter(
        (b) =>
            b.name.toLowerCase().includes(query.toLowerCase()) &&
            (filter === 'all' || b.website.status === filter),
    );
    const title =
        view === 'overview'
            ? 'Overview'
            : view === 'websites'
              ? 'My websites'
              : view === 'templates'
                ? 'Templates'
                : view === 'verification'
                  ? 'Fact verification'
                  : view === 'settings'
                    ? 'Workspace settings'
                    : view === 'new'
                      ? 'New website'
                      : selected?.name || 'Workspace';
    return (
        <div className="sitecraft-app">
            <Head title={title} />
            <aside className={`app-sidebar ${mobileNav ? 'nav-open' : ''}`}>
                <a className="app-logo" href="/dashboard">
                    <span>
                        <Layers />
                    </span>
                    sitecraft<span className="logo-period">.</span>
                </a>
                <div className="workspace-label">
                    <span className="workspace-avatar">
                        {user.name.slice(0, 1)}
                    </span>
                    <div>
                        <b>My workspace</b>
                        <small>Personal workspace</small>
                    </div>
                    <ChevronDown size={15} />
                </div>
                <span className="nav-label">WORKSPACE</span>
                <nav>
                    {[
                        ['overview', 'Overview', LayoutDashboard],
                        ['websites', 'My websites', Globe2],
                        ['templates', 'Templates', PanelsTopLeft],
                        ['verification', 'Fact verification', ShieldCheck],
                    ].map(([id, label, Icon]) => {
                        const I = Icon as typeof LayoutDashboard;
                        return (
                            <button
                                key={id as string}
                                className={view === id ? 'active' : ''}
                                onClick={() => navigate(id as string)}
                            >
                                <I />
                                {label as string}
                                {id === 'verification' && pending > 0 && (
                                    <span className="nav-count">{pending}</span>
                                )}
                            </button>
                        );
                    })}
                </nav>
                <div className="sidebar-guide">
                    <div className="guide-symbol">
                        <Sparkles />
                    </div>
                    <h3>A little guidance?</h3>
                    <p>Your first website is closer than you think.</p>
                    <button onClick={() => setHelp(true)}>
                        <BookOpen size={15} />
                        Explore the quick start
                    </button>
                </div>
                <div className="sidebar-bottom">
                    <button onClick={() => setHelp(true)}>
                        <CircleHelp />
                        Help & getting started
                    </button>
                    <button
                        className={view === 'settings' ? 'active' : ''}
                        onClick={() => navigate('settings')}
                    >
                        <Settings2 />
                        Settings
                    </button>
                    <div className="user-profile">
                        <div className="user-avatar">
                            {user.name
                                .split(' ')
                                .map((n) => n[0])
                                .slice(0, 2)
                                .join('')}
                        </div>
                        <div>
                            <b>{user.name}</b>
                            <small>Personal account</small>
                        </div>
                        <button
                            aria-label="Log out"
                            onClick={() => {
                                if (dirty) {
                                    setPendingNav(() => () => {
                                        api('/logout', 'POST', {}).then(() =>
                                            window.location.assign('/login'),
                                        );
                                    });
                                } else
                                    api('/logout', 'POST', {}).then(() =>
                                        window.location.assign('/login'),
                                    );
                            }}
                        >
                            <LogOut size={17} />
                        </button>
                    </div>
                </div>
            </aside>
            {mobileNav && (
                <button
                    className="nav-backdrop"
                    aria-label="Close navigation"
                    onClick={() => setMobileNav(false)}
                />
            )}
            <div className="app-body">
                <header className="app-topbar">
                    <button
                        className="mobile-menu"
                        aria-label="Open navigation"
                        onClick={() => setMobileNav(!mobileNav)}
                    >
                        <Menu />
                    </button>
                    <div className="breadcrumb">
                        Workspace <span>/</span>
                        <b>{title}</b>
                    </div>
                    <div className="topbar-right">
                        <span className="private-workspace">
                            <ShieldCheck size={15} />
                            Your private workspace
                        </span>
                        <button
                            aria-label="Open quick start"
                            onClick={() => setHelp(true)}
                        >
                            <CircleHelp size={19} />
                        </button>
                        <span className="topbar-avatar">
                            {user.name.slice(0, 1)}
                        </span>
                    </div>
                </header>
                <main
                    className={
                        view === 'editor' ? 'app-main main-editor' : 'app-main'
                    }
                >
                    {user.email === 'demo@sitecraft.test' && (
                        <div className="demo-notice">
                            Demo workspace · These businesses and their details
                            are fictional interview examples.
                        </div>
                    )}
                    {['overview', 'websites'].includes(view) && (
                        <>
                            <div className="page-heading dashboard-heading">
                                <div>
                                    <span className="eyebrow">
                                        A LITTLE INSPIRATION. A BIG NEXT STEP.
                                    </span>
                                    <h1>
                                        {view === 'overview'
                                            ? `Welcome back, ${user.name.split(' ')[0]}.`
                                            : 'Your ideas, out in the world.'}
                                    </h1>
                                    <p>
                                        Beautiful websites start with your
                                        story. Let’s bring yours to life.
                                    </p>
                                </div>
                                <Button onClick={() => navigate('new')}>
                                    <Plus />
                                    Create a website
                                </Button>
                            </div>
                            {view === 'overview' && (
                                <div className="welcome-banner">
                                    <div className="welcome-copy">
                                        <div className="welcome-kicker">
                                            <Sparkles size={15} />
                                            YOUR BUSINESS, REIMAGINED
                                        </div>
                                        <h2>
                                            From business details
                                            <br />
                                            to a beautiful website.
                                        </h2>
                                        <p>
                                            Add your sources. Confirm the facts.
                                            <br />
                                            Let AI help you tell your story.
                                        </p>
                                        <Button onClick={() => navigate('new')}>
                                            <Plus />
                                            Build something great
                                        </Button>
                                        <span className="banner-footnote">
                                            <ShieldCheck size={14} />
                                            Grounded in your facts. Designed for
                                            you.
                                        </span>
                                    </div>
                                    <div className="banner-illustration">
                                        <div className="float-badge verified-float">
                                            <span>
                                                <Check size={16} />
                                            </span>
                                            <div>
                                                <b>Facts first. Always.</b>
                                                <small>
                                                    Content you can stand behind
                                                </small>
                                            </div>
                                        </div>
                                        <div className="mini-browser">
                                            <div className="mini-browser-bar">
                                                <i />
                                                <i />
                                                <i />
                                                <span>your next big thing</span>
                                            </div>
                                            <div className="mini-site-nav">
                                                <b>the everyday studio</b>
                                                <span>
                                                    Our story&nbsp;&nbsp;
                                                    Collection
                                                </span>
                                            </div>
                                            <div className="mini-site-hero">
                                                <div>
                                                    <span>
                                                        THOUGHTFULLY YOURS
                                                    </span>
                                                    <h3>
                                                        Good things.
                                                        <br />
                                                        Beautifully made.
                                                    </h3>
                                                    <p>
                                                        A new chapter for your
                                                        business.
                                                    </p>
                                                    <b className="mini-cta">
                                                        Explore the collection
                                                    </b>
                                                </div>
                                                <div className="mini-art">
                                                    <BrandArt theme="bakery" />
                                                </div>
                                            </div>
                                            <div className="mini-bottom">
                                                <span />
                                                <span />
                                                <span />
                                            </div>
                                        </div>
                                        <div className="float-badge ai-float">
                                            <Sparkles />
                                            <span>
                                                A little AI. A lot of you.
                                            </span>
                                        </div>
                                        <span className="decor-star">✧</span>
                                    </div>
                                </div>
                            )}
                            <div className="stats-grid">
                                {[
                                    [
                                        Globe2,
                                        'Total websites',
                                        data.businesses.length,
                                        'Your ideas taking shape',
                                        'violet',
                                    ],
                                    [
                                        ExternalLink,
                                        'Published websites',
                                        published,
                                        'Ready for the world',
                                        'green',
                                    ],
                                    [
                                        ShieldCheck,
                                        'Verified facts',
                                        facts.filter(
                                            (f) => f.status === 'confirmed',
                                        ).length,
                                        'A foundation you can trust',
                                        'blue',
                                    ],
                                    [
                                        Clock3,
                                        'Needs your review',
                                        pending,
                                        pending
                                            ? 'A few details to confirm'
                                            : 'All caught up. Nicely done.',
                                        'amber',
                                    ],
                                ].map(
                                    ([Icon, label, value, subtitle, color]) => {
                                        const I = Icon as typeof Globe2;
                                        return (
                                            <div
                                                className="stat-card"
                                                key={label as string}
                                            >
                                                <div
                                                    className={`stat-icon ${color}`}
                                                >
                                                    <I />
                                                </div>
                                                <div>
                                                    <span>
                                                        {label as string}
                                                    </span>
                                                    <strong>
                                                        {value as number}
                                                    </strong>
                                                    <small>
                                                        {subtitle as string}
                                                    </small>
                                                </div>
                                            </div>
                                        );
                                    },
                                )}
                            </div>
                            <div className="section-heading project-list-heading">
                                <div>
                                    <h2>
                                        Your websites{' '}
                                        <span className="count-pill">
                                            {data.businesses.length}
                                        </span>
                                    </h2>
                                    <p className="muted">
                                        Little ideas, made real.
                                    </p>
                                </div>
                                <div className="project-filters">
                                    <div className="search-input">
                                        <Search />
                                        <Input
                                            aria-label="Search websites"
                                            value={query}
                                            onChange={(e) =>
                                                setQuery(e.target.value)
                                            }
                                            placeholder="Search websites…"
                                        />
                                    </div>
                                    <label className="filter-select">
                                        <SlidersHorizontal size={15} />
                                        <select
                                            aria-label="Website status"
                                            value={filter}
                                            onChange={(e) =>
                                                setFilter(e.target.value)
                                            }
                                        >
                                            <option value="all">
                                                All websites
                                            </option>
                                            <option value="draft">
                                                Drafts
                                            </option>
                                            <option value="published">
                                                Published
                                            </option>
                                        </select>
                                    </label>
                                </div>
                            </div>
                            <div className="projects-grid">
                                {projects.map((b) => (
                                    <ProjectCard
                                        key={b.id}
                                        business={b}
                                        onEdit={() => navigate(b.website.sections.length ? 'editor' : 'evidence', b.id)}
                                        onDelete={() => setDeleteTarget(b)}
                                        onReview={() =>
                                            navigate('evidence', b.id)
                                        }
                                    />
                                ))}
                                <button
                                    className="new-project-card"
                                    onClick={() => navigate('new')}
                                >
                                    <span>
                                        <Plus />
                                    </span>
                                    <h3>Your next great idea</h3>
                                    <p>
                                        Start a new website.
                                        <br />
                                        Make something that feels like you.
                                    </p>
                                    <b>Create a website</b>
                                </button>
                            </div>
                            {!projects.length && data.businesses.length > 0 && (
                                <p className="muted">
                                    No websites match these filters.
                                </p>
                            )}
                            <div className="dashboard-footer">
                                <ShieldCheck />
                                <span>
                                    Real business. Real facts. A website that’s
                                    truly yours.
                                </span>
                                <button onClick={() => setHelp(true)}>
                                    How Sitecraft works
                                </button>
                            </div>
                        </>
                    )}
                    {view === 'new' && (
                        <NewBusiness
                            template={newTemplate}
                            onCancel={() => navigate('overview')}
                            onCreated={async (id) => {
                                await refresh();
                                navigate('evidence', id);
                                toast.success(
                                    'Your business workspace is ready.',
                                );
                            }}
                        />
                    )}
                    {view === 'evidence' && selected && (
                        <Evidence
                            business={selected}
                            integrations={data.integrations}
                            run={run}
                            busy={busy}
                            onEdit={() => navigate('editor')}
                            onDelete={() => setDeleteTarget(selected)}
                        />
                    )}
                    {view === 'editor' && selected && (
                        <Editor
                            key={selected.id}
                            business={selected}
                            run={run}
                            busy={busy}
                            aiReady={data.integrations.gemini}
                            onEvidence={() => navigate('evidence')}
                            onDelete={() => setDeleteTarget(selected)}
                            onDirty={setDirty}
                        />
                    )}
                    {view === 'verification' && (
                        <>
                            <div className="page-heading">
                                <span className="eyebrow">
                                    CONFIDENCE IN EVERY DETAIL
                                </span>
                                <h1>A website built on what’s true.</h1>
                                <p>
                                    Review evidence and resolve differences
                                    before anything goes live.
                                </p>
                            </div>
                            <div className="verification-banner">
                                <div className="icon-tile">
                                    <ShieldCheck />
                                </div>
                                <div>
                                    <h3>
                                        {pending
                                            ? `${pending} facts are waiting for you`
                                            : 'You’re all caught up'}
                                    </h3>
                                    <p>
                                        Select a business to inspect its facts
                                        and source history.
                                    </p>
                                </div>
                            </div>
                            {data.businesses.map((b) => (
                                <button
                                    className="business-review-row panel"
                                    key={b.id}
                                    onClick={() => navigate('evidence', b.id)}
                                >
                                    <div className="icon-tile">
                                        <Globe2 />
                                    </div>
                                    <div>
                                        <h3>{b.name}</h3>
                                        <p>
                                            {
                                                b.facts.filter(
                                                    (f) =>
                                                        f.status ===
                                                        'confirmed',
                                                ).length
                                            }{' '}
                                            confirmed · {b.sources.length}{' '}
                                            sources
                                        </p>
                                    </div>
                                    <span
                                        className={`badge ${b.facts.some((f) => f.status === 'pending') ? 'badge-pending' : 'badge-confirmed'}`}
                                    >
                                        {
                                            b.facts.filter(
                                                (f) => f.status === 'pending',
                                            ).length
                                        }{' '}
                                        to review
                                    </span>
                                    <span className="text-link">
                                        Review facts
                                    </span>
                                </button>
                            ))}
                            {!data.businesses.length && (
                                <div className="empty-state">
                                    <ShieldCheck />
                                    <h3>Start with your first business</h3>
                                    <Button onClick={() => navigate('new')}>
                                        Create a website
                                    </Button>
                                </div>
                            )}
                        </>
                    )}
                    {view === 'templates' && (
                        <>
                            <div className="page-heading">
                                <span className="eyebrow">
                                    A STARTING POINT, NOT A LIMIT
                                </span>
                                <h1>Find your kind of beautiful.</h1>
                                <p>
                                    Choose a starting design for your website.
                                </p>
                            </div>
                            <div className="templates-grid">
                                {templates.map(([id, name, style, text, headline]) => (
                                    <article
                                        className="template-card panel"
                                        key={id}
                                    >
                                        <div
                                            className={`template-preview theme-${id}`}
                                        >
                                            <div className="template-preview-nav">
                                                {name}
                                                <span>
                                                    About&nbsp;&nbsp; Contact
                                                </span>
                                            </div>
                                            <h3>
                                                {headline}
                                            </h3>
                                            <BrandArt theme={id} />
                                        </div>
                                        <div className="template-card-bottom">
                                            <span className="eyebrow">
                                                {style}
                                            </span>
                                            <h2>{name}</h2>
                                            <p>{text}</p>
                                            <Button
                                                variant="outline"
                                                onClick={() => navigate('new', null, id)}
                                            >
                                                Use this template
                                            </Button>
                                        </div>
                                    </article>
                                ))}
                            </div>
                            <div className="quiet-note">
                                <Layers />
                                Switch designs anytime in the editor. Your
                                content and facts stay with you.
                            </div>
                        </>
                    )}
                    {view === 'settings' && (
                        <>
                            <div className="page-heading">
                                <span className="eyebrow">
                                    BEHIND THE SCENES
                                </span>
                                <h1>Your workspace, connected.</h1>
                                <p>
                                    Manage your account and check the services
                                    that power your websites.
                                </p>
                            </div>
                            <div className="settings-grid">
                                <section className="panel settings-card">
                                    <h2>Account</h2>
                                    <label>
                                        Name
                                        <Input value={user.name} readOnly />
                                    </label>
                                    <label>
                                        Email
                                        <Input value={user.email} readOnly />
                                    </label>
                                    <Button variant="outline" asChild>
                                        <a href="/settings/profile">
                                            Manage account & security
                                        </a>
                                    </Button>
                                </section>
                                <section className="panel settings-card">
                                    <h2>Connected services</h2>
                                    {[
                                        [
                                            'Gemini',
                                            'Website content generation',
                                            data.integrations.gemini,
                                        ],
                                        [
                                            'Tavily',
                                            'Business search & page extraction',
                                            data.integrations.tavily,
                                        ],
                                    ].map(([name, text, ready]) => (
                                        <div
                                            className="integration-row"
                                            key={name as string}
                                        >
                                            <div className="icon-tile">
                                                <Sparkles />
                                            </div>
                                            <div>
                                                <b>{name as string}</b>
                                                <p>{text as string}</p>
                                            </div>
                                            <span
                                                className={`badge ${ready ? 'badge-confirmed' : ''}`}
                                            >
                                                {ready
                                                    ? 'Configured'
                                                    : 'Not configured'}
                                            </span>
                                        </div>
                                    ))}
                                    <p className="field-help">
                                        API keys stay on the server. Set
                                        GEMINI_API_KEY and TAVILY_API_KEY in
                                        .env, then restart the queue worker. A
                                        configured key still needs valid
                                        provider access and quota.
                                    </p>
                                </section>
                            </div>
                        </>
                    )}
                </main>
            </div>
            <Dialog open={help} onOpenChange={setHelp}>
                <DialogContent className="sitecraft-dialog">
                    <DialogHeader>
                        <div className="icon-tile">
                            <Sparkles />
                        </div>
                        <DialogTitle>
                            From first idea to live website
                        </DialogTitle>
                        <DialogDescription>
                            Your quick guide to Sitecraft.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="help-steps">
                        {[
                            [
                                'Add your business',
                                'A name is enough to start. City, notes, documents and images add context.',
                            ],
                            [
                                'Review your sources',
                                'Choose matching businesses, confirm facts and resolve conflicts. Unknown information stays empty.',
                            ],
                            [
                                'Make it yours',
                                'Generate with Gemini or build manually. Edit sections, choose images and try a different design.',
                            ],
                            [
                                'Publish with confidence',
                                'Save, review and publish a snapshot. Future draft edits never affect your live site.',
                            ],
                        ].map(([heading, text]) => (
                            <div key={heading}>
                                <Check />
                                <div>
                                    <h3>{heading}</h3>
                                    <p>{text}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                    <Button
                        onClick={() => {
                            setHelp(false);
                            navigate('new');
                        }}
                    >
                        Create your website
                    </Button>
                </DialogContent>
            </Dialog>
            <Dialog open={!!deleteTarget} onOpenChange={open => { if (!open && !busy) setDeleteTarget(null); }}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete {deleteTarget?.name}?</DialogTitle>
                        <DialogDescription>This permanently removes the website, its public link, draft, published versions, sources and uploaded files.</DialogDescription>
                    </DialogHeader>
                    <div className="form-actions">
                        <Button variant="outline" disabled={busy} onClick={() => setDeleteTarget(null)}>Cancel</Button>
                        <Button variant="destructive" disabled={busy} onClick={() => {
                            if (!deleteTarget) return;
                            void run(async () => {
                                const result = await api(`/api/businesses/${deleteTarget.id}`, 'DELETE');
                                if (selectedId === deleteTarget.id) {
                                    setDirty(false); setView('overview'); setSelectedId(null);
                                }
                                setDeleteTarget(null);
                                return result;
                            });
                        }}>{busy ? 'Deleting…' : 'Delete website'}</Button>
                    </div>
                </DialogContent>
            </Dialog>
            <Dialog
                open={!!pendingNav}
                onOpenChange={(open) => !open && setPendingNav(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Leave unsaved changes?</DialogTitle>
                        <DialogDescription>
                            Your latest editor changes haven’t been saved. Stay
                            here to save them, or discard them and continue.
                        </DialogDescription>
                    </DialogHeader>
                    <Button
                        variant="outline"
                        onClick={() => setPendingNav(null)}
                    >
                        Keep editing
                    </Button>
                    <Button
                        onClick={() => {
                            pendingNav?.();
                            setDirty(false);
                            setPendingNav(null);
                        }}
                    >
                        Discard changes
                    </Button>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function ProjectCard({
    business: b,
    onEdit,
    onReview,
    onDelete,
}: {
    business: Business;
    onEdit: () => void;
    onReview: () => void;
    onDelete: () => void;
}) {
    const pending = b.facts.filter((f) => f.status === 'pending').length;
    const hero = b.website.sections.find((s) => s.section_type === 'hero');
    return (
        <article className="project-card">
            <button
                className={`project-preview project-${b.website.theme}`}
                onClick={onEdit}
                aria-label={`Edit ${b.name}`}
            >
                <div className="project-browser">
                    <span />
                    <span />
                    <span />
                    <i>{b.name.toLowerCase().replaceAll(' ', '')}</i>
                </div>
                <div className="project-mini-nav">
                    <b><img src={businessLogo({ ...b, accent: b.website.accent })} alt="" width={12} height={12} />{b.name}</b>
                    <span>Our story&nbsp; · &nbsp;Collection</span>
                </div>
                <div className="project-mini-hero">
                    <div>
                        <small>
                            {b.category.toUpperCase()} ·{' '}
                            {b.city || 'YOUR BUSINESS'}
                        </small>
                        <h3>
                            {hero?.content_json.heading ||
                                'Your next chapter starts here.'}
                        </h3>
                        <span className="project-mini-button">
                            Discover more
                        </span>
                    </div>
                    <BrandArt theme={b.website.theme} />
                </div>
            </button>
            <div className="project-details">
                <div className="project-title">
                    <h3>{b.name}</h3>
                    <span
                        className={`badge ${b.website.status === 'published' ? 'badge-confirmed' : ''}`}
                    >
                        {b.website.status === 'published'
                            ? 'Published'
                            : 'Draft'}
                    </span>
                </div>
                <p>
                    {b.city || 'Your business'} <span>·</span>{' '}
                    <span className="capitalize">{b.category}</span>
                </p>
                <div className="project-facts">
                    <ShieldCheck size={14} />
                    <span>
                        {b.facts.filter((f) => f.status === 'confirmed').length}{' '}
                        verified facts
                    </span>
                    {pending > 0 && (
                        <button onClick={onReview}>{pending} to review</button>
                    )}
                </div>
                <div className="project-bottom">
                    <button onClick={onEdit}>
                        <Pencil size={14} />
                        {b.website.sections.length ? 'Edit website' : 'View draft progress'}
                    </button>
                    <button onClick={onReview}>Sources & facts</button>
                    <button className="delete-site-action" onClick={onDelete}>Delete website</button>
                    {b.website.status === 'published' && (
                        <a
                            href={`/sites/${b.website.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`View ${b.name}`}
                        >
                            <ExternalLink size={15} />
                        </a>
                    )}
                </div>
            </div>
        </article>
    );
}

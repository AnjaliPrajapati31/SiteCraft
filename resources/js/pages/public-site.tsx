import { useEffect } from 'react';
import { businessLogo } from '@/components/sitecraft/business-logo';
import { Head } from '@inertiajs/react';
import SiteRenderer from '@/components/sitecraft/site-renderer';
import type { Snapshot } from '@/types/sitecraft';
export default function PublicSite({
    snapshot,
    preview,
}: {
    snapshot: Snapshot;
    preview: boolean;
}) {
    const logo = businessLogo(snapshot);
    useEffect(() => {
        const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
        if (!icon) return;
        const previous = icon.href;
        icon.href = logo;
        return () => { icon.href = previous; };
    }, [logo]);
    return (
        <>
            <Head title={snapshot.name}>
                {preview && <meta name="robots" content="noindex,nofollow" />}
                <meta
                    name="description"
                    content={
                        snapshot.sections.find((s) => s.section_type === 'hero')
                            ?.content_json.description || snapshot.name
                    }
                />
            </Head>
            {preview && (
                <div className="preview-notice">
                    Draft preview · Only visible to you{' '}
                    <a href="/dashboard">Back to workspace</a>
                </div>
            )}
            <SiteRenderer snapshot={snapshot} />
        </>
    );
}

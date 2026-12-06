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

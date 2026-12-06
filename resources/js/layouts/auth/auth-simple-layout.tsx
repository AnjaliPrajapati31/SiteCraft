import { Link } from '@inertiajs/react';
import { Layers } from 'lucide-react';
import { BrandArt } from '@/components/sitecraft/site-renderer';
import type { AuthLayoutProps } from '@/types';
export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <div className="auth-scene">
            <aside className="auth-story">
                <Link href="/" className="app-logo">
                    <span>
                        <Layers />
                    </span>
                    sitecraft<span className="logo-period">.</span>
                </Link>
                <div>
                    <h2>
                        A little inspiration.
                        <br />A beautiful beginning.
                    </h2>
                    <p>
                        Your business deserves a website that feels like you.
                        Let’s make it happen.
                    </p>
                </div>
                <BrandArt theme="bakery" />
                <small>
                    Real business. Real facts. Your story, beautifully told.
                </small>
            </aside>
            <main className="auth-form-area">
                <div className="auth-form-inner">
                    <h1>{title || 'Welcome to Sitecraft'}</h1>
                    {description && <p>{description}</p>}
                    {children}
                </div>
            </main>
        </div>
    );
}

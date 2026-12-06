import { Head, Link } from '@inertiajs/react';
import { Layers, ShieldCheck, Sparkles, Pencil, Globe2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BrandArt } from '@/components/sitecraft/site-renderer';
export default function Welcome() {
    return (
        <div className="landing">
            <Head title="Your business. Beautifully online." />
            <nav className="landing-nav">
                <Link href="/" className="app-logo">
                    <span>
                        <Layers />
                    </span>
                    sitecraft<span className="logo-period">.</span>
                </Link>
                <div>
                    <Link href="/login">Log in</Link>
                    <Button variant="outline" asChild>
                        <Link href="/register">Get started</Link>
                    </Button>
                </div>
            </nav>
            <main className="landing-hero">
                <div>
                    <span className="eyebrow">YOUR BUSINESS HAS A STORY</span>
                    <h1>
                        Give it a place
                        <br />
                        to <em>shine.</em>
                    </h1>
                    <p>
                        Turn your business details into a beautiful, editable
                        website. Built with AI. Grounded in your facts.
                        Unmistakably you.
                    </p>
                    <Button asChild>
                        <Link href="/register">
                            <Sparkles size={17} />
                            Create your website
                        </Link>
                    </Button>
                    <div className="quiet-note">
                        <ShieldCheck />
                        You review every fact before it goes live.
                    </div>
                </div>
                <div className="landing-visual">
                    <div className="landing-window">
                        <header>A LITTLE PREVIEW OF WHAT’S POSSIBLE</header>
                        <div>
                            <span className="eyebrow">YOUR NEXT CHAPTER</span>
                            <h2>
                                Something wonderful
                                <br />
                                starts here.
                            </h2>
                            <BrandArt theme="bakery" />
                        </div>
                    </div>
                </div>
            </main>
            <div className="landing-proof">
                <span>
                    <ShieldCheck />
                    Facts you can trust
                </span>
                <span>
                    <Sparkles />
                    AI with a thoughtful touch
                </span>
                <span>
                    <Pencil />
                    Every section, yours to edit
                </span>
                <span>
                    <Globe2 />
                    Your own public website
                </span>
            </div>
        </div>
    );
}

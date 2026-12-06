import { useState, type FormEvent } from 'react';
import { Sparkles, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { templates } from './templates';
import { api } from './api';
export default function NewBusiness({
    template,
    onCreated,
    onCancel,
}: {
    template?: string;
    onCreated: (id: number) => void;
    onCancel: () => void;
}) {

    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    async function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setBusy(true);
        setError('');
        const values = new FormData(e.currentTarget);
        values.set('ai_first', '1');
        const profiles = String(values.get('profiles') || '').split(/\s+/).filter(Boolean);
        values.delete('profiles');
        profiles.forEach(url => values.append('social_urls[]', url));
        const files = values.getAll('files[]').filter(file => file instanceof File && file.name);
        if (!files.length) values.delete('files[]');
        if (files.length > 10) {
            setError('Choose up to 10 files per upload.');
            setBusy(false);
            return;
        }
        try {
            const result = await api('/api/businesses', 'POST', values);
            onCreated(result.id);
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <div className="onboarding">
            <div className="page-heading">
                <span className="eyebrow">YOUR NEXT CHAPTER</span>
                <h1>Let’s bring your business online.</h1>
                <p>
                    A few details are all it takes to get started. Add the rest
                    as you go.
                </p>
            </div>
            <div className="onboarding-grid">
                <form className="panel onboarding-form" onSubmit={submit}>
                    <h2>Tell us about your business</h2>
                    <p className="muted">
                        Start with what you know. We’ll keep unknown details
                        empty.
                    </p>
                    <label>
                        Business name
                        <Input
                            name="name"
                            placeholder="e.g. Sweet Crumbs"
                            maxLength={160}
                        />
                    </label>
                    <label>
                        City <span className="optional">Optional</span>
                        <Input
                            name="city"
                            placeholder="e.g. Mumbai"
                            maxLength={160}
                        />
                    </label>
                    <label>Business category
                        <Input name="category" maxLength={160} placeholder="e.g. Physiotherapy clinic" />
                    </label>
                    <label>Website template
                        <select name="theme" defaultValue={template || 'fiesta'}>
                            {templates.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                        </select>
                    </label>
                    <label>Social media links
                        <textarea name="profiles" rows={2} placeholder="One profile URL per line" />
                    </label>
                    <label>Google Business listing
                        <Input name="listing_url" type="url" maxLength={2000} placeholder="Paste your Google Maps listing URL" />
                    </label>
                    <label>Documents and photos
                        <input name="files[]" multiple type="file" accept=".pdf,.jpg,.jpeg,.png,.csv,.txt" aria-describedby="file-help" />
                    </label>
                    <p id="file-help" className="field-help">Choose up to 10 menus, price lists or photos. PDF, JPG, PNG, CSV or TXT, up to 10 MB each.</p>
                    <label>
                        Anything else we should know?{' '}
                        <span className="optional">Optional</span>
                        <textarea
                            name="notes"
                            placeholder="Your products, services, story or contact details…"
                            rows={4}
                            maxLength={20000}
                        />
                    </label>

                    {error && (
                        <div className="error-box" role="alert">
                            {error}
                        </div>
                    )}
                    <div className="form-actions">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onCancel}
                        >
                            Cancel
                        </Button>
                        <Button disabled={busy}>
                            {busy ? 'Creating…' : 'Create AI draft'}
                        </Button>
                    </div>
                </form>
                <aside>
                    <div className="onboarding-note">
                        <div className="icon-tile">
                            <Sparkles />
                        </div>
                        <h2>
                            Your business.
                            <br />
                            Beautifully told.
                        </h2>
                        <p>
                            From a handful of details to a website that feels
                            like you.
                        </p>
                        <ol>
                            <li>
                                <b>Add your sources</b>
                                <span>
                                    Documents, links and your own knowledge.
                                </span>
                            </li>
                            <li>
                                <b>Confirm what’s true</b>
                                <span>
                                    Review facts and resolve any differences.
                                </span>
                            </li>
                            <li>
                                <b>Make it yours</b>
                                <span>
                                    Generate, refine and publish with
                                    confidence.
                                </span>
                            </li>
                        </ol>
                    </div>
                    <div className="quiet-note">
                        <Check />
                        Your draft stays private until you publish.
                    </div>
                </aside>
            </div>
        </div>
    );
}

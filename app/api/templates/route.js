import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/verify-token';

// Lists and creates WhatsApp message templates through Meta's
// Message Templates API. Needs two server env vars in Vercel:
//   WHATSAPP_BUSINESS_ACCOUNT_ID  (the WABA id, not the phone number id)
//   WHATSAPP_ACCESS_TOKEN         (system user token with whatsapp_business_management)
// Docs: https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-management

const GRAPH = 'https://graph.facebook.com/v23.0';

function config() {
    const waba = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID;
    const token = process.env.WHATSAPP_ACCESS_TOKEN;
    if (!waba || !token) return null;
    return { waba, token };
}

function notConfigured() {
    return NextResponse.json(
        { error: 'not_configured', message: 'Add WHATSAPP_BUSINESS_ACCOUNT_ID and WHATSAPP_ACCESS_TOKEN in Vercel.' },
        { status: 503 },
    );
}

function simplify(t) {
    const part = (type) => (t.components || []).find((c) => c.type === type);
    return {
        id: t.id,
        name: t.name,
        language: t.language,
        status: t.status,
        category: t.category,
        rejectedReason: t.rejected_reason && t.rejected_reason !== 'NONE' ? t.rejected_reason : null,
        header: part('HEADER')?.format === 'TEXT' ? part('HEADER').text : null,
        body: part('BODY')?.text || '',
        footer: part('FOOTER')?.text || null,
        buttons: (part('BUTTONS')?.buttons || []).map((b) => b.text),
    };
}

export async function GET(request) {
    const { error } = await requireUser(request);
    if (error) return error;
    const cfg = config();
    if (!cfg) return notConfigured();

    const templates = [];
    let url = `${GRAPH}/${cfg.waba}/message_templates?fields=id,name,language,status,category,components,rejected_reason&limit=100`;
    try {
        for (let page = 0; url && page < 10; page++) {
            const res = await fetch(url, { headers: { Authorization: `Bearer ${cfg.token}` }, cache: 'no-store' });
            const data = await res.json();
            if (!res.ok) {
                return NextResponse.json({ error: data.error?.message || 'Meta request failed' }, { status: 502 });
            }
            templates.push(...(data.data || []).map(simplify));
            url = data.paging?.next || null;
        }
        return NextResponse.json({ templates });
    } catch (err) {
        console.error('List templates failed:', err);
        return NextResponse.json({ error: 'Could not reach Meta' }, { status: 502 });
    }
}

const NAME_RE = /^[a-z0-9_]{1,512}$/;
const VAR_RE = /\{\{\s*([a-z_][a-z0-9_]*)\s*\}\}/g;

export async function POST(request) {
    const { error } = await requireUser(request);
    if (error) return error;
    const cfg = config();
    if (!cfg) return notConfigured();

    const input = await request.json();
    const name = String(input.name || '');
    const language = String(input.language || '');
    const category = String(input.category || '');
    const body = String(input.body || '').trim();
    const header = String(input.header || '').trim();
    const footer = String(input.footer || '').trim();
    const buttons = (Array.isArray(input.buttons) ? input.buttons : []).map((b) => String(b).trim()).filter(Boolean);
    const examples = input.examples || {};

    if (!NAME_RE.test(name)) return NextResponse.json({ error: 'Name: lowercase letters, numbers and _ only.' }, { status: 400 });
    if (!['en', 'ar'].includes(language)) return NextResponse.json({ error: 'Pick English or Arabic.' }, { status: 400 });
    if (!['UTILITY', 'MARKETING'].includes(category)) return NextResponse.json({ error: 'Pick a category.' }, { status: 400 });
    if (!body || body.length > 1024) return NextResponse.json({ error: 'Message must be 1 to 1024 characters.' }, { status: 400 });
    if (header.length > 60) return NextResponse.json({ error: 'Title must be 60 characters or less.' }, { status: 400 });
    if (footer.length > 60) return NextResponse.json({ error: 'Footer must be 60 characters or less.' }, { status: 400 });
    if (buttons.length > 3 || buttons.some((b) => b.length > 25)) {
        return NextResponse.json({ error: 'Up to 3 buttons, 25 characters each.' }, { status: 400 });
    }

    const vars = [...new Set([...body.matchAll(VAR_RE)].map((m) => m[1]))];
    const bodyComponent = { type: 'BODY', text: body };
    if (vars.length) {
        bodyComponent.example = {
            body_text_named_params: vars.map((v) => ({ param_name: v, example: String(examples[v] || v) })),
        };
    }

    const components = [];
    if (header) components.push({ type: 'HEADER', format: 'TEXT', text: header });
    components.push(bodyComponent);
    if (footer) components.push({ type: 'FOOTER', text: footer });
    if (buttons.length) components.push({ type: 'BUTTONS', buttons: buttons.map((text) => ({ type: 'QUICK_REPLY', text })) });

    try {
        const res = await fetch(`${GRAPH}/${cfg.waba}/message_templates`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                language,
                category,
                ...(vars.length ? { parameter_format: 'NAMED' } : {}),
                components,
            }),
        });
        const data = await res.json();
        if (!res.ok) {
            const msg = data.error?.error_user_msg || data.error?.message || 'Meta refused the template';
            return NextResponse.json({ error: msg }, { status: 400 });
        }
        return NextResponse.json({ id: data.id, status: data.status, category: data.category });
    } catch (err) {
        console.error('Create template failed:', err);
        return NextResponse.json({ error: 'Could not reach Meta' }, { status: 502 });
    }
}

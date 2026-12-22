import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/verify-token';

export async function POST(request) {
    const { error: authError } = await requireUser(request);
    if (authError) return authError;

    try {
        const { phone, templateName, variables, order_number, languageCode } = await request.json();

        if (!phone || !templateName) {
            return NextResponse.json(
                { error: 'Phone and template name are required' },
                { status: 400 }
            );
        }

        const railwayUrl = process.env.RAILWAY_API_URL || 'https://wa-confirmation-automation-production.up.railway.app';
        const endpoint = `${railwayUrl}/api/send-template`;

        console.log('Sending template to Railway:', { phone, templateName });

        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                // The bot checks this token too, so only signed-in people can send.
                Authorization: request.headers.get('authorization'),
            },
            body: JSON.stringify({
                phone: phone.replace('+', ''),
                templateName: templateName,
                variables: variables || {},
                order_number: order_number,
                ...(languageCode ? { languageCode } : {})
            })
        });

        const responseText = await response.text();
        console.log('Railway response:', responseText);

        if (!response.ok) {
            return NextResponse.json(
                { error: `Railway API error: ${responseText}` },
                { status: response.status }
            );
        }

        const data = JSON.parse(responseText);
        return NextResponse.json({ success: true, data });
    } catch (error) {
        console.error('Error in send-template API:', error);
        return NextResponse.json(
            { error: error.message },
            { status: 500 }
        );
    }
}
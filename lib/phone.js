// One chat per person, however the number was typed.
// Some customers write +20 010... instead of +20 10... at checkout. WhatsApp
// delivers to the right number, so the reply comes back without the extra 0.

// Digits only, no "+", no extra 0 after the Egyptian country code.
export function phoneKey(raw) {
    return String(raw || '')
        .replace(/\D/g, '')
        .replace(/^200+(?=1\d{9}$)/, '20');
}

// Every way this number may be saved on older messages and links.
export function savedForms(phone) {
    const key = phoneKey(phone);
    const forms = /^201\d{9}$/.test(key) ? [key, `200${key.slice(2)}`] : [key];
    return forms.flatMap((f) => [f, `+${f}`]);
}

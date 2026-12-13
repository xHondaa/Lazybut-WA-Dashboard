'use client';

import { useMemo } from 'react';
import { Jiggicon } from 'jiggicons-react';
import { ICON_DATA } from './icon-data';

// Animated Jiggicons. The motion plays when the pointer enters (or keyboard
// focus reaches) the nearest button or link around the icon. Pass
// animate="none" for icons that only decorate a row or badge, so long lists
// don't wobble while the pointer moves over them. The library skips motion
// for people who ask for reduced motion.
export default function Icon({ name, size = 20, strokeWidth, animate = 'hover', className = '', ...rest }) {
    const base = ICON_DATA[name];
    const icon = useMemo(() => {
        if (!base || !strokeWidth) return base;
        const outline = base.svg.outline;
        return {
            ...base,
            svg: { outline: { ...outline, markup: outline.markup.replace(/stroke-width="[\d.]+"/g, `stroke-width="${strokeWidth}"`) } },
        };
    }, [base, strokeWidth]);
    if (!icon) return null;
    return <Jiggicon icon={icon} size={size} animate={animate} className={`shrink-0 ${className}`} {...rest} />;
}

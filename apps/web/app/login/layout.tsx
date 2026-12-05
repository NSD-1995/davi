import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { schoolMetadata, siteOrigin } from '../../lib/school-metadata';

export async function generateMetadata(): Promise<Metadata> { return schoolMetadata(await siteOrigin()); }
export default function LoginLayout({ children }: { children: ReactNode }) { return children; }

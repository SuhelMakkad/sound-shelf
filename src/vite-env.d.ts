/// <reference types="vite/client" />

interface ImportMetaEnv {
	/** GA4 measurement ID (G-…); analytics is off without one. */
	readonly VITE_GA_MEASUREMENT_ID?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}

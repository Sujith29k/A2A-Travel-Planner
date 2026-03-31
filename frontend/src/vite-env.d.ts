/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_API_URL: string;
    readonly VITE_REQUEST_TIMEOUT: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}

// Asset imports
declare module "*.svg" {
    const src: string;
    export default src;
}

declare module "*.png" {
    const src: string;
    export default src;
}

declare module "*.jpg" {
    const src: string;
    export default src;
}

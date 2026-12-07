/// <reference types="astro/client" />
declare namespace App {
  interface Locals {
    admin?: string;
  }
}

/** versão (hash) de cada ficheiro em public/images/social, definida em astro.config.mjs */
declare const __SOCIAL_V__: Record<string, string>;

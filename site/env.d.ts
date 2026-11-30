/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    /** Season shown by the page, set by the archive routes (/saisons/<year>/…). */
    season?: import('./lib/views.ts').SeasonView;
  }
}

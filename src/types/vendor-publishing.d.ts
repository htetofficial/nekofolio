declare module "pagedjs" {
  export class Previewer {
    constructor(options?: Record<string, unknown>);
    preview(
      content?: string | DocumentFragment | HTMLElement,
      stylesheets?: Array<string | Record<string, string>>,
      renderTo?: HTMLElement | null
    ): Promise<{ total: number; performance?: number; pages?: unknown[] }>;
  }
}

declare module "foliate-js/view.js" {
  export interface FoliateViewElement extends HTMLElement {
    open(book: File | Blob | string): Promise<void>;
    close(): void;
    prev(distance?: number): Promise<void>;
    next(distance?: number): Promise<void>;
    goTo(target: string | number): Promise<void>;
    book?: {
      metadata?: { title?: string | Record<string, string>; author?: unknown };
      toc?: Array<{ label: string; href: string; subitems?: Array<{ label: string; href: string }> }>;
    };
    renderer?: {
      setStyles?(css: string): void;
      next?(): Promise<void>;
      prev?(): Promise<void>;
    };
  }
  export function makeBook(file: File | Blob | string): Promise<unknown>;
}

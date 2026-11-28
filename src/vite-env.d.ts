/// <reference types="vite/client" />

declare module "*.csl?raw" {
  const content: string;
  export default content;
}

declare module "*.xml?raw" {
  const content: string;
  export default content;
}

declare module "*.aff?raw" {
  const content: string;
  export default content;
}

declare module "*.dic?raw" {
  const content: string;
  export default content;
}

// Lets TypeScript import .bin files. Metro turns them into asset ids (see metro.config.js).
declare module "*.bin" {
  const asset: number;
  export default asset;
}

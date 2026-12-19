declare module "qrcode" {
  interface QrOptions {
    margin?: number;
    width?: number;
    color?: { dark?: string; light?: string };
  }
  function toDataURL(text: string, options?: QrOptions): Promise<string>;
  export default { toDataURL };
}

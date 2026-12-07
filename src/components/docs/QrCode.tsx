import QRCode from "qrcode";

/** Server-rendered QR code (SVG), e.g. KRA's eTIMS verification link. */
export async function QrCode({ value, size = 96, label }: { value: string; size?: number; label: string }) {
  const svg = await QRCode.toString(value, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#101c2c", light: "#ffffff" } });
  return <span role="img" aria-label={label} style={{ width: size, height: size, display: "inline-block" }} dangerouslySetInnerHTML={{ __html: svg.replace("<svg ", `<svg width="${size}" height="${size}" `) }} />;
}

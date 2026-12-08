export const MEBIBYTE = 1024 * 1024;
export const UPLOAD_FORM_OVERHEAD = MEBIBYTE;

export function deploymentUploadLimitMb() {
  const value = Number(process.env.MAX_UPLOAD_MB ?? 10);
  return Number.isInteger(value) && value >= 1 && value <= 100 ? value : 10;
}

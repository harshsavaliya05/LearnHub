/** Shared certificate constants (no "use server" — plain values + types). */

export type CertificateCompany = "adis" | "peacock";

export const CERTIFICATE_COMPANIES: Record<
  CertificateCompany,
  { name: string; tagline: string; accent: string; prefix: string }
> = {
  adis: {
    name: "Adis Technologies",
    tagline: "Internship & Training Program",
    accent: "#1f6feb",
    prefix: "ADIS",
  },
  peacock: {
    name: "Peacock Tech",
    tagline: "Internship & Training Program",
    accent: "#0e7c6b",
    prefix: "PEACOCK",
  },
};

export const CERTIFICATE_SIGNERS = ["Harsh Savaliya", "Uttam Likhiya"] as const;

export type AdminTwoFactorStep = "password-setup" | "password" | "enroll" | "verify";

export function getAdminTwoFactorStep(input: {
  passwordConfigured: boolean;
  primaryAuthVerified: boolean;
  totpEnabled: boolean;
}): AdminTwoFactorStep {
  if (!input.primaryAuthVerified) {
    return input.passwordConfigured ? "password" : "password-setup";
  }
  return input.totpEnabled ? "verify" : "enroll";
}

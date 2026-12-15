import { z } from "zod";

export function isValidCbu(value: string): boolean {
  if (!/^\d{22}$/.test(value)) return false;
  const hasValidCheckDigit = (block: string, weights: readonly number[]) => {
    const digits = block.slice(0, -1);
    const sum = [...digits].reduce((total, digit, index) =>
      total + Number(digit) * weights[index % weights.length], 0);
    return (10 - (sum % 10)) % 10 === Number(block[block.length - 1]);
  };
  return hasValidCheckDigit(value.slice(0, 8), [7, 1, 3, 9]) &&
    hasValidCheckDigit(value.slice(8), [3, 9, 7, 1]);
}

function isValidCuit(value: string): boolean {
  const digits = value.replaceAll("-", "");
  if (!/^\d{11}$/.test(digits)) return false;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const sum = [...digits.slice(0, 10)].reduce((total, digit, index) =>
    total + Number(digit) * weights[index], 0);
  const remainder = sum % 11;
  const checkDigit = remainder === 0 ? 0 : remainder === 1 ? 9 : 11 - remainder;
  return checkDigit === Number(digits[10]);
}

export const bankAccountSchema = z.object({
  bankName: z.string().trim().min(2).max(100),
  accountHolder: z.string().trim().min(2).max(100),
  taxId: z.string().trim().regex(/^\d{2}-\d{8}-\d$/),
  accountType: z.string().trim().min(2).max(100),
  accountNumber: z.string().trim().regex(/^\d{6,20}$/),
  cbu: z.string().trim().regex(/^\d{22}$/),
  alias: z.string().trim().regex(/^[A-Za-z0-9.]{6,20}$/)
}).superRefine((account, context) => {
  if (!isValidCuit(account.taxId)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["taxId"], message: "El CUIT no es válido." });
  }
  if (!isValidCbu(account.cbu)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["cbu"], message: "El CBU no supera la validación de dígitos." });
  }
});

export type BankAccount = z.infer<typeof bankAccountSchema>;

export const bankAccountSettingFields = [
  ["bankName", "payment.nacion.bank_name"],
  ["accountHolder", "payment.nacion.account_holder"],
  ["taxId", "payment.nacion.tax_id"],
  ["accountType", "payment.nacion.account_type"],
  ["accountNumber", "payment.nacion.account_number"],
  ["cbu", "payment.nacion.cbu"],
  ["alias", "payment.nacion.alias"]
] as const satisfies readonly (readonly [keyof BankAccount, string])[];

export function parseBankAccountSettings(entries: readonly { settingKey: string; value: string }[]): BankAccount | null {
  const values: Partial<Record<keyof BankAccount, string>> = {};
  const settings = new Map(entries.map(({ settingKey, value }) => [settingKey, value]));
  for (const [field, key] of bankAccountSettingFields) {
    const value = settings.get(key);
    if (value === undefined) return null;
    values[field] = value;
  }
  const parsed = bankAccountSchema.safeParse(values);
  if (!parsed.success) throw new Error("La configuración bancaria institucional es inválida.");
  return parsed.data;
}

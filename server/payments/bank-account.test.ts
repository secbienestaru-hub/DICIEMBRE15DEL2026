import { describe, expect, it } from "vitest";
import {
  bankAccountSchema,
  bankAccountSettingFields,
  isValidCbu,
  parseBankAccountSettings
} from "./bank-account";

const account = {
  bankName: "Banco de la Nación Argentina",
  accountHolder: "Universidad Nacional de Catamarca",
  taxId: "30-64187093-1",
  accountType: "Especial Persona Jurídica",
  accountNumber: "31554661507311",
  cbu: "0110466440046615073112",
  alias: "COMEDOR.BIEN.UNCA"
};

describe("institutional bank account settings", () => {
  it("accepts the account details supplied for Banco Nación", () => {
    expect(bankAccountSchema.parse(account)).toEqual(account);
    expect(isValidCbu(account.cbu)).toBe(true);
  });

  it("rejects a CBU with an invalid check digit", () => {
    expect(isValidCbu("0110466440046615073113")).toBe(false);
    expect(bankAccountSchema.safeParse({ ...account, cbu: "0110466440046615073113" }).success).toBe(false);
  });

  it("returns no account until every required setting is configured", () => {
    const entries = bankAccountSettingFields.slice(0, -1).map(([field, settingKey]) => ({
      settingKey,
      value: account[field]
    }));
    expect(parseBankAccountSettings(entries)).toBeNull();
  });

  it("maps configured settings without accepting invalid stored values", () => {
    const entries = bankAccountSettingFields.map(([field, settingKey]) => ({
      settingKey,
      value: account[field]
    }));
    expect(parseBankAccountSettings(entries)).toEqual(account);
    expect(() => parseBankAccountSettings(entries.map((entry) =>
      entry.settingKey.endsWith(".cbu") ? { ...entry, value: "0110466440046615073113" } : entry
    ))).toThrow("La configuración bancaria institucional es inválida.");
  });
});

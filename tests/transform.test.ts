import { describe, it, expect } from "vitest";
import {
  formatPhone,
  standardizeDate,
  transformCustomer,
  transformBatch,
} from "../src/transform/customer.js";
import type { RawCustomer } from "../src/types.js";

describe("formatPhone", () => {
  it("normalizes 10-digit US numbers to E.164", () => {
    expect(formatPhone("(555) 123-4567")).toBe("+15551234567");
    expect(formatPhone("555-123-4567")).toBe("+15551234567");
  });

  it("handles 11-digit numbers with country code", () => {
    expect(formatPhone("1-555-123-4567")).toBe("+15551234567");
  });

  it("returns empty for null/empty", () => {
    expect(formatPhone(null)).toBe("");
    expect(formatPhone("")).toBe("");
  });
});

describe("standardizeDate", () => {
  it("parses US format MM/DD/YYYY", () => {
    expect(standardizeDate("06/18/2024")).toBe("2024-06-18");
    expect(standardizeDate("1/5/2024")).toBe("2024-01-05");
  });

  it("passes through ISO dates", () => {
    expect(standardizeDate("2024-06-01")).toBe("2024-06-01");
    expect(standardizeDate("2024-06-01T12:00:00Z")).toBe("2024-06-01");
  });

  it("returns empty for invalid input", () => {
    expect(standardizeDate(null)).toBe("");
    expect(standardizeDate("")).toBe("");
  });
});

describe("transformCustomer", () => {
  const base: RawCustomer = {
    id: 1,
    email: "  Test@Example.COM ",
    first_name: " Jane ",
    last_name: " Doe ",
    phone: "(555) 999-0000",
    company: " Acme ",
    created_at: "01/15/2024",
    updated_at: "2024-06-01",
  };

  it("cleans and normalizes all fields", () => {
    const result = transformCustomer(base);
    expect(result).toEqual({
      sourceId: 1,
      email: "test@example.com",
      firstName: "Jane",
      lastName: "Doe",
      phone: "+15559990000",
      company: "Acme",
      createdAt: "2024-01-15",
      updatedAt: "2024-06-01",
    });
  });

  it("returns null for invalid email", () => {
    expect(transformCustomer({ ...base, email: "not-an-email" })).toBeNull();
    expect(transformCustomer({ ...base, email: "" })).toBeNull();
  });
});

describe("transformBatch", () => {
  it("counts skipped invalid records", () => {
    const rows: RawCustomer[] = [
      {
        id: 1,
        email: "good@example.com",
        first_name: "A",
        last_name: "B",
        phone: null,
        company: null,
        created_at: null,
        updated_at: null,
      },
      {
        id: 2,
        email: "bad",
        first_name: null,
        last_name: null,
        phone: null,
        company: null,
        created_at: null,
        updated_at: null,
      },
    ];
    const { valid, skipped, skippedIds } = transformBatch(rows);
    expect(valid).toHaveLength(1);
    expect(skipped).toBe(1);
    expect(skippedIds).toEqual([2]);
  });
});

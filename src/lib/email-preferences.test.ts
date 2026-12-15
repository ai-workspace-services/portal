import { describe, expect, it } from "vitest";
import { mergeBilingual } from "./email-preferences";

describe("mergeBilingual", () => {
  it("returns primary fields unchanged when English fields are empty", () => {
    const merged = mergeBilingual({
      subject: "欢迎使用 XConnect",
      body: "中文正文",
      actionLabel: "下载客户端",
      subjectEn: "",
      bodyEn: "",
      actionLabelEn: "",
    });
    expect(merged).toEqual({
      subject: "欢迎使用 XConnect",
      body: "中文正文",
      actionLabel: "下载客户端",
    });
  });

  it("merges Chinese and English subject, body, and actionLabel in exact backend format", () => {
    const merged = mergeBilingual({
      subject: "欢迎使用 XConnect",
      body: "中文正文",
      actionLabel: "下载客户端",
      subjectEn: "Welcome to XConnect",
      bodyEn: "English body",
      actionLabelEn: "Download XConnect",
    });
    expect(merged).toEqual({
      subject: "欢迎使用 XConnect | Welcome to XConnect",
      body: "中文正文\n\n----------------------------------------\nEnglish\n\nEnglish body",
      actionLabel: "下载客户端 / Download XConnect",
    });
  });

  it("falls back to Chinese subject when merged UTF-8 byte length exceeds 200", () => {
    const zh = "欢迎".repeat(30); // 60 chars, 180 UTF-8 bytes
    const merged200 = mergeBilingual({
      subject: zh,
      body: "正文",
      actionLabel: "操作",
      subjectEn: "a".repeat(17), // 180 + 3 (" | ") + 17 = 200 bytes
      bodyEn: "Body",
      actionLabelEn: "Action",
    });
    expect(new TextEncoder().encode(merged200.subject).length).toBe(200);
    expect(merged200.subject).toBe(`${zh} | ${"a".repeat(17)}`);

    const merged201 = mergeBilingual({
      subject: zh,
      body: "正文",
      actionLabel: "操作",
      subjectEn: "a".repeat(18), // 201 bytes > 200
      bodyEn: "Body",
      actionLabelEn: "Action",
    });
    expect(merged201.subject).toBe(zh);
  });
});

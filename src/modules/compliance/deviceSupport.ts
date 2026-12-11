import type { SupportedLang } from "./links";

export type DeviceSupportNoticeCopy = {
  title: string;
  supported: string;
  unsupported: string;
  summary: string;
};

export const DEVICE_SUPPORT_NOTICE: Record<SupportedLang, DeviceSupportNoticeCopy> = {
  zh: {
    title: "设备与系统支持说明",
    supported: "支持设备：macOS、Windows、Linux、iOS、Android 主流版本均支持",
    unsupported: "不支持设备：华为鸿蒙系统（HarmonyOS）暂不支持",
    summary: "支持：macOS / Windows / Linux / iOS / Android 主流版本；不支持：华为鸿蒙系统（HarmonyOS）。",
  },
  en: {
    title: "Device & OS Compatibility",
    supported: "Supported: mainstream versions of macOS, Windows, Linux, iOS, and Android.",
    unsupported: "Not supported: Huawei HarmonyOS is not supported.",
    summary: "Supported: mainstream macOS, Windows, Linux, iOS, and Android. Not supported: Huawei HarmonyOS.",
  },
};

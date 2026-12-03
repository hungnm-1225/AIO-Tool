// Pure QR payload builders (8 types including EMVCo NAPAS VietQR) & scanner result parser

export type QrContentType =
  | "url"
  | "text"
  | "wifi"
  | "vietqr"
  | "vcard"
  | "email"
  | "phone"
  | "sms";

export interface VietBank {
  bin: string;
  shortName: string;
  name: string;
}

export const VIET_BANKS: VietBank[] = [
  { bin: "970436", shortName: "VCB", name: "Vietcombank" },
  { bin: "970407", shortName: "TCB", name: "Techcombank" },
  { bin: "970422", shortName: "MB", name: "MB Bank" },
  { bin: "970418", shortName: "BIDV", name: "BIDV" },
  { bin: "970415", shortName: "CTG", name: "VietinBank" },
  { bin: "970416", shortName: "ACB", name: "ACB" },
  { bin: "970432", shortName: "VPB", name: "VPBank" },
  { bin: "970423", shortName: "TPB", name: "TPBank" },
  { bin: "970405", shortName: "AGR", name: "Agribank" },
  { bin: "970403", shortName: "STB", name: "Sacombank" },
  { bin: "970441", shortName: "VIB", name: "VIB" },
  { bin: "970437", shortName: "HDB", name: "HDBank" },
  { bin: "970443", shortName: "SHB", name: "SHB" },
  { bin: "970448", shortName: "OCB", name: "OCB" },
  { bin: "970426", shortName: "MSB", name: "MSB" },
  { bin: "970431", shortName: "EIB", name: "Eximbank" },
  { bin: "970449", shortName: "LPB", name: "LPBank" },
  { bin: "970454", shortName: "BVB", name: "Timo / VietCapital" },
  { bin: "546034", shortName: "CAKE", name: "CAKE by VPBank" },
];

export interface QrPayloadInput {
  type: QrContentType;
  url: string;
  text: string;
  wifi: {
    ssid: string;
    password: string;
    encryption: "WPA" | "WEP" | "nopass";
    hidden: boolean;
  };
  vietqr: {
    bankBin: string;
    accountNo: string;
    amount: string;
    memo: string;
  };
  vcard: {
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
    org: string;
    title: string;
    website: string;
    address: string;
  };
  email: {
    to: string;
    subject: string;
    body: string;
  };
  phone: string;
  sms: {
    phone: string;
    message: string;
  };
}

function escapeWifi(val: string): string {
  return val.replace(/([\\;,:"])/g, "\\$1");
}

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${id}${len}${value}`;
}

/**
 * CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) per EMVCo QR Specification
 */
export function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  const bytes = new TextEncoder().encode(input);
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function removeVietnameseAccents(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^\x20-\x7E]/g, "");
}

/**
 * Builds an EMVCo / NAPAS 247 VietQR string scannable by all Vietnamese banking apps.
 */
export function buildVietQrPayload(
  bankBin: string,
  accountNo: string,
  amount?: string,
  memo?: string
): string {
  const cleanAcc = accountNo.trim();
  const cleanBin = bankBin.trim();
  if (!cleanBin || !cleanAcc) return "";

  const cleanAmount = (amount || "").replace(/[^\d]/g, "");
  const cleanMemo = removeVietnameseAccents((memo || "").trim()).slice(0, 50);

  // Consumer Account Info (tag 38) -> NAPAS AID + Bank BIN + Account + Service QRIBFTTA
  const beneficiary = tlv("00", cleanBin) + tlv("01", cleanAcc);
  const merchantAccount =
    tlv("00", "A000000727") + tlv("01", beneficiary) + tlv("02", "QRIBFTTA");

  let payload = "";
  payload += tlv("00", "01"); // Payload Format Indicator
  payload += tlv("01", cleanAmount ? "12" : "11"); // 11 = static, 12 = dynamic (with amount)
  payload += tlv("38", merchantAccount);
  payload += tlv("53", "704"); // VND currency code
  if (cleanAmount) {
    payload += tlv("54", cleanAmount);
  }
  payload += tlv("58", "VN"); // Country code
  if (cleanMemo) {
    payload += tlv("62", tlv("08", cleanMemo));
  }
  payload += "6304";
  payload += crc16Ccitt(payload);
  return payload;
}

export function buildQrPayload(input: QrPayloadInput): string {
  switch (input.type) {
    case "url": {
      const u = input.url.trim();
      if (!u) return "";
      return /^https?:\/\//i.test(u) ? u : `https://${u}`;
    }
    case "text":
      return input.text;
    case "wifi": {
      const ssid = input.wifi.ssid.trim();
      if (!ssid) return "";
      const enc = input.wifi.encryption;
      const pass = enc === "nopass" ? "" : escapeWifi(input.wifi.password);
      const hidden = input.wifi.hidden ? "H:true;" : "";
      return `WIFI:T:${enc};S:${escapeWifi(ssid)};P:${pass};${hidden};`;
    }
    case "vietqr":
      return buildVietQrPayload(
        input.vietqr.bankBin,
        input.vietqr.accountNo,
        input.vietqr.amount,
        input.vietqr.memo
      );
    case "vcard": {
      const v = input.vcard;
      if (!v.firstName.trim() && !v.lastName.trim() && !v.phone.trim() && !v.email.trim()) {
        return "";
      }
      const lines = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `N:${v.lastName.trim()};${v.firstName.trim()};;;`,
        `FN:${[v.firstName.trim(), v.lastName.trim()].filter(Boolean).join(" ")}`,
      ];
      if (v.org.trim()) lines.push(`ORG:${v.org.trim()}`);
      if (v.title.trim()) lines.push(`TITLE:${v.title.trim()}`);
      if (v.phone.trim()) lines.push(`TEL;TYPE=CELL:${v.phone.trim()}`);
      if (v.email.trim()) lines.push(`EMAIL:${v.email.trim()}`);
      if (v.website.trim()) lines.push(`URL:${v.website.trim()}`);
      if (v.address.trim()) lines.push(`ADR:;;${v.address.trim()};;;;`);
      lines.push("END:VCARD");
      return lines.join("\n");
    }
    case "email": {
      const to = input.email.to.trim();
      if (!to) return "";
      const params = new URLSearchParams();
      if (input.email.subject.trim()) params.set("subject", input.email.subject.trim());
      if (input.email.body.trim()) params.set("body", input.email.body.trim());
      const q = params.toString();
      return q ? `mailto:${to}?${q}` : `mailto:${to}`;
    }
    case "phone": {
      const p = input.phone.trim();
      return p ? `tel:${p}` : "";
    }
    case "sms": {
      const p = input.sms.phone.trim();
      if (!p) return "";
      const msg = input.sms.message.trim();
      return msg ? `SMSTO:${p}:${msg}` : `SMSTO:${p}`;
    }
  }
}

export interface ParsedScanResult {
  kind: QrContentType;
  raw: string;
  fields: Record<string, string>;
}

export function parseScannedQr(raw: string): ParsedScanResult {
  const trimmed = raw.trim();

  if (/^https?:\/\//i.test(trimmed)) {
    return { kind: "url", raw: trimmed, fields: { url: trimmed } };
  }

  if (/^WIFI:/i.test(trimmed)) {
    const getField = (key: string) => {
      const m = trimmed.match(new RegExp(`${key}:((?:\\\\.|[^;])*)`, "i"));
      return m ? m[1].replace(/\\([\\;,:"])/g, "$1") : "";
    };
    return {
      kind: "wifi",
      raw: trimmed,
      fields: {
        ssid: getField("S"),
        password: getField("P"),
        encryption: getField("T") || "WPA",
      },
    };
  }

  if (trimmed.startsWith("000201") && trimmed.includes("A000000727")) {
    const binMatch = trimmed.match(/0006(\d{6})01(\d{2})([A-Za-z0-9]+)/);
    const bank = binMatch ? VIET_BANKS.find((b) => b.bin === binMatch[1]) : undefined;
    const accLen = binMatch ? parseInt(binMatch[2], 10) : 0;
    const accNo = binMatch ? binMatch[3].slice(0, accLen) : "";
    return {
      kind: "vietqr",
      raw: trimmed,
      fields: {
        bank: bank ? `${bank.name} (${bank.shortName})` : binMatch?.[1] || "VietQR",
        accountNo: accNo,
      },
    };
  }

  if (/^BEGIN:VCARD/i.test(trimmed)) {
    const fn = trimmed.match(/^FN:(.*)$/im)?.[1]?.trim() || "";
    const tel = trimmed.match(/^TEL[^:]*:(.*)$/im)?.[1]?.trim() || "";
    const email = trimmed.match(/^EMAIL[^:]*:(.*)$/im)?.[1]?.trim() || "";
    const org = trimmed.match(/^ORG:(.*)$/im)?.[1]?.trim() || "";
    return {
      kind: "vcard",
      raw: trimmed,
      fields: { name: fn, phone: tel, email, org },
    };
  }

  if (/^mailto:/i.test(trimmed)) {
    const [addrPart, queryPart] = trimmed.replace(/^mailto:/i, "").split("?");
    const params = new URLSearchParams(queryPart || "");
    return {
      kind: "email",
      raw: trimmed,
      fields: {
        to: addrPart || "",
        subject: params.get("subject") || "",
        body: params.get("body") || "",
      },
    };
  }

  if (/^tel:/i.test(trimmed)) {
    return { kind: "phone", raw: trimmed, fields: { phone: trimmed.replace(/^tel:/i, "") } };
  }

  if (/^smsto:/i.test(trimmed)) {
    const rest = trimmed.replace(/^smsto:/i, "");
    const [phone, ...msgParts] = rest.split(":");
    return {
      kind: "sms",
      raw: trimmed,
      fields: { phone: phone || "", message: msgParts.join(":") },
    };
  }

  return { kind: "text", raw: trimmed, fields: { text: trimmed } };
}

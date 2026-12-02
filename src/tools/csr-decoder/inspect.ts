import 'reflect-metadata';
import {
  BasicConstraintsExtension, ChallengePasswordAttribute, ExtendedKeyUsageExtension, ExtensionsAttribute,
  KeyUsageFlags, KeyUsagesExtension, Pkcs10CertificateRequest, SubjectAlternativeNameExtension,
  type GeneralNameType,
} from '@peculiar/x509';
import { bytesFromBase64 } from '../../shared/base64-bytes.ts';

export const maxInputLength = 64 * 1024;

export type CsrErrorCode = 'empty' | 'tooLarge' | 'notCsr' | 'invalid';

export class CsrInputError extends Error {
  constructor(readonly code: CsrErrorCode, readonly label?: string) {
    super(code);
  }
}

export type CsrWarning = 'weakHash' | 'smallRsaKey' | 'noSan';
export type SignatureState = 'valid' | 'invalid' | 'unsupported';

export type CsrInfo = {
  subject: { name: string; value: string }[];
  subjectText: string;
  sans: { type: GeneralNameType; value: string }[];
  publicKey: { algorithm: string; bits?: number; curve?: string; sha256: string };
  signatureAlgorithm: string;
  signature: SignatureState;
  keyUsage?: string[];
  extendedKeyUsage?: string[];
  basicConstraints?: { ca: boolean; pathLength?: number };
  otherExtensions: { oid: string; name?: string; critical: boolean }[];
  attributes: { oid: string; name?: string; value?: string; hidden?: boolean }[];
  critical: string[];
  warnings: CsrWarning[];
};

const pemLabel = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g;

/** Extracts DER bytes from PEM (`CERTIFICATE REQUEST` or `NEW CERTIFICATE REQUEST`) or bare Base64. */
export function csrBytes(input: string | Uint8Array): Uint8Array<ArrayBuffer> {
  if (input instanceof Uint8Array) {
    if (input.length > maxInputLength) throw new CsrInputError('tooLarge');
    if (input[0] === 0x30) return new Uint8Array(input);
    input = new TextDecoder('utf-8', { fatal: false }).decode(input);
  }
  if (input.length > maxInputLength) throw new CsrInputError('tooLarge');
  const text = input.trim();
  if (!text) throw new CsrInputError('empty');
  const blocks = [...text.matchAll(pemLabel)];
  let body: string;
  if (blocks.length) {
    const block = blocks.find(([, label]) => label === 'CERTIFICATE REQUEST' || label === 'NEW CERTIFICATE REQUEST');
    if (!block) throw new CsrInputError('notCsr', blocks[0][1]);
    body = block[2];
  } else if (text.includes('-----BEGIN')) {
    throw new CsrInputError('invalid');
  } else {
    body = text;
  }
  try {
    return bytesFromBase64(body.replace(/\s+/g, ''));
  } catch {
    throw new CsrInputError('invalid');
  }
}

export const subjectNames: Record<string, string> = {
  '2.5.4.4': 'SN', '2.5.4.5': 'serialNumber', '2.5.4.9': 'street', '2.5.4.12': 'title',
  '2.5.4.15': 'businessCategory', '2.5.4.17': 'postalCode', '2.5.4.42': 'GN', '2.5.4.97': 'organizationIdentifier',
  '0.9.2342.19200300.100.1.1': 'UID', '1.3.6.1.4.1.311.60.2.1.3': 'jurisdictionC',
  '1.3.6.1.4.1.311.60.2.1.2': 'jurisdictionST', '1.3.6.1.4.1.311.60.2.1.1': 'jurisdictionL',
};

export const extensionNames: Record<string, string> = {
  '2.5.29.14': 'subjectKeyIdentifier', '2.5.29.32': 'certificatePolicies', '2.5.29.31': 'cRLDistributionPoints',
  '1.3.6.1.5.5.7.1.1': 'authorityInfoAccess', '1.3.6.1.5.5.7.1.24': 'tlsFeature', '2.5.29.30': 'nameConstraints',
  '1.3.6.1.4.1.311.20.2': 'certificateTemplateName', '1.3.6.1.4.1.311.21.7': 'certificateTemplate',
};

const attributeNames: Record<string, string> = {
  '1.2.840.113549.1.9.7': 'challengePassword', '1.2.840.113549.1.9.2': 'unstructuredName',
  '1.2.840.113549.1.9.8': 'unstructuredAddress', '1.3.6.1.4.1.311.13.2.3': 'osVersion',
  '1.3.6.1.4.1.311.21.20': 'requestClientInfo', '1.3.6.1.4.1.311.13.2.2': 'enrollmentCSP',
};

export const ekuNames: Record<string, string> = {
  '1.3.6.1.5.5.7.3.1': 'serverAuth', '1.3.6.1.5.5.7.3.2': 'clientAuth', '1.3.6.1.5.5.7.3.3': 'codeSigning',
  '1.3.6.1.5.5.7.3.4': 'emailProtection', '1.3.6.1.5.5.7.3.8': 'timeStamping', '1.3.6.1.5.5.7.3.9': 'OCSPSigning',
  '2.5.29.37.0': 'anyExtendedKeyUsage',
};

const signatureOids: Record<string, string> = {
  '1.2.840.113549.1.1.4': 'md5WithRSAEncryption', '1.2.840.113549.1.1.2': 'md2WithRSAEncryption',
  '1.2.840.10040.4.3': 'dsa-with-SHA1', '2.16.840.1.101.3.4.3.2': 'dsa-with-SHA256',
  '1.2.840.10045.4.1': 'ecdsa-with-SHA1',
};

export const keyOids: Record<string, string> = {
  '1.2.840.10040.4.1': 'DSA', '1.2.840.113549.1.1.10': 'RSA-PSS', '1.3.101.110': 'X25519', '1.3.101.111': 'X448',
};

export const curveNames: Record<string, string> = {
  'P-256': 'P-256 (prime256v1)', 'P-384': 'P-384 (secp384r1)', 'P-521': 'P-521 (secp521r1)', 'K-256': 'secp256k1',
};

const hashSuffix: Record<string, string> = { 'SHA-1': '1', 'SHA-256': '256', 'SHA-384': '384', 'SHA-512': '512' };

export type Algorithm = { name: string; hash?: { name: string }; namedCurve?: string; modulusLength?: number };

export function signatureName(algorithm: Algorithm) {
  const hash = algorithm.hash?.name;
  const suffix = hash ? hashSuffix[hash] : undefined;
  switch (algorithm.name) {
    case 'RSASSA-PKCS1-v1_5': return suffix ? `sha${suffix}WithRSAEncryption` : 'RSASSA-PKCS1-v1_5';
    case 'RSA-PSS': return 'RSASSA-PSS' + (hash ? ` (${hash})` : '');
    case 'ECDSA': return suffix ? `ecdsa-with-SHA${suffix}` : 'ECDSA';
    case 'Ed25519': return 'Ed25519';
    case 'EdDSA': return algorithm.namedCurve ?? 'EdDSA';
    default: return signatureOids[algorithm.name] ?? algorithm.name;
  }
}

export function isWeakHash(algorithm: Algorithm, name: string) {
  return algorithm.hash?.name === 'SHA-1' || /md[25]|sha1/i.test(name);
}

/** Minimal DER reader: returns [tag, contentStart, contentEnd] for the element at `offset`. */
function readTlv(bytes: Uint8Array, offset: number): [number, number, number] {
  const tag = bytes[offset];
  let length = bytes[offset + 1];
  let start = offset + 2;
  if (length & 0x80) {
    const count = length & 0x7f;
    if (count < 1 || count > 4) throw new Error('Unsupported DER length.');
    length = 0;
    for (let index = 0; index < count; index++) length = length * 256 + bytes[start + index];
    start += count;
  }
  if (tag === undefined || start + length > bytes.length) throw new Error('Truncated DER.');
  return [tag, start, start + length];
}

/** Modulus size of an RSA SubjectPublicKeyInfo (RFC 8017 §A.1.1), used when the key OID is RSA-PSS. */
export function rsaModulusBits(spki: Uint8Array) {
  const [, spkiStart] = readTlv(spki, 0);
  const [, , algEnd] = readTlv(spki, spkiStart);
  const [bitTag, bitStart] = readTlv(spki, algEnd);
  if (bitTag !== 0x03) throw new Error('Expected BIT STRING.');
  const [, keyStart] = readTlv(spki, bitStart + 1);
  const [intTag, intStart, intEnd] = readTlv(spki, keyStart);
  if (intTag !== 0x02) throw new Error('Expected INTEGER.');
  let start = intStart;
  while (start < intEnd && spki[start] === 0) start++;
  if (start === intEnd) return 0;
  return (intEnd - start - 1) * 8 + (32 - Math.clz32(spki[start]));
}

/** Decodes a DirectoryString-like attribute value (UTF8, Printable, IA5, T61 or BMP string). */
function attributeText(value: ArrayBuffer) {
  try {
    const bytes = new Uint8Array(value);
    const [tag, start, end] = readTlv(bytes, 0);
    const content = bytes.subarray(start, end);
    if (tag === 0x1e) {
      let text = '';
      for (let index = 0; index + 1 < content.length; index += 2) text += String.fromCharCode(content[index] << 8 | content[index + 1]);
      return text;
    }
    if ([0x0c, 0x13, 0x14, 0x16].includes(tag)) return new TextDecoder().decode(content);
  } catch { /* fall through */ }
  return undefined;
}

export const keyUsageOrder: (keyof typeof KeyUsageFlags)[] = [
  'digitalSignature', 'nonRepudiation', 'keyEncipherment', 'dataEncipherment', 'keyAgreement',
  'keyCertSign', 'cRLSign', 'encipherOnly', 'decipherOnly',
];

function hex(buffer: ArrayBuffer) {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0').toUpperCase()).join(':');
}

/** Algorithm name, size and curve of a SubjectPublicKeyInfo, as shown by CSR and certificate decoders. */
export function describePublicKey(publicKey: { algorithm: unknown; rawData: ArrayBuffer }) {
  const keyAlgorithm = publicKey.algorithm as Algorithm;
  const spki = new Uint8Array(publicKey.rawData);
  let bits = keyAlgorithm.modulusLength;
  const isRsa = keyAlgorithm.name === 'RSASSA-PKCS1-v1_5' || keyAlgorithm.name === 'RSA-PSS' || keyAlgorithm.name === 'RSA-OAEP';
  if (isRsa && bits === undefined) {
    try { bits = rsaModulusBits(spki); } catch { bits = undefined; }
  }
  const name = isRsa
    ? (keyAlgorithm.name === 'RSA-PSS' ? 'RSA-PSS' : 'RSA')
    : keyAlgorithm.name === 'ECDSA' ? 'EC'
    : keyAlgorithm.name === 'EdDSA' ? keyAlgorithm.namedCurve ?? 'EdDSA'
    : keyOids[keyAlgorithm.name] ?? keyAlgorithm.name;
  const curve = keyAlgorithm.name === 'ECDSA' ? curveNames[keyAlgorithm.namedCurve ?? ''] ?? keyAlgorithm.namedCurve : undefined;
  return { spki, bits, isRsa, name, curve };
}

export async function inspectCsr(input: string | Uint8Array, crypto: Crypto | undefined = globalThis.crypto): Promise<CsrInfo> {
  const der = csrBytes(input);
  let request: Pkcs10CertificateRequest;
  try {
    request = new Pkcs10CertificateRequest(der);
  } catch {
    throw new CsrInputError('invalid');
  }

  const subject = request.subjectName.toJSON().flatMap((rdn) =>
    Object.entries(rdn).flatMap(([type, values]) => values.map((value) => ({ name: subjectNames[type] ?? type, value }))));

  const { spki, bits, isRsa, name: keyName, curve } = describePublicKey(request.publicKey);

  const sigAlgorithm = request.signatureAlgorithm as Algorithm;
  const signatureAlgorithm = signatureName(sigAlgorithm);

  let signature: SignatureState = 'unsupported';
  let sha256 = '';
  if (crypto?.subtle) {
    try { signature = await request.verify(crypto) ? 'valid' : 'invalid'; } catch { signature = 'unsupported'; }
    sha256 = hex(await crypto.subtle.digest('SHA-256', spki));
  }

  const sans: CsrInfo['sans'] = [];
  const otherExtensions: CsrInfo['otherExtensions'] = [];
  const critical: string[] = [];
  let keyUsage: string[] | undefined;
  let extendedKeyUsage: string[] | undefined;
  let basicConstraints: CsrInfo['basicConstraints'];
  for (const extension of request.extensions) {
    if (extension.critical) critical.push(extension.type);
    if (extension instanceof SubjectAlternativeNameExtension) {
      sans.push(...extension.names.items.map(({ type, value }) => ({ type, value })));
    } else if (extension instanceof KeyUsagesExtension) {
      keyUsage = keyUsageOrder.filter((name) => extension.usages & KeyUsageFlags[name]);
    } else if (extension instanceof ExtendedKeyUsageExtension) {
      extendedKeyUsage = Array.from(extension.usages, (usage) => ekuNames[String(usage)] ?? String(usage));
    } else if (extension instanceof BasicConstraintsExtension) {
      basicConstraints = { ca: extension.ca, pathLength: extension.pathLength };
    } else {
      otherExtensions.push({ oid: extension.type, name: extensionNames[extension.type], critical: extension.critical });
    }
  }

  const attributes: CsrInfo['attributes'] = [];
  for (const attribute of request.attributes) {
    if (attribute instanceof ExtensionsAttribute) continue;
    const name = attributeNames[attribute.type];
    if (attribute instanceof ChallengePasswordAttribute) {
      attributes.push({ oid: attribute.type, name, hidden: true });
      continue;
    }
    const values = attribute.values.map(attributeText).filter((value): value is string => value !== undefined);
    attributes.push({ oid: attribute.type, name, value: values.length ? values.join(', ') : undefined });
  }

  const warnings: CsrWarning[] = [];
  if (isWeakHash(sigAlgorithm, signatureAlgorithm)) warnings.push('weakHash');
  if (isRsa && bits !== undefined && bits < 2048) warnings.push('smallRsaKey');
  if (!sans.length) warnings.push('noSan');

  return {
    subject,
    subjectText: request.subject,
    sans,
    publicKey: { algorithm: keyName, bits, curve, sha256 },
    signatureAlgorithm,
    signature,
    keyUsage,
    extendedKeyUsage,
    basicConstraints,
    otherExtensions,
    attributes,
    critical,
    warnings,
  };
}

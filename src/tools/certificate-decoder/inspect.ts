import 'reflect-metadata';
import {
  AuthorityInfoAccessExtension, AuthorityKeyIdentifierExtension, BasicConstraintsExtension, CertificatePolicyExtension,
  CRLDistributionPointsExtension, ExtendedKeyUsageExtension, KeyUsageFlags, KeyUsagesExtension,
  SubjectAlternativeNameExtension, SubjectKeyIdentifierExtension, X509Certificate, type GeneralNameType,
} from '@peculiar/x509';
import { sha1 } from '@noble/hashes/legacy.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesFromBase64 } from '../../shared/base64-bytes.ts';
import {
  describePublicKey, ekuNames, extensionNames, isWeakHash, keyUsageOrder, signatureName, subjectNames, type Algorithm,
} from '../csr-decoder/inspect.ts';

/**
 * X.509 v1–v3 certificates (RFC 5280) from PEM, bare Base64 or DER. Reads up to 20 certificates,
 * checks validity dates against `now`, and checks that each certificate in a chain is signed by the next one.
 * Nothing is fetched: AIA, OCSP and CRL URLs are shown only.
 */
export const maxInputLength = 512 * 1024;
export const maxCertificates = 20;
export const expiringSoonDays = 30;

export type CertErrorCode = 'empty' | 'tooLarge' | 'privateKey' | 'csr' | 'notCertificate' | 'invalid' | 'tooMany';

export class CertInputError extends Error {
  constructor(readonly code: CertErrorCode, readonly label?: string, readonly index?: number) {
    super(code);
  }
}

export type CertWarning = 'weakHash' | 'smallRsaKey' | 'expired' | 'notYetValid' | 'expiringSoon';
export type LinkState = 'valid' | 'invalid' | 'nameMismatch' | 'unsupported';

export type CertInfo = {
  version: number;
  serial: string;
  subject: { name: string; value: string }[];
  subjectText: string;
  issuerText: string;
  notBefore: Date;
  notAfter: Date;
  status: 'valid' | 'expired' | 'notYetValid';
  daysLeft: number;
  selfIssued: boolean;
  sans: { type: GeneralNameType; value: string }[];
  publicKey: { algorithm: string; bits?: number; curve?: string };
  signatureAlgorithm: string;
  keyUsage?: string[];
  extendedKeyUsage?: string[];
  basicConstraints?: { ca: boolean; pathLength?: number };
  subjectKeyId?: string;
  authorityKeyId?: string;
  ocsp: string[];
  caIssuers: string[];
  crl: string[];
  policies: string[];
  otherExtensions: { oid: string; name?: string; critical: boolean }[];
  critical: string[];
  fingerprints: { sha1: string; sha256: string };
  /** For a chain: does the next certificate (or itself, when self-issued) sign this one? */
  signedBy?: LinkState;
  warnings: CertWarning[];
  pem: string;
};

const pemBlock = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g;
const certLabels = new Set(['CERTIFICATE', 'TRUSTED CERTIFICATE', 'X509 CERTIFICATE']);

function colonHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0').toUpperCase()).join(':');
}

function toPem(der: Uint8Array) {
  let binary = '';
  for (const byte of der) binary += String.fromCharCode(byte);
  return '-----BEGIN CERTIFICATE-----\n' + btoa(binary).replace(/.{64}/g, '$&\n').replace(/\n$/, '') + '\n-----END CERTIFICATE-----';
}

/** DER bytes of every certificate in the input, in input order. */
export function certificateBytes(input: string | Uint8Array): Uint8Array<ArrayBuffer>[] {
  if (input instanceof Uint8Array) {
    if (input.length > maxInputLength) throw new CertInputError('tooLarge');
    if (input[0] === 0x30) return [new Uint8Array(input)];
    input = new TextDecoder('utf-8', { fatal: false }).decode(input);
  }
  if (input.length > maxInputLength) throw new CertInputError('tooLarge');
  const text = input.trim();
  if (!text) throw new CertInputError('empty');
  const blocks = [...text.matchAll(pemBlock)];
  let bodies: string[];
  if (blocks.length) {
    const certs = blocks.filter(([, label]) => certLabels.has(label));
    if (!certs.length) {
      const label = blocks[0][1];
      if (/PRIVATE KEY/.test(label)) throw new CertInputError('privateKey', label);
      if (/CERTIFICATE REQUEST/.test(label)) throw new CertInputError('csr', label);
      throw new CertInputError('notCertificate', label);
    }
    bodies = certs.map(([, , body]) => body);
  } else if (text.includes('-----BEGIN')) {
    throw new CertInputError('invalid');
  } else {
    bodies = [text];
  }
  if (bodies.length > maxCertificates) throw new CertInputError('tooMany');
  return bodies.map((body, index) => {
    try {
      return bytesFromBase64(body.replace(/\s+/g, ''));
    } catch {
      throw new CertInputError('invalid', undefined, index);
    }
  });
}

/** Version from TBSCertificate: an explicit [0] tag holds v2/v3; without it the certificate is v1. */
function certificateVersion(der: Uint8Array) {
  const skipHeader = (offset: number) => {
    const length = der[offset + 1];
    return offset + 2 + (length & 0x80 ? length & 0x7f : 0);
  };
  const tbs = skipHeader(0);
  const first = skipHeader(tbs);
  if (der[first] !== 0xa0) return 1;
  const integer = skipHeader(first);
  return der[integer + 2] + 1;
}

function uris(names: { type: string; value: string }[] | undefined) {
  return (names ?? []).map(({ type, value }) => type === 'url' ? value : type + ':' + value);
}

const dayMs = 86_400_000;

function describe(der: Uint8Array<ArrayBuffer>, index: number, now: Date): { info: CertInfo; cert: X509Certificate } {
  let cert: X509Certificate;
  try {
    cert = new X509Certificate(der);
  } catch {
    throw new CertInputError('invalid', undefined, index);
  }
  const subject = cert.subjectName.toJSON().flatMap((rdn) =>
    Object.entries(rdn).flatMap(([type, values]) => values.map((value) => ({ name: subjectNames[type] ?? type, value }))));
  const key = describePublicKey(cert.publicKey);
  const sigAlgorithm = cert.signatureAlgorithm as Algorithm;
  const signatureAlgorithm = signatureName(sigAlgorithm);

  const info: CertInfo = {
    version: certificateVersion(der),
    serial: cert.serialNumber.toUpperCase().replace(/^(00)+(?=.)/, ''),
    subject,
    subjectText: cert.subject,
    issuerText: cert.issuer,
    notBefore: cert.notBefore,
    notAfter: cert.notAfter,
    status: now < cert.notBefore ? 'notYetValid' : now > cert.notAfter ? 'expired' : 'valid',
    daysLeft: Math.floor((cert.notAfter.getTime() - now.getTime()) / dayMs),
    selfIssued: cert.subject === cert.issuer,
    sans: [],
    publicKey: { algorithm: key.name, bits: key.bits, curve: key.curve },
    signatureAlgorithm,
    ocsp: [], caIssuers: [], crl: [], policies: [], otherExtensions: [], critical: [],
    fingerprints: { sha1: colonHex(sha1(der)), sha256: colonHex(sha256(der)) },
    warnings: [],
    pem: toPem(der),
  };

  for (const extension of cert.extensions) {
    if (extension.critical) info.critical.push(extension.type);
    if (extension instanceof SubjectAlternativeNameExtension) {
      info.sans.push(...extension.names.items.map(({ type, value }) => ({ type, value })));
    } else if (extension instanceof KeyUsagesExtension) {
      info.keyUsage = keyUsageOrder.filter((name) => extension.usages & KeyUsageFlags[name]);
    } else if (extension instanceof ExtendedKeyUsageExtension) {
      info.extendedKeyUsage = Array.from(extension.usages, (usage) => ekuNames[String(usage)] ?? String(usage));
    } else if (extension instanceof BasicConstraintsExtension) {
      info.basicConstraints = { ca: extension.ca, pathLength: extension.pathLength };
    } else if (extension instanceof SubjectKeyIdentifierExtension) {
      info.subjectKeyId = colonHex(Uint8Array.from(extension.keyId.match(/../g) ?? [], (pair) => parseInt(pair, 16)));
    } else if (extension instanceof AuthorityKeyIdentifierExtension && extension.keyId) {
      info.authorityKeyId = colonHex(Uint8Array.from(extension.keyId.match(/../g) ?? [], (pair) => parseInt(pair, 16)));
    } else if (extension instanceof AuthorityInfoAccessExtension) {
      info.ocsp = uris(extension.ocsp);
      info.caIssuers = uris(extension.caIssuers);
    } else if (extension instanceof CRLDistributionPointsExtension) {
      info.crl = [...extension.distributionPoints].flatMap((point) =>
        (point.distributionPoint?.fullName ?? []).map((name) => name.uniformResourceIdentifier ?? '').filter(Boolean));
    } else if (extension instanceof CertificatePolicyExtension) {
      info.policies = [...extension.policies];
    } else {
      info.otherExtensions.push({ oid: extension.type, name: extensionNames[extension.type], critical: extension.critical });
    }
  }

  if (isWeakHash(sigAlgorithm, signatureAlgorithm) && !info.selfIssued) info.warnings.push('weakHash');
  if (key.isRsa && key.bits !== undefined && key.bits < 2048) info.warnings.push('smallRsaKey');
  if (info.status === 'expired') info.warnings.push('expired');
  else if (info.status === 'notYetValid') info.warnings.push('notYetValid');
  else if (info.daysLeft < expiringSoonDays) info.warnings.push('expiringSoon');
  return { info, cert };
}

async function verifyLink(cert: X509Certificate, issuer: X509Certificate, crypto: Crypto | undefined): Promise<LinkState> {
  if (cert.issuer !== issuer.subject) return 'nameMismatch';
  if (!crypto?.subtle) return 'unsupported';
  try {
    return await cert.verify({ publicKey: issuer.publicKey, signatureOnly: true }, crypto) ? 'valid' : 'invalid';
  } catch {
    return 'unsupported';
  }
}

export async function inspectCertificates(input: string | Uint8Array, now = new Date(),
  crypto: Crypto | undefined = globalThis.crypto): Promise<CertInfo[]> {
  const parsed = certificateBytes(input).map((der, index) => describe(der, index, now));
  for (let index = 0; index < parsed.length; index++) {
    const { info, cert } = parsed[index];
    const next = parsed[index + 1];
    if (next) info.signedBy = await verifyLink(cert, next.cert, crypto);
    else if (info.selfIssued) info.signedBy = await verifyLink(cert, cert, crypto);
  }
  return parsed.map(({ info }) => info);
}

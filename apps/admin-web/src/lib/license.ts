import { SignJWT, jwtVerify } from 'jose';
import { LicensePayload, LicensePayloadSchema } from '@pdv/shared';

const ECDSA_PRIVATE_KEY = process.env.ECDSA_PRIVATE_KEY!;
const ECDSA_PUBLIC_KEY = process.env.ECDSA_PUBLIC_KEY!;

/**
 * Gera um arquivo .lic assinado com JWS
 */
export async function generateLicenseFile(payload: LicensePayload): Promise<string> {
  try {
    // Validar payload
    const validatedPayload = LicensePayloadSchema.parse(payload);
    
    // Criar chave privada
    const privateKey = await crypto.subtle.importKey(
      'pkcs8',
      Buffer.from(ECDSA_PRIVATE_KEY.replace(/\\n/g, '\n'), 'base64'),
      {
        name: 'ECDSA',
        namedCurve: 'P-256',
      },
      false,
      ['sign']
    );

    // Assinar com JWS
    const jwt = await new SignJWT(validatedPayload)
      .setProtectedHeader({ alg: 'ES256' })
      .setIssuedAt()
      .setExpirationTime('1y')
      .sign(privateKey);

    return jwt;
  } catch (error) {
    console.error('Erro ao gerar arquivo de licença:', error);
    throw new Error('Erro ao gerar arquivo de licença');
  }
}

/**
 * Valida a assinatura de um arquivo .lic
 */
export async function validateLicenseSignature(licenseContent: string): Promise<LicensePayload | null> {
  try {
    // Criar chave pública
    const publicKey = await crypto.subtle.importKey(
      'spki',
      Buffer.from(ECDSA_PUBLIC_KEY.replace(/\\n/g, '\n'), 'base64'),
      {
        name: 'ECDSA',
        namedCurve: 'P-256',
      },
      false,
      ['verify']
    );

    // Verificar JWS
    const { payload } = await jwtVerify(licenseContent, publicKey);
    
    // Validar estrutura do payload
    const validatedPayload = LicensePayloadSchema.parse(payload);
    
    return validatedPayload;
  } catch (error) {
    console.error('Erro ao validar assinatura da licença:', error);
    return null;
  }
}

/**
 * Gera um fingerprint do dispositivo (mock para desenvolvimento)
 */
export function generateDeviceFingerprint(hostname?: string, os?: string): string {
  const components = {
    hostname: hostname || 'unknown',
    os: os || 'unknown',
    timestamp: Date.now(),
    random: Math.random().toString(36).substring(7),
  };
  
  return Buffer.from(JSON.stringify(components)).toString('base64');
}

/**
 * Valida se uma licença está dentro do período de validade
 */
export function isLicenseValid(license: LicensePayload, graceDays: number = 5): boolean {
  const now = new Date();
  const validTo = new Date(license.valid_to);
  const graceEndDate = new Date(validTo.getTime() + (graceDays * 24 * 60 * 60 * 1000));
  
  return now <= graceEndDate;
}

/**
 * Calcula os dias restantes até o vencimento da licença
 */
export function getDaysUntilExpiry(license: LicensePayload): number {
  const now = new Date();
  const validTo = new Date(license.valid_to);
  const diffTime = validTo.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return Math.max(0, diffDays);
}
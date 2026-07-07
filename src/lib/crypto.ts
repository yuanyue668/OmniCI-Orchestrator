/**
 * Standard SHA-256 Password Hashing Utility using browser-native Web Crypto API
 */
export async function hashPassword(password: string, salt: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(password + salt);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hashHex;
}

/**
 * Generate a random salt string
 */
export function generateSalt(length: number = 16): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Generate a secure-looking random password for newly imported users
 */
export function generateRandomPassword(length: number = 10): string {
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const numbers = '0123456789';
  const special = '!@#$%^&*';
  const all = lowercase + uppercase + numbers + special;
  
  let result = '';
  // Ensure at least one of each type for security
  result += lowercase.charAt(Math.floor(Math.random() * lowercase.length));
  result += uppercase.charAt(Math.floor(Math.random() * uppercase.length));
  result += numbers.charAt(Math.floor(Math.random() * numbers.length));
  result += special.charAt(Math.floor(Math.random() * special.length));
  
  for (let i = 4; i < length; i++) {
    result += all.charAt(Math.floor(Math.random() * all.length));
  }
  
  // Shuffle result
  return result.split('').sort(() => 0.5 - Math.random()).join('');
}

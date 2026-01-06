/**
 * Authentication utilities
 * JWT token generation and validation for operators
 */

import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { OperatorId, SiteId } from '@packages/shared';

const JWT_SECRET = process.env.JWT_SECRET || 'change-me-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export interface JWTPayload {
  operatorId: OperatorId;
  siteId: SiteId;
  email: string;
  role: string;
}

/**
 * Generate a JWT token for an operator
 */
export function generateToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
}

/**
 * Verify and decode a JWT token
 */
export function verifyToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload;
  } catch (error) {
    return null;
  }
}

/**
 * Hash a password using bcrypt
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

/**
 * Compare a password with a hash
 */
export async function comparePassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Generate a secure API key (for sites)
 */
export function generateApiKey(): string {
  const randomBytes = crypto.randomBytes(32);
  return `cl_${randomBytes.toString('base64url')}`;
}

/**
 * Generate a widget key (public key for widget authentication)
 */
export function generateWidgetKey(): string {
  const randomBytes = crypto.randomBytes(24);
  return `wg_${randomBytes.toString('base64url')}`;
}

